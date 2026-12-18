-- Security hardening: run this in the Supabase SQL editor.
-- Goal: visitors can read news/exams/reviews and add a review.
-- Only the admin account may add, change or delete news, exams and reviews.
-- Safe to run more than once.

-- Helper: is the signed-in user an admin? (email must be in public.admins)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- 1) Remove every old policy on these tables, then rebuild them cleanly.
do $$
declare r record;
begin
  for r in
    select policyname, tablename from pg_policies
    where schemaname = 'public'
      and tablename in ('admins','news','exams','reviews','review_replies','push_subscriptions')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

alter table public.admins enable row level security;
alter table public.news enable row level security;
alter table public.exams enable row level security;
alter table public.reviews enable row level security;
alter table public.review_replies enable row level security;
alter table public.push_subscriptions enable row level security;

-- 2) admins: the list is private. Nobody can read it through the API.
revoke all on table public.admins from anon, authenticated;

-- 3) news: public read, admin-only write.
revoke all on table public.news from anon, authenticated;
grant select on table public.news to anon, authenticated;
grant insert, update, delete on table public.news to authenticated;

create policy news_public_read on public.news
  for select to anon, authenticated using (true);
create policy news_admin_insert on public.news
  for insert to authenticated with check (public.is_admin());
create policy news_admin_update on public.news
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy news_admin_delete on public.news
  for delete to authenticated using (public.is_admin());

-- 4) exams: public read, admin-only write.
revoke all on table public.exams from anon, authenticated;
grant select on table public.exams to anon, authenticated;
grant insert, update, delete on table public.exams to authenticated;

create policy exams_public_read on public.exams
  for select to anon, authenticated using (true);
create policy exams_admin_insert on public.exams
  for insert to authenticated with check (public.is_admin());
create policy exams_admin_update on public.exams
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy exams_admin_delete on public.exams
  for delete to authenticated using (public.is_admin());

-- 5) reviews: public read + public insert (limited columns).
-- owner_token stays hidden, and visitors cannot set id or created_at.
revoke all on table public.reviews from anon, authenticated;
grant select (id, name, stars, comment, created_at) on table public.reviews to anon, authenticated;
grant insert (name, stars, comment, owner_token) on table public.reviews to anon, authenticated;
grant delete on table public.reviews to authenticated;

create policy reviews_public_read on public.reviews
  for select to anon, authenticated using (true);
create policy reviews_public_insert on public.reviews
  for insert to anon, authenticated with check (
    stars between 1 and 6
    and char_length(coalesce(name, '')) <= 30
    and char_length(coalesce(comment, '')) <= 300
  );
create policy reviews_admin_delete on public.reviews
  for delete to authenticated using (public.is_admin());
-- Visitors delete their own review only through public.delete_my_review().

-- 6) review_replies: public read, no direct write. author_email is hidden.
revoke all on table public.review_replies from anon, authenticated;
grant select (id, review_id, body, created_at) on table public.review_replies to anon, authenticated;

create policy review_replies_public_read on public.review_replies
  for select to anon, authenticated using (true);
-- Only public.add_review_reply() (security definer) can add a reply.

revoke all on function public.add_review_reply(bigint, text) from public;
grant execute on function public.add_review_reply(bigint, text) to authenticated;

-- 7) push subscriptions: visitors may add a device only.
revoke all on table public.push_subscriptions from anon, authenticated;
grant insert (endpoint, p256dh, auth, user_agent) on table public.push_subscriptions to anon, authenticated;

create policy push_public_insert on public.push_subscriptions
  for insert to anon, authenticated with check (
    char_length(endpoint) between 10 and 1000
    and char_length(p256dh) between 10 and 200
    and char_length(auth) between 4 and 100
  );
grant all on table public.push_subscriptions to service_role;
