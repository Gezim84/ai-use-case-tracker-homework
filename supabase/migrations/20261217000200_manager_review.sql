begin;

-- Keep the existing employee policies and update trigger.
alter table public.use_cases enable row level security;
alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.use_cases alter column status set default 'Idea';
alter table public.use_cases alter column manager_comment drop default;

insert into public.departments (name) values ('Finance'), ('Sales'), ('Marketing')
on conflict (name) do nothing;

-- Limit direct writes to the original submission fields, even on insert.
revoke all on public.use_cases from public, anon, authenticated;
grant select, delete on public.use_cases to authenticated;
grant insert (user_id, title, problem, ai_tool, department_id, hours_saved_per_week),
      update (title, problem, ai_tool, department_id, hours_saved_per_week)
  on public.use_cases to authenticated;

-- Check the stored role without triggering recursive profile policies.
create schema if not exists tracker_private;
grant usage on schema tracker_private to authenticated;
create or replace function tracker_private.is_manager() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'manager'
  );
$$;
revoke all on function tracker_private.is_manager() from public, anon, authenticated;
grant execute on function tracker_private.is_manager() to authenticated;

create policy "Managers can read cases" on public.use_cases
  for select to authenticated using ((select tracker_private.is_manager()));
create policy "Managers can read authors" on public.profiles
  for select to authenticated using (
    (select tracker_private.is_manager()) and exists (
      select 1 from public.use_cases c where c.user_id = profiles.id
    )
  );

-- Manager review takes only the case ID, decision and comment.
create function public.review_use_case(
  p_id uuid, p_status text, p_comment text
) returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not tracker_private.is_manager() then
    raise exception 'Manager role required' using errcode = '42501';
  end if;
  if p_status is null or p_status not in ('Idea', 'Testing', 'In use', 'Rejected') then
    raise exception 'Invalid review status' using errcode = '22023';
  end if;
  update public.use_cases
  set status = p_status, manager_comment = nullif(btrim(p_comment), '')
  where id = p_id;
  if not found then
    raise exception 'Case not found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.review_use_case(uuid,text,text) from public, anon, authenticated;
grant execute on function public.review_use_case(uuid,text,text) to authenticated;

commit;
