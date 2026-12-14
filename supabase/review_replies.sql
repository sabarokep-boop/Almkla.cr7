-- Run this in the Supabase SQL editor.

-- Who may post as the owner.
create table if not exists public.admins (
  email text primary key
);
insert into public.admins (email) values ('sabarokep@gmail.com')
on conflict (email) do nothing;

alter table public.admins enable row level security;
drop policy if exists "admins readable" on public.admins;
create policy "admins readable" on public.admins for select to anon, authenticated using (true);

-- Replies to public reviews.
create table if not exists public.review_replies (
  id bigint generated always as identity primary key,
  review_id bigint not null references public.reviews(id) on delete cascade,
  body text not null,
  author_email text not null,
  created_at timestamptz not null default now(),
  constraint review_replies_body_len check (char_length(body) between 1 and 500)
);

alter table public.review_replies enable row level security;

-- Anyone may read replies.
drop policy if exists "anon read review_replies" on public.review_replies;
create policy "anon read review_replies"
  on public.review_replies for select to anon, authenticated using (true);

-- No direct inserts: only the RPC below may add a reply.
revoke insert, update, delete on public.review_replies from anon, authenticated;

-- Owner reply: only a signed-in admin may call this.
create or replace function public.add_review_reply(p_review_id bigint, p_body text)
returns public.review_replies
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text;
  v_body text;
  v_row public.review_replies;
begin
  v_email := (auth.jwt() ->> 'email');
  if v_email is null or not exists (select 1 from public.admins where email = v_email) then
    raise exception 'not-admin' using errcode = 'P0001';
  end if;

  v_body := trim(coalesce(p_body, ''));
  if char_length(v_body) < 1 or char_length(v_body) > 500 then
    raise exception 'bad-body' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.reviews where id = p_review_id) then
    raise exception 'no-review' using errcode = 'P0001';
  end if;

  insert into public.review_replies (review_id, body, author_email)
  values (p_review_id, v_body, v_email)
  returning * into v_row;

  return v_row;
end;
$$;

grant execute on function public.add_review_reply(bigint, text) to authenticated;