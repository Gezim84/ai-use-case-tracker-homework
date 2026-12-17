-- Run in the homework project's Supabase SQL Editor after manager review setup.
-- Requires exactly one employee named Demo User. Existing cases are preserved.
with examples(n, dept, title, problem, tool, hours, status) as (
  values
  (1,'Finance','Invoice matching','Staff compare invoice totals with purchase orders by hand.','Copilot',4,'In use'),
  (2,'Finance','Monthly variance notes','Analysts rewrite similar explanations for each monthly report.','ChatGPT',3,'In use'),
  (3,'Finance','Expense coding','Staff spend time sorting receipts into expense categories.','Gemini',2,'Testing'),
  (4,'Finance','Payment reminders','Staff draft each overdue payment reminder separately.','Claude',1,'Idea'),
  (5,'Sales','Meeting summaries','Sales reps retype meeting notes into the CRM.','Copilot',3,'In use'),
  (6,'Sales','Quote follow-up','Reps spend time drafting follow-up emails after quotes.','ChatGPT',2,'In use'),
  (7,'Sales','Automatic discounts','Customers wait for a sales lead to approve discounts.','Other',1,'Rejected'),
  (8,'Marketing','Campaign summaries','Marketers manually summarize results from multiple channels.','Claude',3,'In use'),
  (9,'Marketing','Ad copy variants','Testing new headlines requires several rounds of writing.','Gemini',2,'Testing'),
  (10,'Marketing','Newsletter outline','Editors spend time grouping articles by theme.','ChatGPT',1,'Idea')
)
insert into public.use_cases
  (id, user_id, department_id, title, problem, ai_tool, hours_saved_per_week, status)
select md5('brainster-homework-demo-v1-' || n)::uuid,
  (select id from public.profiles where full_name = 'Demo User' and role = 'employee'),
  (select id from public.departments where name = dept),
  title, problem, tool, hours, status
from examples
on conflict (id) do nothing;

select count(*) as total_cases, count(distinct department_id) as departments,
  coalesce(sum(hours_saved_per_week) filter (where status = 'In use'), 0) as weekly_hours
from public.use_cases;
