import type { SupabaseClient } from '@supabase/supabase-js';
import { avatarProblem } from '#lib/server/profile.ts';
import type { Database } from '#lib/database.types.ts';

const EXTENSIONS: Record<string, string> = {
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/webp': 'webp',
	'image/gif': 'gif'
};

const MIGRATION = 'Apply 20261210120000_workspace_logo.sql in the Supabase SQL editor, then try again.';

/** Uploads a workspace logo into the public workspace-logos bucket. */
export async function uploadWorkspaceLogo(
	supabase: SupabaseClient<Database>,
	organizationId: string,
	file: File
): Promise<{ url: string } | { error: string }> {
	const problem = avatarProblem(file);
	if (problem) return { error: problem };

	const path = `${organizationId}/logo-${Date.now()}.${EXTENSIONS[file.type]}`;
	const { error } = await supabase.storage
		.from('workspace-logos')
		.upload(path, file, { contentType: file.type, cacheControl: '31536000' });

	if (error) {
		console.error('workspace logo upload failed:', error.message);
		if (/bucket|not found/i.test(error.message)) return { error: MIGRATION };
		return { error: 'We could not upload that picture. Please try a different image.' };
	}
	return { url: supabase.storage.from('workspace-logos').getPublicUrl(path).data.publicUrl };
}
