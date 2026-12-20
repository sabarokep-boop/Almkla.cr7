-- Run this in the Supabase SQL editor (or as a migration).
-- Push subscriptions: visitors may add their own device, nobody may list them.
-- Deleting a subscription happens through unsubscribe (matched by endpoint).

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

-- Anyone may subscribe (insert only). No anon select, update or delete.
drop policy if exists "anon insert push_subscriptions" on public.push_subscriptions;
create policy "anon insert push_subscriptions"
  on public.push_subscriptions for insert to anon with check (
    char_length(coalesce(endpoint, '')) between 10 and 1000
    and char_length(coalesce(p256dh, '')) between 10 and 200
    and char_length(coalesce(auth, '')) between 4 and 100
    and char_length(coalesce(user_agent, '')) <= 300
  );

drop policy if exists "anon update push_subscriptions" on public.push_subscriptions;
drop policy if exists "anon delete push_subscriptions" on public.push_subscriptions;

-- Reading and deleting all subscriptions is limited to the service role
-- (used by the send-push edge function).
revoke all on public.push_subscriptions from anon, authenticated;
grant insert on public.push_subscriptions to anon;
grant all on public.push_subscriptions to service_role;
