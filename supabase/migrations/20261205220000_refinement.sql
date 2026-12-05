-- A spec can come from more than one report. A task can name the phase it belongs to.
-- The roadmap is not a table. It is drawn from milestone and task dates.

create table if not exists public.spec_reports (
	spec_id uuid not null references public.specs(id) on delete cascade,
	report_id uuid not null references public.reports(id) on delete cascade,
	primary key (spec_id, report_id)
);

create index if not exists idx_spec_reports_report on public.spec_reports (report_id);

alter table public.spec_reports enable row level security;

create policy "Org users can read spec reports"
	on public.spec_reports for select
	using (spec_id in (
		select s.id from public.specs s
		join public.projects p on p.id = s.project_id
		join public.users u on u.organization_id = p.organization_id
		where u.id = auth.uid()
	));

create policy "Staff can manage spec reports"
	on public.spec_reports for all
	using (spec_id in (
		select s.id from public.specs s
		join public.projects p on p.id = s.project_id
		join public.users u on u.organization_id = p.organization_id
		where u.id = auth.uid() and u.role in ('owner', 'developer')
	));

alter table public.work_items
	add column if not exists phase text;
