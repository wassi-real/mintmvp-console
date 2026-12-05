-- A mark for each project: one look and one color. People pick it when they create
-- the project and can change it later in project settings.
alter table public.projects
	add column if not exists orb_style text not null default 'glow',
	add column if not exists orb_color text not null default 'blue';

alter table public.projects drop constraint if exists projects_orb_style_check;
alter table public.projects add constraint projects_orb_style_check
	check (orb_style in ('glow', 'pulse', 'orbit', 'drift', 'morph'));

alter table public.projects drop constraint if exists projects_orb_color_check;
alter table public.projects add constraint projects_orb_color_check
	check (orb_color in ('violet', 'blue', 'teal', 'green', 'amber', 'orange', 'rose', 'pink'));
