create table if not exists public.app_settings (
  id integer primary key check (id = 1),
  settings jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;

insert into public.app_settings (id, settings)
values (
  1,
  '{
    "app_name": "KIST Surgical Command",
    "agenda_title": "Daily agenda",
    "show_cases_tab": true,
    "show_analytics_tab": true,
    "daily_workload_limit": 3,
    "duplicate_match_fields": ["patient_name", "surgery_date", "contact_number"],
    "consultants": {
      "Prof. Dr. Amit Joshi": {"color": "#0D9488", "display_name": "Joshi"},
      "Dr. Saurav Dahal": {"color": "#4F46E5", "display_name": "Dahal"},
      "Dr. Nishchal Rijal": {"color": "#2563EB", "display_name": "Rijal"},
      "Dr. Chandra Shekhar Lama": {"color": "#7C3AED", "display_name": "Lama"}
    }
  }'::jsonb
)
on conflict (id) do nothing;

drop policy if exists "Approved users can read app settings" on public.app_settings;
create policy "Approved users can read app settings"
  on public.app_settings for select to authenticated
  using ((select public.is_app_approved()));

drop policy if exists "Admins can manage app settings" on public.app_settings;
create policy "Admins can manage app settings"
  on public.app_settings for all to authenticated
  using ((select public.is_app_admin()))
  with check ((select public.is_app_admin()));

grant select, insert, update on public.app_settings to authenticated;
grant select on public.print_templates to authenticated;

create or replace function public.update_my_background_image(p_background_image_url text)
returns public.profiles
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  saved public.profiles;
begin
  if not public.is_app_approved() then
    raise exception 'Application access is required.' using errcode = '42501';
  end if;
  if length(coalesce(p_background_image_url, '')) > 2048 then
    raise exception 'Background image URL is too long.' using errcode = '22023';
  end if;

  update public.profiles
  set background_image_url = coalesce(p_background_image_url, ''),
      updated_at = now()
  where id = (select auth.uid())
  returning * into saved;

  if not found then
    raise exception 'Application profile not found.' using errcode = 'P0002';
  end if;
  return saved;
end;
$$;

revoke all on function public.update_my_background_image(text) from public;
grant execute on function public.update_my_background_image(text) to authenticated;

create or replace function public.save_active_print_template(p_name text, p_schema jsonb)
returns public.print_templates
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  next_version integer;
  saved public.print_templates;
begin
  if not public.is_app_admin() then
    raise exception 'Administrator access is required.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtext('public.save_active_print_template')::bigint);

  select coalesce(max(version), 0) + 1
  into next_version
  from public.print_templates;

  update public.print_templates
  set is_active = false
  where is_active = true;

  insert into public.print_templates (name, is_active, version, schema_json)
  values (p_name, true, next_version, p_schema)
  returning * into saved;

  return saved;
end;
$$;

revoke all on function public.save_active_print_template(text, jsonb) from public;
grant execute on function public.save_active_print_template(text, jsonb) to authenticated;
