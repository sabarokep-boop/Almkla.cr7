-- Run this in Supabase SQL editor (or as a migration)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

-- Anyone (anon) may subscribe / unsubscribe from the browser
drop policy if exists "anon insert push_subscriptions" on public.push_subscriptions;
create policy "anon insert push_subscriptions"
  on public.push_subscriptions for insert to anon with check (true);

drop policy if exists "anon update push_subscriptions" on public.push_subscriptions;
create policy "anon update push_subscriptions"
  on public.push_subscriptions for update to anon using (true) with check (true);

drop policy if exists "anon delete push_subscriptions" on public.push_subscriptions;
create policy "anon delete push_subscriptions"
  on public.push_subscriptions for delete to anon using (true);

-- Reading all subscriptions is restricted to service role (used by edge function)