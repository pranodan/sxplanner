create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  approved boolean not null default false,
  role text not null default 'user' check (role in ('user', 'admin')),
  mapped_consultant_name text,
  can_view_all_cases boolean not null default false,
  calendar_click_behavior text not null default 'day_list'
    check (calendar_click_behavior in ('day_list', 'direct_case')),
  background_image_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.print_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_active boolean not null default true,
  version integer not null default 1,
  schema_json jsonb not null,
  created_at timestamptz not null default now()
);

create or replace function public.is_app_approved()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and approved
  );
$$;

create or replace function public.is_app_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and approved
  );
$$;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.create_profile_for_new_user();

alter table public.profiles enable row level security;
alter table public.print_templates enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_app_admin()));

drop policy if exists "Admins can manage profiles" on public.profiles;
create policy "Admins can manage profiles"
  on public.profiles for all to authenticated
  using ((select public.is_app_admin()))
  with check ((select public.is_app_admin()));

drop policy if exists "Authenticated users can read print templates" on public.print_templates;
create policy "Authenticated users can read print templates"
  on public.print_templates for select to authenticated
  using ((select public.is_app_approved()));

drop policy if exists "Admins can manage print templates" on public.print_templates;
create policy "Admins can manage print templates"
  on public.print_templates for all to authenticated
  using ((select public.is_app_admin()))
  with check ((select public.is_app_admin()));

insert into storage.buckets (id, name, public)
values ('profile-backgrounds', 'profile-backgrounds', true)
on conflict (id) do update set public = excluded.public;

drop policy if exists "Users can upload their own profile backgrounds" on storage.objects;
create policy "Users can upload their own profile backgrounds"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'profile-backgrounds'
    and (select public.is_app_approved())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can update their own profile backgrounds" on storage.objects;
create policy "Users can update their own profile backgrounds"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'profile-backgrounds'
    and (select public.is_app_approved())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'profile-backgrounds'
    and (select public.is_app_approved())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Users can delete their own profile backgrounds" on storage.objects;
create policy "Users can delete their own profile backgrounds"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'profile-backgrounds'
    and (select public.is_app_approved())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
