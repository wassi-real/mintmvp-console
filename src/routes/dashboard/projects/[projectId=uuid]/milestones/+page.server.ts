import { projectContext } from '#lib/server/context.ts';
import { crudActions } from '#lib/server/crud.ts';
import { milestoneFieldsFor } from '#lib/server/lookups.ts';
import { untyped } from '#lib/server/crud.ts';
import type { Actions, PageServerLoad } from './$types';

function missingColumn(error: { code?: string; message: string } | null): boolean {
	if (!error) return false;
	return error.code === 'PGRST204' || error.code === '42703' || /could not find the .+ column/i.test(error.message);
}

export const load: PageServerLoad = async (event) => {
	const context = await projectContext(event);
	const db = untyped(context);
	const withStart = await db
		.from('milestones')
		.select('id, title, phase, priority, due_date, start_date, created_at, description')
		.eq('project_id', context.project.id)
		.order('due_date', { ascending: true });
	const scheduleReady = !missingColumn(withStart.error);
	const rows = scheduleReady
		? withStart
		: await db
				.from('milestones')
				.select('id, title, phase, priority, due_date, created_at, description')
				.eq('project_id', context.project.id)
				.order('created_at', { ascending: false });
	const fields = await milestoneFieldsFor(context);
	return {
		milestones: (rows.data ?? []).map((row) => ({
			...row,
			start_date: 'start_date' in row && typeof row.start_date === 'string' ? row.start_date : null,
			priority: typeof row.priority === 'string' ? row.priority : 'p3_normal',
			phase: typeof row.phase === 'string' ? row.phase : 'discovery'
		})),
		scheduleReady,
		fields: scheduleReady ? fields : fields.filter((field) => field.name !== 'start_date')
	};
};

export const actions: Actions = crudActions({
	table: 'milestones',
	noun: 'milestone',
	titleField: 'title',
	fields: async (context) => {
		const probe = await untyped(context).from('milestones').select('start_date').limit(1);
		const fields = await milestoneFieldsFor(context);
		return missingColumn(probe.error) ? fields.filter((field) => field.name !== 'start_date') : fields;
	}
});
