import type { SupabaseClient } from '@supabase/supabase-js';
import { defaultOrb, ORB_MIGRATION, orbChoice, type ProjectOrbChoice } from '#lib/orbs.ts';
import { untyped } from './crud.ts';

function missingColumn(error: { code?: string; message: string } | null): boolean {
	if (!error) return false;
	return error.code === 'PGRST204' || error.code === '42703' || /could not find the .+ column/i.test(error.message);
}

export { ORB_MIGRATION };

/** True once the orb columns exist. An empty project list still counts as ready. */
export async function orbsReady(supabase: SupabaseClient): Promise<boolean> {
	const { error } = await untyped({ supabase }).from('projects').select('orb_style').limit(1);
	if (!error) return true;
	if (!missingColumn(error)) console.error('project orbs failed:', error.message);
	return false;
}

export async function readOrbs(
	supabase: SupabaseClient,
	ids: readonly string[]
): Promise<{ ready: boolean; orbs: Map<string, ProjectOrbChoice> }> {
	const orbs = new Map<string, ProjectOrbChoice>();
	if (ids.length === 0) return { ready: true, orbs };
	const { data, error } = await untyped({ supabase })
		.from('projects')
		.select('id, orb_style, orb_color')
		.in('id', ids);
	if (error) {
		if (!missingColumn(error)) console.error('project orbs failed:', error.message);
		return { ready: false, orbs };
	}
	for (const row of data ?? []) {
		orbs.set(String(row.id), orbChoice(row.orb_style, row.orb_color));
	}
	return { ready: true, orbs };
}

export async function readOrb(supabase: SupabaseClient, id: string): Promise<{ ready: boolean; orb: ProjectOrbChoice }> {
	const result = await readOrbs(supabase, [id]);
	return { ready: result.ready, orb: result.orbs.get(id) ?? defaultOrb };
}

/** Saves the mark. Returns ready: false when the migration has not been applied. */
export async function saveOrb(
	supabase: SupabaseClient,
	id: string,
	choice: ProjectOrbChoice
): Promise<{ ready: boolean; error?: string }> {
	const { error } = await untyped({ supabase })
		.from('projects')
		.update({ orb_style: choice.style, orb_color: choice.color })
		.eq('id', id);
	if (!error) return { ready: true };
	if (missingColumn(error)) return { ready: false };
	console.error('project orb save failed:', error.message);
	return { ready: true, error: 'Could not save the orb. Please try again.' };
}
