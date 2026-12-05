import { redirect } from '@sveltejs/kit';
import { moveTask, taskCrud } from '#lib/server/tasks.ts';
import type { PageServerLoad } from './$types';

/** The checklist and the board are gone. Tasks are the approved plans. */
export const load: PageServerLoad = ({ params }) => {
	redirect(307, `/dashboard/projects/${params.projectId}/work`);
};

export const actions = { ...taskCrud, move: moveTask };
