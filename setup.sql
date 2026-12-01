-- =========================================================
-- Card Tracker: database setup
-- Paste this whole file into Supabase > SQL Editor > Run.
-- It is safe to run more than once.
-- =========================================================

-- 1. The cards table -------------------------------------
create table if not exists public.cards (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid()
                 references auth.users (id) on delete cascade,
  player       text not null,
  year         text,
  set_name     text,
  card_type    text,               -- base, auto, patch auto, rookie...
  numbering    text,               -- e.g. 2/3
  condition    text check (condition in ('raw', 'graded')),
  grade        text,               -- e.g. PSA 10 (only when graded)
  paid         numeric(10, 2),     -- what you paid, may be empty
  status       text not null default 'collection'
                 check (status in ('collection', 'for sale', 'sold')),
  notes        text,
  photo_front  text,               -- storage path, optional
  photo_back   text,               -- storage path, optional
  created_at   timestamptz not null default now()
);

-- Version 2: sales tracking (safe to run again)
alter table public.cards add column if not exists asking_price numeric(10, 2); -- price when for sale
alter table public.cards add column if not exists sold_price   numeric(10, 2); -- what it sold for
alter table public.cards add column if not exists sold_date    date;           -- when it sold
alter table public.cards add column if not exists sold_fees    numeric(10, 2); -- fees + shipping on the sale

create index if not exists cards_user_id_idx on public.cards (user_id);

-- Let signed-in users use the table at all (newer Supabase projects
-- don't do this automatically). Row level security below still limits
-- each user to their own rows. Signed-out visitors get nothing.
grant select, insert, update, delete on table public.cards to authenticated;

-- 2. Row level security: each user sees only their own cards
alter table public.cards enable row level security;

drop policy if exists "Users can read own cards"   on public.cards;
drop policy if exists "Users can add own cards"    on public.cards;
drop policy if exists "Users can update own cards" on public.cards;
drop policy if exists "Users can delete own cards" on public.cards;

create policy "Users can read own cards"
  on public.cards for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add own cards"
  on public.cards for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update own cards"
  on public.cards for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own cards"
  on public.cards for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Private photo bucket --------------------------------
-- Photos are saved as:  <your user id>/<card id>-front.jpg
insert into storage.buckets (id, name, public)
values ('card-photos', 'card-photos', false)
on conflict (id) do update set public = false;

drop policy if exists "Users can read own photos"   on storage.objects;
drop policy if exists "Users can add own photos"    on storage.objects;
drop policy if exists "Users can update own photos" on storage.objects;
drop policy if exists "Users can delete own photos" on storage.objects;

create policy "Users can read own photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'card-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can add own photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'card-photos'
              and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can update own photos"
  on storage.objects for update to authenticated
  using (bucket_id = 'card-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users can delete own photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'card-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text);
