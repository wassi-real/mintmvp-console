import { projectContext } from '#lib/server/context.ts';
import { loadSchedule } from '#lib/server/schedule.ts';
import { appScope, workActions } from '#lib/server/work-actions.ts';
import { board } from '#lib/server/work.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const context = await projectContext(event);
	const scope = appScope(context).scope;
	const [today, keys, schedule] = await Promise.all([
		board(scope),
		context.supabase.from('api_keys').select('id', { count: 'exact', head: true }).eq('project_id', context.project.id),
		loadSchedule(context.supabase, context.project.id, event.url.searchParams.get('week'))
	]);
	return {
		board: today,
		hasAgentKey: (keys.count ?? 0) > 0,
		schedule
	};
};

export const actions: Actions = {
	approve: workActions.approve,
	accept: workActions.accept,
	decide: workActions.decide,
	handoff: workActions.handoff
};
