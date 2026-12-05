import type { SupabaseClient } from '@supabase/supabase-js';
import { isUuid } from './validate.ts';

function missingTable(error: { code?: string; message: string } | null): boolean {
	if (!error) return false;
	return error.code === 'PGRST205' || error.code === '42P01' || /could not find the table|does not exist/i.test(error.message);
}

/** Replace the reports a spec was drawn from. Missing table is not a failure. */
export async function syncSpecReports(
	db: SupabaseClient,
	projectId: string,
	specId: string,
	reportIds: readonly string[]
): Promise<{ ready: boolean }> {
	const wanted = [...new Set(reportIds.filter((id) => isUuid(id)))];
	let allowed = wanted;
	if (wanted.length > 0) {
		const reports = await db.from('reports').select('id').eq('project_id', projectId).in('id', wanted);
		if (reports.error) return { ready: !missingTable(reports.error) };
		const found = new Set((reports.data ?? []).map((row) => row.id as string));
		allowed = wanted.filter((id) => found.has(id));
	}

	const removed = await db.from('spec_reports').delete().eq('spec_id', specId);
	if (missingTable(removed.error)) return { ready: false };
	if (removed.error) {
		console.error('spec report links failed:', removed.error.message);
		return { ready: true };
	}
	if (allowed.length === 0) return { ready: true };
	const inserted = await db.from('spec_reports').insert(allowed.map((report_id) => ({ spec_id: specId, report_id })));
	if (inserted.error && !missingTable(inserted.error)) {
		console.error('spec report links failed:', inserted.error.message);
	}
	return { ready: !missingTable(inserted.error) };
}
