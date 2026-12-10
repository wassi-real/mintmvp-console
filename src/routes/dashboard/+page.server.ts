import { defaultOrb } from '#lib/orbs.ts';
import { workspaceContext } from '#lib/server/context.ts';
import { untyped } from '#lib/server/crud.ts';
import { readOrbs } from '#lib/server/orbs.ts';
import { isMissingTable, needsAcross } from '#lib/server/work.ts';
import type { PageServerLoad } from './$types';

interface WorkRow {
	id: string;
	project_id: string;
	state: string;
	updated_at: string;
	accepted_at: string | null;
	released_at: string | null;
	claimed_by: string | null;
}

function missingColumn(error: { code?: string; message?: string } | null): boolean {
	if (!error) return false;
	return error.code === '42703' || error.code === 'PGRST204' || /could not find the column/i.test(error.message ?? '');
}

function weekStart(now: Date): Date {
	const start = new Date(now);
	start.setHours(0, 0, 0, 0);
	start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
	return start;
}

function dayIndex(at: Date, start: Date): number {
	const done = Date.UTC(at.getFullYear(), at.getMonth(), at.getDate());
	const from = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
	return Math.round((done - from) / 86_400_000);
}

function momentum(rows: WorkRow[], now: Date) {
	const start = weekStart(now);
	const last = new Date(start);
	last.setDate(last.getDate() - 7);
	const bars = [0, 0, 0, 0, 0, 0, 0];
	let previous = 0;
	for (const row of rows) {
		if (row.state !== 'accepted' && row.state !== 'released') continue;
		const raw = row.released_at ?? row.accepted_at;
		if (!raw) continue;
		const at = new Date(raw);
		if (Number.isNaN(at.getTime())) continue;
		const index = dayIndex(at, start);
		if (index >= 0 && index < 7) bars[index] += 1;
		else if (dayIndex(at, last) >= 0 && dayIndex(at, last) < 7) previous += 1;
	}
	const total = bars.reduce((sum, count) => sum + count, 0);
	return { total, delta: total - previous, bars, today: (now.getDay() + 6) % 7 };
}

export const load: PageServerLoad = async (event) => {
	const { supabase, profile } = workspaceContext(event);
	const now = new Date();
	const empty = { total: 0, delta: 0, bars: [0, 0, 0, 0, 0, 0, 0], today: (now.getDay() + 6) % 7 };

	const { data: projects } = await supabase
		.from('projects')
		.select('id, name, status, description, target_date')
		.eq('organization_id', profile.organization_id)
		.neq('status', 'archived')
		.order('name');

	const all = projects ?? [];
	const ids = all.map((project) => project.id);
	if (ids.length === 0) {
		return { projects: [], needs: [], workReady: true, activity: [], projectNames: {}, week: empty };
	}

	const loose = untyped({ supabase });
	const [work, activity, counted] = await Promise.all([
		needsAcross(supabase, ids),
		supabase
			.from('activity_log')
			.select('id, action, actor, created_at, project_id')
			.in('project_id', ids)
			.order('created_at', { ascending: false })
			.limit(8),
		loose
			.from('work_items')
			.select('id, project_id, state, updated_at, accepted_at, released_at, claimed_by')
			.in('project_id', ids)
	]);

	let rows: WorkRow[] = [];
	if (!counted.error) {
		rows = (counted.data ?? []) as WorkRow[];
	} else if (missingColumn(counted.error)) {
		const slim = await loose.from('work_items').select('id, project_id, state, updated_at, claimed_by').in('project_id', ids);
		if (!slim.error) {
			rows = ((slim.data ?? []) as Omit<WorkRow, 'accepted_at' | 'released_at'>[]).map((row) => ({
				...row,
				accepted_at: row.state === 'accepted' || row.state === 'released' ? row.updated_at : null,
				released_at: null
			}));
		}
	} else if (!isMissingTable(counted.error)) {
		console.error('overview work load failed:', counted.error.message);
	}

	const byProject = new Map<string, WorkRow[]>();
	for (const row of rows) {
		const list = byProject.get(row.project_id) ?? [];
		list.push(row);
		byProject.set(row.project_id, list);
	}

	const projectNames = Object.fromEntries(all.map((project) => [project.id, project.name]));
	const needsByProject = new Map<string, number>();
	for (const need of work.needs) needsByProject.set(need.projectId, (needsByProject.get(need.projectId) ?? 0) + 1);
	const marks = await readOrbs(supabase, ids);

	return {
		projects: all.map((project) => {
			const items = byProject.get(project.id) ?? [];
			const open = items.filter((item) => item.state !== 'dropped');
			const people = [...new Set(items.map((item) => item.claimed_by).filter((name): name is string => Boolean(name)))].slice(0, 3);
			return {
				...project,
				needs: needsByProject.get(project.id) ?? 0,
				moving: work.moving.get(project.id) ?? 0,
				orb: marks.orbs.get(project.id) ?? defaultOrb,
				done: open.filter((item) => item.state === 'accepted' || item.state === 'released').length,
				total: open.length,
				people
			};
		}),
		needs: work.needs,
		workReady: work.ready,
		activity: activity.data ?? [],
		projectNames,
		week: momentum(rows, now)
	};
};
