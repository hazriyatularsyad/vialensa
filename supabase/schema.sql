-- Run once in the Supabase SQL editor.
create table if not exists public.vialensa_albums (
  id uuid primary key default gen_random_uuid(),
  data jsonb not null,
  email text,
  price text,
  mailed text,
  created_at timestamptz not null default now()
);
create index if not exists vialensa_albums_email on public.vialensa_albums (email);

create table if not exists public.vialensa_scans (
  id bigint generated always as identity primary key,
  album_id uuid not null references public.vialensa_albums on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists vialensa_scans_album on public.vialensa_scans (album_id);

-- No policies: only the server's secret key may read or write.
alter table public.vialensa_albums enable row level security;
alter table public.vialensa_scans enable row level security;

-- Private photos, at most 12 MB each, images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('vialensa', 'vialensa', false, 12582912, array['image/*'])
on conflict (id) do nothing;
