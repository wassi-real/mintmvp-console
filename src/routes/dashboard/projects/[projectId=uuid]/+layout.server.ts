import { projectContext } from '#lib/server/context.ts';
import { readOrb } from '#lib/server/orbs.ts';
import { needsAcross } from '#lib/server/work.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async (event) => {
	const { supabase, project } = await projectContext(event);
	const [work, mark] = await Promise.all([needsAcross(supabase, [project.id]), readOrb(supabase, project.id)]);

	return {
		project,
		orb: mark.orb,
		orbReady: mark.ready,
		counts: {
			needsYou: work.needs.length,
			moving: work.moving.get(project.id) ?? 0
		}
	};
};
