-- Update saved_places: allow empty room_id, set FK to ON DELETE SET NULL, add location_type and notes
alter table public.saved_places
  alter column room_id drop not null,
  drop constraint if exists saved_places_room_id_fkey,
  add constraint saved_places_room_id_fkey
    foreign key (room_id) references public.rooms(id) on delete set null;

alter table public.saved_places
  add column if not exists location_type text not null default 'Other' check (location_type in ('Study Spot', 'Classroom', 'Food', 'Office', 'Other')),
  add column if not exists notes text;

-- Update reports: add optional room_id foreign key
alter table public.reports
  add column if not exists room_id text references public.rooms(id) on delete set null;

-- Add optional photo storage path to issue reports
alter table public.reports
  add column if not exists photo_path text;

-- ==========================================
-- Report Photo Storage
-- ==========================================

-- Create a private bucket for report photos
insert into storage.buckets (
  id,
  name,
  public,
  allowed_mime_types
)
values (
  'report-photos',
  'report-photos',
  false,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
on conflict (id) do nothing;

-- Allow anonymous users to upload report photos
drop policy if exists "Allow public upload report photos"
  on storage.objects;

create policy "Allow public upload report photos"
  on storage.objects
  for insert
  to anon
  with check (
    bucket_id = 'report-photos'
    and (storage.foldername(name))[1] = 'reports'
  );

-- Remove unrestricted anonymous deletion
drop policy if exists "Allow public delete report photos"
  on storage.objects;