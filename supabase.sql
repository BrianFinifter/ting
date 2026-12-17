-- Run once in the Supabase SQL Editor. Each user can read and write only their own progress row.
create table public.progress (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.progress enable row level security;
create policy "own progress" on public.progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- Newer Supabase projects do not grant table access to signed-in users automatically.
grant select, insert, update, delete on public.progress to authenticated;
