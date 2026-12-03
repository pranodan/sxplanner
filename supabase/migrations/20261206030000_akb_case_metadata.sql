create table if not exists public.sheet_case_metadata (
  id uuid primary key,
  data_source text not null check (data_source in ('kist', 'akb')),
  row_number integer not null check (row_number > 1),
  row_fingerprint text not null,
  consultant text not null default '',
  created_by_id uuid references auth.users (id) on delete set null,
  updated_date timestamptz,
  deleted_at timestamptz,
  app_data jsonb not null default '{}'::jsonb check (jsonb_typeof(app_data) = 'object'),
  unique (data_source, row_number)
);

alter table public.sheet_case_metadata enable row level security;

grant select, insert, update on table public.sheet_case_metadata to authenticated;

drop policy if exists "Users can read visible sheet case metadata" on public.sheet_case_metadata;
create policy "Users can read visible sheet case metadata"
  on public.sheet_case_metadata for select to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.approved
        and p.data_sources @> array[sheet_case_metadata.data_source]::text[]
        and (
          p.role = 'admin'
          or p.can_view_all_cases
          or (
            p.mapped_consultant_name is not null
            and upper(btrim(p.mapped_consultant_name)) = upper(btrim(sheet_case_metadata.consultant))
          )
          or sheet_case_metadata.created_by_id = (select auth.uid())
        )
    )
  );

drop policy if exists "Users can create their sheet case metadata" on public.sheet_case_metadata;
create policy "Users can create their sheet case metadata"
  on public.sheet_case_metadata for insert to authenticated
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.approved
        and p.data_sources @> array[sheet_case_metadata.data_source]::text[]
        and (p.role = 'admin' or sheet_case_metadata.created_by_id = (select auth.uid()))
    )
  );

drop policy if exists "Users can update their sheet case metadata" on public.sheet_case_metadata;
create policy "Users can update their sheet case metadata"
  on public.sheet_case_metadata for update to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.approved
        and p.data_sources @> array[sheet_case_metadata.data_source]::text[]
        and (p.role = 'admin' or sheet_case_metadata.created_by_id = (select auth.uid()))
    )
  )
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.approved
        and p.data_sources @> array[sheet_case_metadata.data_source]::text[]
        and (p.role = 'admin' or sheet_case_metadata.created_by_id = (select auth.uid()))
    )
  );
