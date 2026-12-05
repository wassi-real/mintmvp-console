-- Dates the calendar and the agent can share.
-- A milestone can start on a day. A task (work item) can point at a spec and a milestone,
-- and carry a priority and a due time.

alter table public.milestones
	add column if not exists start_date date;

alter table public.work_items
	add column if not exists spec_id uuid references public.specs(id) on delete set null,
	add column if not exists milestone_id uuid references public.milestones(id) on delete set null,
	add column if not exists priority text not null default 'medium',
	add column if not exists due_at timestamptz;

alter table public.work_items drop constraint if exists work_items_priority_check;
alter table public.work_items add constraint work_items_priority_check
	check (priority in ('low', 'medium', 'high'));

create index if not exists idx_work_items_milestone on public.work_items (milestone_id);
create index if not exists idx_work_items_due on public.work_items (project_id, due_at);
