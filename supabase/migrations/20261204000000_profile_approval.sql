alter table public.profiles
  add column if not exists approved boolean not null default false;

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

drop policy if exists "Authenticated users can read print templates" on public.print_templates;
create policy "Authenticated users can read print templates"
  on public.print_templates for select to authenticated
  using ((select public.is_app_approved()));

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
