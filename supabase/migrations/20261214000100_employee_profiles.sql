begin;

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  department_id uuid references public.departments (id),
  role text not null default 'employee' check (role in ('employee', 'manager')),
  created_at timestamptz not null default now()
);

alter table public.departments enable row level security;
alter table public.profiles enable row level security;

revoke all on public.departments, public.profiles from public, anon, authenticated;
grant select on public.departments, public.profiles to authenticated;

create policy "Signed-in users can read departments"
  on public.departments for select to authenticated
  using (true);

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create function public.create_employee_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''), 'Employee')
  );
  return new;
end;
$$;

create trigger create_employee_profile_after_signup
  after insert on auth.users
  for each row execute function public.create_employee_profile();

revoke execute on function public.create_employee_profile() from public, anon, authenticated;

-- Give accounts created before this migration the same employee profile.
insert into public.profiles (id, full_name)
select
  id,
  coalesce(nullif(btrim(raw_user_meta_data ->> 'full_name'), ''), 'Employee')
from auth.users
on conflict (id) do nothing;

commit;
