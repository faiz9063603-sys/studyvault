-- StudyVault Reference PostgreSQL / Supabase Migration Schema
-- Provided as a clean migration script if you later deploy the database on Supabase PostgreSQL.
-- Active runtime in this preview uses Firebase Auth + Firestore + server-side validated file storage.

create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  email text not null unique,
  role text not null default 'student' check (role in ('student', 'admin')),
  university text,
  degree_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.degrees (
  id text primary key,
  code text not null unique,
  name text not null,
  description text not null default '',
  department text,
  semesters_count integer not null default 8 check (semesters_count between 1 and 12),
  university text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.semesters (
  id text primary key,
  degree_id text not null references public.degrees(id) on delete cascade,
  number integer not null check (number between 1 and 12),
  title text not null,
  focus text,
  unique (degree_id, number)
);

create table if not exists public.subjects (
  id text primary key,
  degree_id text not null references public.degrees(id) on delete cascade,
  semester_number integer not null check (semester_number between 1 and 12),
  code text,
  name text not null,
  description text,
  credit_hours integer default 3,
  university text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chapters (
  id text primary key,
  subject_id text not null references public.subjects(id) on delete cascade,
  number integer not null,
  title text not null,
  summary text
);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  degree_id text not null references public.degrees(id),
  semester_number integer not null,
  subject_id text not null references public.subjects(id),
  chapter_id text references public.chapters(id),
  chapter_title text not null,
  resource_type text not null,
  file_format text not null check (file_format in ('PDF', 'DOCX', 'PPTX')),
  file_name text not null,
  file_path text not null,
  file_size_bytes bigint not null,
  file_hash text,
  contributor_uid uuid not null references public.profiles(id),
  contributor_name text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  download_count integer not null default 0,
  tags text[] default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.uploads (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  uploader_uid uuid not null references public.profiles(id),
  file_name text not null,
  file_hash text not null,
  file_size_bytes bigint not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.profiles(id),
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.downloads (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  user_uid uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  reporter_uid uuid not null references public.profiles(id),
  reason text not null,
  details text not null,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.degrees enable row level security;
alter table public.semesters enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.notes enable row level security;
alter table public.uploads enable row level security;
alter table public.downloads enable row level security;
alter table public.reports enable row level security;

create or replace function public.is_admin()
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

create policy "Profiles owner or admin read" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "Profiles owner update non-role" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (public.is_admin() or role = 'student');

create policy "Academic catalog public read" on public.degrees for select using (true);
create policy "Academic catalog admin write" on public.degrees for all using (public.is_admin());
create policy "Semesters public read" on public.semesters for select using (true);
create policy "Semesters admin write" on public.semesters for all using (public.is_admin());
create policy "Subjects public read" on public.subjects for select using (true);
create policy "Subjects admin write" on public.subjects for all using (public.is_admin());
create policy "Chapters public read" on public.chapters for select using (true);
create policy "Chapters admin write" on public.chapters for all using (public.is_admin());

create policy "Notes approved public or owner or admin" on public.notes
  for select using (status = 'approved' or contributor_uid = auth.uid() or public.is_admin());
create policy "Notes student create pending" on public.notes
  for insert with check (auth.uid() = contributor_uid and (status = 'pending' or public.is_admin()));
create policy "Notes admin moderate" on public.notes
  for update using (public.is_admin() or (contributor_uid = auth.uid() and status <> 'approved'))
  with check (public.is_admin() or (contributor_uid = auth.uid() and status = 'pending'));
create policy "Notes admin delete" on public.notes for delete using (public.is_admin());

create policy "Uploads owner or admin read" on public.uploads
  for select using (uploader_uid = auth.uid() or public.is_admin());
create policy "Uploads owner create pending" on public.uploads
  for insert with check (uploader_uid = auth.uid() and status = 'pending');
create policy "Uploads admin manage" on public.uploads for all using (public.is_admin());

create policy "Reports owner or admin read" on public.reports
  for select using (reporter_uid = auth.uid() or public.is_admin());
create policy "Reports student create" on public.reports
  for insert with check (reporter_uid = auth.uid() and status = 'open');
create policy "Reports admin manage" on public.reports for update using (public.is_admin());
