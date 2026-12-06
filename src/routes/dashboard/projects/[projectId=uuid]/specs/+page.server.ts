import { fail } from '@sveltejs/kit';
import type { Field } from '#lib/fields.ts';
import { specFields } from '#lib/sections.ts';
import { displayName, projectContext } from '#lib/server/context.ts';
import { crudActions, untyped, VIEW_ONLY } from '#lib/server/crud.ts';
import { syncSpecReports } from '#lib/server/links.ts';
import { isUuid, text } from '#lib/server/validate.ts';
import type { Actions, PageServerLoad } from './$types';

function missingTable(error: { code?: string; message: string } | null): boolean {
	if (!error) return false;
	return error.code === 'PGRST205' || error.code === '42P01' || /could not find the table|does not exist/i.test(error.message);
}

function missingColumn(error: { code?: string; message: string } | null): boolean {
	if (!error) return false;
	return error.code === 'PGRST204' || error.code === '42703' || /could not find the .+ column/i.test(error.message);
}

/** Records who approved. If the columns are not in the database yet, the status change still stands. */
async function stampApproval(
	db: ReturnType<typeof untyped>,
	projectId: string,
	specId: string,
	status: string,
	name: string
) {
	const values =
		status === 'approved' || status === 'completed'
			? { approved_by: name, approved_at: new Date().toISOString() }
			: status === 'draft'
				? { approved_by: null, approved_at: null }
				: null;
	if (!values) return;
	const saved = await db.from('specs').update(values).eq('id', specId).eq('project_id', projectId);
	if (saved.error && !missingColumn(saved.error)) console.error('spec approval stamp failed:', saved.error.message);
}

async function reportChoices(context: Awaited<ReturnType<typeof projectContext>>) {
	const { data } = await context.supabase
		.from('reports')
		.select('id, title')
		.eq('project_id', context.project.id)
		.order('created_at', { ascending: false });
	return (data ?? []).map((report) => ({ value: report.id, label: report.title }));
}

function fieldsFor(reports: { value: string; label: string }[]): readonly Field[] {
	return [
		...specFields,
		{
			name: 'source_reports',
			label: 'Reports this comes from',
			type: 'checks',
			wide: true,
			options: reports,
			hint: 'Tick every report that informed this spec. One spec can draw on many reports.'
		}
	];
}

export const load: PageServerLoad = async (event) => {
	const context = await projectContext(event);
	const db = untyped(context);
	const specColumns = 'id, title, status, summary, goal, acceptance_criteria, edge_cases, regression_risks, created_at';
	const withApproval = await db
		.from('specs')
		.select(`${specColumns}, approved_by, approved_at`)
		.eq('project_id', context.project.id)
		.order('created_at', { ascending: false });
	const [specs, reports] = await Promise.all([
		missingColumn(withApproval.error)
			? db.from('specs').select(specColumns).eq('project_id', context.project.id).order('created_at', { ascending: false })
			: Promise.resolve(withApproval),
		reportChoices(context)
	]);
	const ids = (specs.data ?? []).map((spec) => spec.id);
	const links = ids.length
		? await db.from('spec_reports').select('spec_id, report_id').in('spec_id', ids)
		: { data: [], error: null };
	const bySpec = new Map<string, string[]>();
	for (const link of links.data ?? []) {
		const list = bySpec.get(link.spec_id) ?? [];
		list.push(link.report_id);
		bySpec.set(link.spec_id, list);
	}
	return {
		linksReady: !missingTable(links.error),
		reports,
		fields: fieldsFor(reports),
		specs: (specs.data ?? []).map((spec) => ({
			...spec,
			approved_by: 'approved_by' in spec && typeof spec.approved_by === 'string' ? spec.approved_by : null,
			approved_at: 'approved_at' in spec && typeof spec.approved_at === 'string' ? spec.approved_at : null,
			source_reports: bySpec.get(spec.id) ?? []
		}))
	};
};

const specCrud = crudActions({
	table: 'specs',
	noun: 'spec',
	titleField: 'title',
	fields: async (context) => fieldsFor(await reportChoices(context)),
	prepare: (values) => {
		const next = { ...values };
		delete next.source_reports;
		return next;
	},
	after: async (row, context, _mode, form) => {
		const ids = form
			.getAll('source_reports')
			.map((item) => String(item))
			.filter(Boolean);
		const db = untyped(context);
		await syncSpecReports(db, context.project.id, String(row.id), ids);
		await stampApproval(db, context.project.id, String(row.id), String(row.status ?? ''), displayName(context.profile));
	}
});

export const actions: Actions = {
	...specCrud,
	approve: async (event) => {
		const context = await projectContext(event);
		if (!context.canEdit) return fail(403, { message: VIEW_ONLY });
		const id = text(await event.request.formData(), 'id');
		if (!isUuid(id)) return fail(400, { message: 'That spec could not be found.' });
		const db = untyped(context);
		const saved = await db
			.from('specs')
			.update({ status: 'approved' })
			.eq('id', id)
			.eq('project_id', context.project.id)
			.select('id')
			.maybeSingle();
		if (saved.error) return fail(400, { message: 'Could not approve that spec. Please try again.' });
		if (!saved.data) return fail(404, { message: 'That spec could not be found.' });
		await stampApproval(db, context.project.id, id, 'approved', displayName(context.profile));
		return { message: 'Spec approved. Your name and the time are stored on it.' };
	}
};
