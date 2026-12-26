-- Run this SQL once in your Supabase Dashboard -> SQL Editor
-- Creates the user_locations table used by NexusGraph AI Global Earth.

create table if not exists public.user_locations (
  id uuid default gen_random_uuid() primary key,
  label text not null default 'User Live Location',
  latitude double precision not null,
  longitude double precision not null,
  accuracy_m double precision,
  query_context text,
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS)
alter table public.user_locations enable row level security;

-- Allow anon/publishable inserts and reads for the local demo workbench.
-- Tighten these policies to auth.uid() before exposing publicly.
drop policy if exists "Allow public insert user_locations" on public.user_locations;
create policy "Allow public insert user_locations"
  on public.user_locations
  for insert
  with check (true);

drop policy if exists "Allow public read user_locations" on public.user_locations;
create policy "Allow public read user_locations"
  on public.user_locations
  for select
  using (true);
