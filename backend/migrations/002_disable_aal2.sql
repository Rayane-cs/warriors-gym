-- Disable mandatory aal2 (2FA) on gym_content and gym_content_history RLS policies.
-- Run this in the Supabase SQL Editor AFTER replacing 00000000-0000-0000-0000-000000000000
-- with the real owner Supabase Auth user UUID.

drop policy if exists "Owner with aal2 can insert gym content" on public.gym_content;
drop policy if exists "Owner can insert gym content" on public.gym_content;
create policy "Owner can insert gym content"
on public.gym_content
for insert
to authenticated
with check (
  auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid
);

drop policy if exists "Owner with aal2 can update gym content" on public.gym_content;
drop policy if exists "Owner can update gym content" on public.gym_content;
create policy "Owner can update gym content"
on public.gym_content
for update
to authenticated
using (
  auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid
)
with check (
  auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid
);

drop policy if exists "Owner with aal2 can read content history" on public.gym_content_history;
drop policy if exists "Owner can read content history" on public.gym_content_history;
create policy "Owner can read content history"
on public.gym_content_history
for select
to authenticated
using (
  auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid
);

drop policy if exists "Owner with aal2 can insert content history" on public.gym_content_history;
drop policy if exists "Owner can insert content history" on public.gym_content_history;
create policy "Owner can insert content history"
on public.gym_content_history
for insert
to authenticated
with check (
  auth.uid() = '00000000-0000-0000-0000-000000000000'::uuid
);
