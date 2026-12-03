alter table public.profiles
  add column if not exists data_sources text[];

update public.profiles
set data_sources = case
  when data_source = 'akb' then array['akb']::text[]
  else array['kist']::text[]
end
where data_sources is null;

alter table public.profiles
  alter column data_sources set default array['kist']::text[],
  alter column data_sources set not null;

alter table public.profiles
  drop constraint if exists profiles_data_sources_check;

alter table public.profiles
  add constraint profiles_data_sources_check
  check (
    data_sources = array['kist']::text[]
    or data_sources = array['akb']::text[]
    or data_sources = array['kist', 'akb']::text[]
    or data_sources = array['akb', 'kist']::text[]
  );
