alter table public.profiles
  add column if not exists data_source text not null default 'kist';

alter table public.profiles
  drop constraint if exists profiles_data_source_check;

alter table public.profiles
  add constraint profiles_data_source_check
  check (data_source in ('kist', 'akb'));
