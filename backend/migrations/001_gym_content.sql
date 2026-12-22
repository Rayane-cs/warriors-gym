-- =============================================================================
-- Warriors Gym — Owner Dashboard Schema, RLS & Seed Migration
-- File: backend/migrations/001_gym_content.sql
--
-- IMPORTANT BEFORE RUNNING:
-- 1. Create the owner user in Supabase Auth (Email + Password) and copy its UUID.
-- 2. Replace BOTH occurrences of '00000000-0000-0000-0000-000000000000' below
--    (or run the ALTER POLICY statements after creating the user) with the
--    owner's real Auth user UUID.
-- 3. While the placeholder UUID is present, NO user can write to either table
--    (fail-closed by default).
-- =============================================================================

begin;

-- 1. Current live content (single row, id = 1)
create table if not exists public.gym_content (
  id smallint primary key default 1 check (id = 1),
  hours jsonb not null,
  plans jsonb not null,
  registration_fee integer not null check (registration_fee >= 0 and registration_fee <= 100000),
  gym_info jsonb not null,
  version integer not null default 1 check (version >= 1),
  updated_at timestamptz not null default now(),
  updated_by uuid null references auth.users(id) on delete set null
);

-- 2. Append-only history of previous versions (for one-click undo)
create table if not exists public.gym_content_history (
  id bigint generated always as identity primary key,
  version integer not null,
  hours jsonb not null,
  plans jsonb not null,
  registration_fee integer not null check (registration_fee >= 0 and registration_fee <= 100000),
  gym_info jsonb not null,
  saved_at timestamptz not null default now(),
  saved_by uuid null references auth.users(id) on delete set null
);

create index if not exists idx_gym_content_history_saved_at
  on public.gym_content_history (saved_at desc);

-- 3. Trigger to snapshot the previous row before every update (SECURITY INVOKER
--    so RLS on gym_content_history is strictly enforced for every caller).
create or replace function public.record_gym_content_history()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  insert into public.gym_content_history (
    version,
    hours,
    plans,
    registration_fee,
    gym_info,
    saved_at,
    saved_by
  )
  values (
    old.version,
    old.hours,
    old.plans,
    old.registration_fee,
    old.gym_info,
    now(),
    old.updated_by
  );

  new.version := old.version + 1;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end;
$$;

drop trigger if exists trg_record_gym_content_history on public.gym_content;
create trigger trg_record_gym_content_history
before update on public.gym_content
for each row
execute function public.record_gym_content_history();

-- 4. Enable Row Level Security on EVERY table
alter table public.gym_content enable row level security;
alter table public.gym_content_history enable row level security;

-- Revoke unsafe default privileges
revoke all on public.gym_content from anon, authenticated;
revoke all on public.gym_content_history from anon, authenticated;

grant select on public.gym_content to anon, authenticated;
grant insert, update on public.gym_content to authenticated;
grant select, insert on public.gym_content_history to authenticated;

-- 5. RLS policies: public read on gym_content; writes + history ONLY for
--    the owner's user UUID WITH aal2 (two-factor verified JWT).
drop policy if exists "Public can read gym content" on public.gym_content;
create policy "Public can read gym content"
on public.gym_content
for select
to anon, authenticated
using (true);

drop policy if exists "Owner with aal2 can insert gym content" on public.gym_content;
create policy "Owner with aal2 can insert gym content"
on public.gym_content
for insert
to authenticated
with check (
  auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid
  and (auth.jwt() ->> 'aal') = 'aal2'
);

drop policy if exists "Owner with aal2 can update gym content" on public.gym_content;
create policy "Owner with aal2 can update gym content"
on public.gym_content
for update
to authenticated
using (
  auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid
  and (auth.jwt() ->> 'aal') = 'aal2'
)
with check (
  auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid
  and (auth.jwt() ->> 'aal') = 'aal2'
);

drop policy if exists "Owner with aal2 can read content history" on public.gym_content_history;
create policy "Owner with aal2 can read content history"
on public.gym_content_history
for select
to authenticated
using (
  auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid
  and (auth.jwt() ->> 'aal') = 'aal2'
);

drop policy if exists "Owner with aal2 can insert content history" on public.gym_content_history;
create policy "Owner with aal2 can insert content history"
on public.gym_content_history
for insert
to authenticated
with check (
  auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid
  and (auth.jwt() ->> 'aal') = 'aal2'
);

-- 6. Seed exact values currently in website/src/data/gymInfo.js
insert into public.gym_content (
  id,
  hours,
  plans,
  registration_fee,
  gym_info,
  version
)
values (
  1,
  '[
    {
      "key": "sat",
      "menClosed": false,
      "slots": [
        { "type": "men", "start": "07:00", "end": "11:30" },
        { "type": "women", "start": "12:00", "end": "16:30" },
        { "type": "men", "start": "16:30", "end": "23:30" }
      ]
    },
    {
      "key": "sun",
      "menClosed": false,
      "slots": [
        { "type": "men", "start": "07:00", "end": "11:30" },
        { "type": "women", "start": "12:00", "end": "16:30" },
        { "type": "men", "start": "16:30", "end": "23:30" }
      ]
    },
    {
      "key": "mon",
      "menClosed": false,
      "slots": [
        { "type": "women", "start": "08:00", "end": "12:00" },
        { "type": "men", "start": "12:00", "end": "23:30" }
      ]
    },
    {
      "key": "tue",
      "menClosed": false,
      "slots": [
        { "type": "men", "start": "07:00", "end": "11:30" },
        { "type": "women", "start": "12:00", "end": "16:30" },
        { "type": "men", "start": "16:30", "end": "23:30" }
      ]
    },
    {
      "key": "wed",
      "menClosed": false,
      "slots": [
        { "type": "men", "start": "07:00", "end": "11:30" },
        { "type": "women", "start": "12:00", "end": "16:30" },
        { "type": "men", "start": "16:30", "end": "23:30" }
      ]
    },
    {
      "key": "thu",
      "menClosed": false,
      "slots": [
        { "type": "women", "start": "08:00", "end": "12:00" },
        { "type": "men", "start": "12:00", "end": "23:30" }
      ]
    },
    {
      "key": "fri",
      "menClosed": true,
      "slots": [
        { "type": "women", "start": "14:00", "end": "17:00" }
      ]
    }
  ]'::jsonb,
  '[
    {
      "id": "8",
      "sessions": 8,
      "standard": 2500,
      "student": 2200,
      "bestValue": false
    },
    {
      "id": "12",
      "sessions": 12,
      "standard": 3000,
      "student": 2600,
      "bestValue": false
    },
    {
      "id": "16",
      "sessions": 16,
      "standard": 3500,
      "student": 3000,
      "bestValue": true
    }
  ]'::jsonb,
  500,
  '{
    "address": {
      "en": "66HP+92C Warriors gym, Ouled Fares 02000, Algeria",
      "fr": "66HP+92C Warriors gym, Ouled Fares 02000, Algérie",
      "ar": "66HP+92C ووريورز جيم، أولاد فارس 02000، الجزائر"
    },
    "landmark": {
      "en": "~1 km from Hassiba Benbouali University of Chlef",
      "fr": "À ~1 km de l’Université Hassiba Benbouali de Chlef",
      "ar": "على بعد ~1 كم من جامعة حسيبة بن بوعلي بالشلف"
    },
    "phoneDisplay": "+213 559 38 37 87",
    "phoneHref": "tel:+213559383787",
    "whatsappHref": "",
    "mapsUrl": "https://maps.app.goo.gl/6w1LU4okLQCLzZY77",
    "instagramUrl": "https://www.instagram.com/warriors_gym.dz/?hl=en",
    "facebookUrl": "https://www.facebook.com/profile.php?id=100077509265355",
    "youtubeUrl": "https://www.youtube.com/watch?v=z-18H6qlFbY"
  }'::jsonb,
  1
)
on conflict (id) do nothing;

commit;
