import type { Field } from '#lib/fields.ts';
import { specFields } from '#lib/sections.ts';
import { projectContext } from '#lib/server/context.ts';
import { crudActions, untyped } from '#lib/server/crud.ts';
import { syncSpecReports } from '#lib/server/links.ts';
import type { Actions, PageServerLoad } from './$types';

function missingTable(error: { code?: string; message: string } | null): boolean {
	if (!error) return false;
	return error.code === 'PGRST205' || error.code === '42P01' || /could not find the table|does not exist/i.test(error.message);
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
	const [specs, reports] = await Promise.all([
		context.supabase
			.from('specs')
			.select('id, title, status, summary, goal, acceptance_criteria, edge_cases, regression_risks, created_at')
			.eq('project_id', context.project.id)
			.order('created_at', { ascending: false }),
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
			source_reports: bySpec.get(spec.id) ?? []
		}))
	};
};

export const actions: Actions = crudActions({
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
		await syncSpecReports(untyped(context), context.project.id, String(row.id), ids);
	}
});
