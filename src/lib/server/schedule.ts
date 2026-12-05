import type { SupabaseClient } from '@supabase/supabase-js';
import { MILESTONE_DONE_PHASES } from '#lib/constants.ts';
import { addDays, dayStamp, mondayOf, todayStamp, weekDays, type ScheduleRow, type ScheduleWeek } from '#lib/schedule.ts';
import { untyped } from './crud.ts';

const DONE_WORK = new Set(['accepted', 'released']);

function missingColumn(error: { code?: string; message: string } | null): boolean {
	if (!error) return false;
	return error.code === 'PGRST204' || error.code === '42703' || /could not find the .+ column/i.test(error.message);
}

export async function loadSchedule(supabase: SupabaseClient, projectId: string, requestedWeek: string | null): Promise<ScheduleWeek> {
	const today = todayStamp();
	const weekStart = mondayOf(requestedWeek && /^\d{4}-\d{2}-\d{2}$/.test(requestedWeek) ? requestedWeek : today);
	const days = weekDays(weekStart);
	const weekEnd = days[6];
	const db = untyped({ supabase });

	const withDates = await db
		.from('milestones')
		.select('id, title, phase, priority, due_date, start_date, created_at')
		.eq('project_id', projectId)
		.order('due_date', { nullsFirst: false });
	const milestones = missingColumn(withDates.error)
		? await db.from('milestones').select('id, title, phase, priority, due_date, created_at').eq('project_id', projectId)
		: withDates;

	const withLinks = await db
		.from('work_items')
		.select('id, state, milestone_id, due_at, created_at')
		.eq('project_id', projectId)
		.neq('state', 'dropped');
	const work = missingColumn(withLinks.error)
		? await db.from('work_items').select('id, state, created_at').eq('project_id', projectId).neq('state', 'dropped')
		: withLinks;

	const tasks = (work.data ?? []) as { id: string; state: string; milestone_id?: string | null; due_at?: string | null }[];
	const byMilestone = new Map<string, { done: number; total: number }>();
	let tasksDone = 0;
	let tasksTotal = 0;
	for (const task of tasks) {
		tasksTotal += 1;
		if (DONE_WORK.has(task.state)) tasksDone += 1;
		if (!task.milestone_id) continue;
		const bucket = byMilestone.get(task.milestone_id) ?? { done: 0, total: 0 };
		bucket.total += 1;
		if (DONE_WORK.has(task.state)) bucket.done += 1;
		byMilestone.set(task.milestone_id, bucket);
	}

	const rows: ScheduleRow[] = [];
	let undated = 0;
	let milestonesDone = 0;
	const all = (milestones.data ?? []) as {
		id: string;
		title: string;
		phase: string | null;
		priority: string | null;
		due_date?: string | null;
		start_date?: string | null;
		created_at: string;
	}[];
	for (const milestone of all) {
		if (MILESTONE_DONE_PHASES.has(milestone.phase ?? '')) milestonesDone += 1;
		const due = dayStamp(milestone.due_date);
		const start = dayStamp(milestone.start_date) ?? dayStamp(milestone.created_at);
		const counts = byMilestone.get(milestone.id) ?? { done: 0, total: 0 };
		if (!due && !milestone.start_date) {
			undated += 1;
			continue;
		}
		const begin = start ?? due;
		const end = due ?? start;
		if (!begin || !end) continue;
		const last = begin < end ? end : begin;
		const first = begin < end ? begin : end;
		if (last < weekStart || first > weekEnd) continue;
		rows.push({
			id: milestone.id,
			title: milestone.title,
			phase: milestone.phase ?? 'discovery',
			priority: milestone.priority ?? 'p3_normal',
			start: first,
			due: due,
			done: counts.done,
			total: counts.total
		});
	}

	return {
		weekStart,
		days,
		today,
		rows,
		tasksDone,
		tasksTotal,
		milestonesDone,
		milestonesTotal: all.length,
		undated
	};
}

export function previousWeek(weekStart: string): string {
	return addDays(weekStart, -7);
}

export function nextWeek(weekStart: string): string {
	return addDays(weekStart, 7);
}
