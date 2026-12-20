-- Run this in the Supabase SQL editor.
-- Note: supabase/security_audit_fixes.sql replaces the rate-limit function below.
-- Run that file after this one so the newer limits are active.
-- Server-side limits for public reviews, so a script cannot post junk.

-- Allowed values and lengths.
alter table public.reviews
  drop constraint if exists reviews_stars_range,
  drop constraint if exists reviews_name_len,
  drop constraint if exists reviews_comment_len;

alter table public.reviews
  add constraint reviews_stars_range check (stars between 1 and 6),
  add constraint reviews_name_len check (name is null or char_length(name) <= 30),
  add constraint reviews_comment_len check (comment is null or char_length(comment) <= 300);

-- One review per visitor token every 10 minutes.
create or replace function public.reviews_rate_limit()
returns trigger
language plpgsql
as $$
declare
  recent integer;
begin
  if new.owner_token is null then
    return new;
  end if;
  select count(*) into recent
  from public.reviews
  where owner_token = new.owner_token
    and created_at > now() - interval '10 minutes';
  if recent > 0 then
    raise exception 'too many reviews' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists reviews_rate_limit_trg on public.reviews;
create trigger reviews_rate_limit_trg
  before insert on public.reviews
  for each row execute function public.reviews_rate_limit();
