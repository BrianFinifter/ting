-- Ting Plus: run once in the Supabase SQL Editor. Safe to run again.
create table if not exists public.entitlements (
  user_id uuid primary key references auth.users on delete cascade,
  plan text not null,                      -- 'monthly', 'lifetime' or 'owner'
  status text not null default 'active',   -- Stripe subscription status for monthly plans
  stripe_customer text,
  stripe_subscription text,
  current_period_end timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.entitlements enable row level security;
drop policy if exists "read own entitlement" on public.entitlements;
create policy "read own entitlement" on public.entitlements for select using (auth.uid() = user_id);
-- Signed-in users can only read their own row. Only the Stripe webhook (service role) can write.
grant select on public.entitlements to authenticated;

-- Your own free, permanent access. Replace the email with the one you signed up to Ting with.
insert into public.entitlements (user_id, plan, status)
select id, 'owner', 'active' from auth.users where email = 'YOUR-EMAIL-HERE'
on conflict (user_id) do update set plan = 'owner', status = 'active', updated_at = now();
