import { json } from '@sveltejs/kit';
import { projectStatus, workState } from '#lib/constants.ts';
import { workspaceContext } from '#lib/server/context.ts';
import { untyped } from '#lib/server/crud.ts';
import { isMissingTable } from '#lib/server/work.ts';
import type { RequestHandler } from './$types';

interface Hit {
	kind: 'project' | 'report' | 'spec' | 'milestone' | 'roadmap' | 'task';
	title: string;
	meta: string;
	href: string;
}

interface Group {
	label: string;
	hits: Hit[];
}

function pattern(query: string): string {
	return `%${query.replace(/[%_,]/g, ' ').trim()}%`;
}

export const GET: RequestHandler = async (event) => {
	const { supabase, profile } = workspaceContext(event);
	const query = (event.url.searchParams.get('q') ?? '').trim().slice(0, 80);
	const needle = query.toLowerCase();

	const { data: projects, error } = await supabase
		.from('projects')
		.select('id, name, status')
		.eq('organization_id', profile.organization_id)
		.neq('status', 'archived')
		.order('name');
	if (error) return json({ groups: [] as Group[] }, { status: 500 });

	const all = projects ?? [];
	const names = Object.fromEntries(all.map((project) => [project.id, project.name]));
	const ids = all.map((project) => project.id);
	const matchedProjects = (needle
		? all.filter(
				(project) =>
					project.name.toLowerCase().includes(needle) ||
					projectStatus(project.status).label.toLowerCase().includes(needle)
			)
		: all
	).slice(0, needle ? 8 : 12);

	const groups: Group[] = [];
	if (matchedProjects.length) {
		groups.push({
			label: 'Projects',
			hits: matchedProjects.map((project) => ({
				kind: 'project',
				title: project.name,
				meta: projectStatus(project.status).label,
				href: `/dashboard/projects/${project.id}`
			}))
		});
	}

	if (!needle || ids.length === 0) {
		const recent = ids.length
			? await untyped({ supabase })
					.from('work_items')
					.select('id, title, state, project_id, updated_at')
					.in('project_id', ids)
					.order('updated_at', { ascending: false })
					.limit(5)
			: { data: [], error: null };
		const tasks = ((recent.error && isMissingTable(recent.error) ? [] : recent.data) ?? []) as {
			id: string;
			title: string;
			state: string;
			project_id: string;
		}[];
		if (tasks.length) {
			groups.push({
				label: needle ? 'Tasks' : 'A few places to start',
				hits: tasks.map((task) => ({
					kind: 'task' as const,
					title: task.title,
					meta: `${names[task.project_id] ?? 'Project'} · ${workState(task.state).label}`,
					href: `/dashboard/projects/${task.project_id}/work/${task.id}`
				}))
			});
		}
		return json({ groups });
	}

	const like = pattern(query);
	const loose = untyped({ supabase });
	const [reports, folders, specs, milestones, tasks] = await Promise.all([
		supabase.from('reports').select('id, title, project_id').in('project_id', ids).ilike('title', like).limit(5),
		supabase.from('report_folders').select('id, name, project_id').in('project_id', ids).ilike('name', like).limit(5),
		supabase.from('specs').select('id, title, project_id, status').in('project_id', ids).ilike('title', like).limit(5),
		supabase.from('milestones').select('id, title, project_id').in('project_id', ids).ilike('title', like).limit(5),
		loose.from('work_items').select('id, title, state, project_id').in('project_id', ids).ilike('title', like).limit(8)
	]);

	const reportHits: Hit[] = [
		...((reports.data ?? []).map((report) => ({
			kind: 'report' as const,
			title: report.title,
			meta: names[report.project_id] ?? 'Project',
			href: `/dashboard/projects/${report.project_id}/reports/${report.id}`
		})) ),
		...((folders.data ?? []).map((folder) => ({
			kind: 'report' as const,
			title: folder.name,
			meta: `Folder · ${names[folder.project_id] ?? 'Project'}`,
			href: `/dashboard/projects/${folder.project_id}/reports`
		})))
	].slice(0, 5);
	if (reportHits.length) groups.push({ label: 'Reports', hits: reportHits });

	if (specs.data?.length) {
		groups.push({
			label: 'Specs',
			hits: specs.data.map((spec) => ({
				kind: 'spec',
				title: spec.title,
				meta: `${names[spec.project_id] ?? 'Project'} · ${spec.status.replaceAll('_', ' ')}`,
				href: `/dashboard/projects/${spec.project_id}/specs?open=${spec.id}`
			}))
		});
	}

	if (milestones.data?.length) {
		groups.push({
			label: 'Milestones',
			hits: milestones.data.map((milestone) => ({
				kind: 'milestone',
				title: milestone.title,
				meta: names[milestone.project_id] ?? 'Project',
				href: `/dashboard/projects/${milestone.project_id}/milestones?open=${milestone.id}`
			}))
		});
	}

	const wantsRoadmap = /roadmap|schedule/.test(needle);
	const roadmapProjects = all
		.filter((project) => wantsRoadmap || project.name.toLowerCase().includes(needle))
		.slice(0, 5);
	if (roadmapProjects.length) {
		groups.push({
			label: 'Roadmaps',
			hits: roadmapProjects.map((project) => ({
				kind: 'roadmap',
				title: `${project.name} roadmap`,
				meta: 'The schedule drawn from milestone dates',
				href: `/dashboard/projects/${project.id}#roadmap`
			}))
		});
	}

	const taskRows = ((tasks.error && isMissingTable(tasks.error) ? [] : tasks.data) ?? []) as {
		id: string;
		title: string;
		state: string;
		project_id: string;
	}[];
	if (taskRows.length) {
		groups.push({
			label: 'Tasks',
			hits: taskRows.map((task) => ({
				kind: 'task',
				title: task.title,
				meta: `${names[task.project_id] ?? 'Project'} · ${workState(task.state).label}`,
				href: `/dashboard/projects/${task.project_id}/work/${task.id}`
			}))
		});
	}

	return json({ groups });
};
