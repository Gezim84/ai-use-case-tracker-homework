begin;

insert into public.departments (name) values ('Finance'), ('Sales'), ('Marketing')
on conflict (name) do nothing;

create table public.use_cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id),
  title text not null check (title ~ '[^[:space:]]'),
  problem text not null check (problem ~ '[^[:space:]]'),
  ai_tool text not null check (ai_tool in ('ChatGPT','Claude','Copilot','Gemini','Other')),
  department_id uuid not null references public.departments(id),
  hours_saved_per_week numeric not null check (
    hours_saved_per_week >= 0 and hours_saved_per_week < 'Infinity'::numeric
  ),
  status text not null default 'Idea' check (status in ('Idea','Testing','In use','Rejected')),
  manager_comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index use_cases_author_created on public.use_cases(user_id, created_at desc);
alter table public.use_cases enable row level security;

-- Check the caller's stored role without recursively invoking profiles policies.
create schema if not exists tracker_private;
revoke all on schema tracker_private from public, anon, authenticated;
grant usage on schema tracker_private to authenticated;
create function tracker_private.is_manager() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'manager'
  );
$$;
revoke all on function tracker_private.is_manager() from public, anon, authenticated;
grant execute on function tracker_private.is_manager() to authenticated;

create policy "Managers can read author profiles" on public.profiles
  for select to authenticated using ((select tracker_private.is_manager()));

revoke all on public.use_cases from public, anon, authenticated;
grant select, delete on public.use_cases to authenticated;
-- New rows always get the default status and no review.
grant insert (user_id, title, problem, ai_tool, department_id, hours_saved_per_week)
  on public.use_cases to authenticated;
grant update (title, problem, ai_tool, department_id, hours_saved_per_week, status, manager_comment)
  on public.use_cases to authenticated;

create policy "Read own cases or review as manager" on public.use_cases
  for select to authenticated
  using (user_id = (select auth.uid()) or (select tracker_private.is_manager()));
create policy "Submit as yourself" on public.use_cases
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Edit own cases or review as manager" on public.use_cases
  for update to authenticated
  using (user_id = (select auth.uid()) or (select tracker_private.is_manager()))
  with check (user_id = (select auth.uid()) or (select tracker_private.is_manager()));
create policy "Delete own cases" on public.use_cases
  for delete to authenticated using (user_id = (select auth.uid()));

-- RLS controls rows. This trigger separates the author and reviewer fields.
create function tracker_private.check_case_update() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if (new.status, new.manager_comment) is distinct from (old.status, old.manager_comment)
     and not tracker_private.is_manager() then
    raise exception 'Only managers can review cases' using errcode = '42501';
  end if;
  if auth.uid() is distinct from old.user_id and
     (new.title, new.problem, new.ai_tool, new.department_id, new.hours_saved_per_week)
     is distinct from
     (old.title, old.problem, old.ai_tool, old.department_id, old.hours_saved_per_week) then
    raise exception 'Only authors can edit case details' using errcode = '42501';
  end if;
  new.updated_at := clock_timestamp();
  return new;
end;
$$;
revoke all on function tracker_private.check_case_update() from public, anon, authenticated;
create trigger guard_case_update before update on public.use_cases
  for each row execute function tracker_private.check_case_update();

commit;
