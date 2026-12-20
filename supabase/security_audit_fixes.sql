-- Security audit fixes (December 2026). Run in the Supabase SQL editor.
-- Safe to run more than once.
--
-- Manual steps after running this file:
-- 1) Authentication -> Hooks -> Password Verification Attempt:
--    enable it and choose the Postgres function
--    public.hook_password_verification_attempt.
--    This locks a user for 15 minutes after 5 failed password attempts.
-- 2) Authentication -> Sign In / Providers -> Email:
--    set OTP expiry to 900 seconds (15 minutes). Supabase reset links are one-time use.
-- 3) Authentication -> Settings:
--    minimum password length 12, require upper/lower case, number and symbol,
--    enable leaked-password protection.
-- 4) Authentication -> Rate Limits: keep the built-in limits enabled and strict.
-- 5) Passwords are hashed by Supabase Auth with bcrypt. Hosted Supabase does not
--    offer Argon2id.

-- ============================================================
-- 1) Security event log + failed login lockout (server-side hook)
-- ============================================================
create table if not exists public.security_events (
  id bigint generated always as identity primary key,
  event text not null,
  detail text,
  user_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists security_events_created_idx
  on public.security_events (created_at desc);

alter table public.security_events enable row level security;

revoke all on table public.security_events from public, anon, authenticated;
grant select on table public.security_events to service_role;
grant all on table public.security_events to supabase_auth_admin;
grant usage, select on sequence public.security_events_id_seq to supabase_auth_admin;

-- Failed password attempts per user.
create table if not exists public.auth_login_failures (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  failed_at timestamptz not null default now()
);

create index if not exists auth_login_failures_user_idx
  on public.auth_login_failures (user_id, failed_at desc);

alter table public.auth_login_failures enable row level security;

revoke all on table public.auth_login_failures from public, anon, authenticated;
grant all on table public.auth_login_failures to supabase_auth_admin;
grant usage, select on sequence public.auth_login_failures_id_seq to supabase_auth_admin;

create or replace function public.hook_password_verification_attempt(event jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_user uuid;
  v_valid boolean;
  v_failures integer;
begin
  begin
    v_user := (event->>'user_id')::uuid;
  exception when others then
    return jsonb_build_object('decision', 'continue');
  end;

  if v_user is null then
    return jsonb_build_object('decision', 'continue');
  end if;

  v_valid := coalesce((event->>'valid')::boolean, false);

  select count(*) into v_failures
  from public.auth_login_failures
  where user_id = v_user
    and failed_at > now() - interval '15 minutes';

  if v_failures >= 5 then
    insert into public.security_events (event, detail, user_id)
    values ('login_locked', '5 failed attempts in 15 minutes', v_user);
    return jsonb_build_object(
      'decision', 'reject',
      'message', 'تم قفل الدخول بعد 5 محاولات فاشلة. حاول بعد 15 دقيقة.',
      'should_logout_user', false
    );
  end if;

  if v_valid then
    delete from public.auth_login_failures where user_id = v_user;
    insert into public.security_events (event, detail, user_id)
    values ('login_success', null, v_user);
    return jsonb_build_object('decision', 'continue');
  end if;

  insert into public.auth_login_failures (user_id) values (v_user);
  insert into public.security_events (event, detail, user_id)
  values ('login_failed', 'wrong password', v_user);

  delete from public.auth_login_failures
  where failed_at < now() - interval '1 day';

  return jsonb_build_object('decision', 'continue');
end;
$$;

revoke all on function public.hook_password_verification_attempt(jsonb)
  from public, anon, authenticated;
grant execute on function public.hook_password_verification_attempt(jsonb)
  to supabase_auth_admin;

-- ============================================================
-- 2) Server-side validation for reviews + rate limits
-- ============================================================
alter table public.reviews
  drop constraint if exists reviews_stars_range,
  drop constraint if exists reviews_name_len,
  drop constraint if exists reviews_comment_len;

alter table public.reviews
  add constraint reviews_stars_range check (stars between 1 and 6),
  add constraint reviews_name_len check (name is null or char_length(name) <= 30),
  add constraint reviews_comment_len check (comment is null or char_length(comment) <= 300);

-- Require a visitor token so the rate limit below cannot be skipped.
drop policy if exists reviews_public_insert on public.reviews;
create policy reviews_public_insert on public.reviews
  for insert to anon, authenticated with check (
    stars between 1 and 6
    and char_length(coalesce(name, '')) <= 30
    and char_length(coalesce(comment, '')) <= 300
    and char_length(coalesce(owner_token, '')) between 8 and 80
  );

-- Private table: reviews per IP address in a time window.
create table if not exists public.review_rate_ips (
  ip text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);

alter table public.review_rate_ips enable row level security;
revoke all on table public.review_rate_ips from public, anon, authenticated;

create or replace function public.reviews_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent integer;
  v_headers text;
  v_ip text;
  v_hits integer;
begin
  new.name := nullif(btrim(coalesce(new.name, '')), '');
  new.comment := btrim(coalesce(new.comment, ''));

  if new.stars is null or new.stars < 1 or new.stars > 6 then
    raise exception 'bad-stars' using errcode = '23514';
  end if;
  if char_length(coalesce(new.name, '')) > 30 then
    raise exception 'bad-name' using errcode = '23514';
  end if;
  if char_length(coalesce(new.comment, '')) > 300 then
    raise exception 'bad-comment' using errcode = '23514';
  end if;
  if char_length(coalesce(new.owner_token, '')) < 8
     or char_length(coalesce(new.owner_token, '')) > 80 then
    raise exception 'bad-token' using errcode = '23514';
  end if;

  -- One review per visitor token every 10 minutes.
  select count(*) into recent
  from public.reviews
  where owner_token = new.owner_token
    and created_at > now() - interval '10 minutes';
  if recent > 0 then
    insert into public.security_events (event, detail)
    values ('review_rate_limited_token', 'same owner token');
    raise exception 'too many reviews' using errcode = 'P0001';
  end if;

  -- Max 20 reviews per IP address every 10 minutes.
  v_headers := nullif(current_setting('request.headers', true), '');
  if v_headers is not null then
    begin
      v_ip := btrim(split_part(coalesce((v_headers::jsonb)->>'x-forwarded-for', ''), ',', 1));
    exception when others then
      v_ip := null;
    end;
  end if;

  if v_ip is not null and v_ip <> '' then
    insert into public.review_rate_ips (ip, window_start, hits)
    values (left(v_ip, 60), now(), 1)
    on conflict (ip) do update set
      hits = case when public.review_rate_ips.window_start < now() - interval '10 minutes'
                  then 1 else public.review_rate_ips.hits + 1 end,
      window_start = case when public.review_rate_ips.window_start < now() - interval '10 minutes'
                          then now() else public.review_rate_ips.window_start end;

    select hits into v_hits from public.review_rate_ips where ip = left(v_ip, 60);
    if v_hits > 20 then
      insert into public.security_events (event, detail)
      values ('review_rate_limited_ip', left(v_ip, 60));
      raise exception 'too many reviews' using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists reviews_rate_limit_trg on public.reviews;
create trigger reviews_rate_limit_trg
  before insert on public.reviews
  for each row execute function public.reviews_rate_limit();

-- ============================================================
-- 3) Server-side validation for news and exams (admin writes)
-- ============================================================
create or replace function public.validate_news_row()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.title := btrim(coalesce(new.title, ''));
  new.body := btrim(coalesce(new.body, ''));
  if char_length(new.title) < 1 or char_length(new.title) > 200 then
    raise exception 'bad-title' using errcode = '23514';
  end if;
  if char_length(new.body) > 5000 then
    raise exception 'bad-body' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists news_validate_trg on public.news;
create trigger news_validate_trg
  before insert or update on public.news
  for each row execute function public.validate_news_row();

create or replace function public.validate_exam_row()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.subject := btrim(coalesce(new.subject, ''));
  if char_length(new.subject) < 1 or char_length(new.subject) > 100 then
    raise exception 'bad-subject' using errcode = '23514';
  end if;
  if new.exam_date is null then
    raise exception 'bad-date' using errcode = '23514';
  end if;
  if char_length(coalesce(new.grade, '')) < 1 or char_length(coalesce(new.grade, '')) > 20 then
    raise exception 'bad-grade' using errcode = '23514';
  end if;
  if char_length(coalesce(new.track, '')) > 20
     or char_length(coalesce(new.day, '')) > 30
     or char_length(coalesce(new.date_label, '')) > 40
     or char_length(coalesce(new.exam_type, '')) > 40 then
    raise exception 'bad-field' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists exams_validate_trg on public.exams;
create trigger exams_validate_trg
  before insert or update on public.exams
  for each row execute function public.validate_exam_row();

-- ============================================================
-- 4) Keep function permissions tight
-- ============================================================
revoke all on function public.reviews_rate_limit() from public, anon, authenticated;
revoke all on function public.validate_news_row() from public, anon, authenticated;
revoke all on function public.validate_exam_row() from public, anon, authenticated;

-- ============================================================
-- 5) Quick check queries (read only, run one at a time)
-- ============================================================
-- See RLS status for all public tables:
--   select tablename, rowsecurity from pg_tables where schemaname = 'public';
-- See recent security events:
--   select * from public.security_events order by created_at desc limit 50;
