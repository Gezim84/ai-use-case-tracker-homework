-- Baseline for a fresh database only. Skip this file if the employee table and policies already exist.
begin;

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

create policy "Employees can read their own use cases" on public.use_cases
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Employees can create their own use cases" on public.use_cases
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Employees can update their own use cases" on public.use_cases
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Employees can delete their own use cases" on public.use_cases
  for delete to authenticated using (user_id = (select auth.uid()));

create function public.before_use_case_update() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if current_user = 'authenticated' and (
    new.status is distinct from old.status
    or new.manager_comment is distinct from old.manager_comment
  ) then
    raise exception 'Only managers can change review fields' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger before_use_case_update before update on public.use_cases
  for each row execute function public.before_use_case_update();
commit;
