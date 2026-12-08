import { error, fail } from '@sveltejs/kit';
import { createHash, randomBytes } from 'node:crypto';
import { KEY_PERMISSIONS, knownPermission, readPermissions } from '#lib/key-permissions.ts';
import { planOf } from '#lib/plans.ts';
import { logActivity } from '#lib/server/activity.ts';
import { planFor } from '#lib/server/billing.ts';
import { displayName, projectContext } from '#lib/server/context.ts';
import { untyped, VIEW_ONLY } from '#lib/server/crud.ts';
import { buildProjectSkill } from '#lib/server/project-skill.ts';
import { getServiceClient } from '#lib/server/supabase.ts';
import { appScope } from '#lib/server/work-actions.ts';
import { isUuid, text } from '#lib/server/validate.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const context = await projectContext(event);
	if (!context.canEdit) error(403, 'Agent keys are only visible to owners and developers.');

	const service = getServiceClient();
	const period = new Date().toISOString().slice(0, 7);
	const db = untyped(context);
	const withPermissions = await db
		.from('api_keys')
		.select('id, name, key_prefix, created_by, created_at, last_used_at, access, requests_per_minute, writes_per_month, permissions')
		.eq('project_id', context.project.id)
		.order('created_at', { ascending: false });
	const permissionsMissing = Boolean(
		withPermissions.error && /permissions/i.test(withPermissions.error.message) && /could not find the .+ column/i.test(withPermissions.error.message)
	);
	const withAccess = permissionsMissing
		? await db
				.from('api_keys')
				.select('id, name, key_prefix, created_by, created_at, last_used_at, access, requests_per_minute, writes_per_month')
				.eq('project_id', context.project.id)
				.order('created_at', { ascending: false })
		: withPermissions;
	const accessMissing = Boolean(withAccess.error && /could not find the .+ column/i.test(withAccess.error.message));
	const keys = accessMissing
		? await db
				.from('api_keys')
				.select('id, name, key_prefix, created_by, created_at, last_used_at')
				.eq('project_id', context.project.id)
				.order('created_at', { ascending: false })
		: withAccess;
	const [owner, usage] = await Promise.all([
		service
			.from('organization_members')
			.select('user_id')
			.eq('organization_id', context.project.organization_id)
			.eq('role', 'owner')
			.limit(1)
			.maybeSingle(),
		untyped(context)
			.from('api_usage_monthly')
			.select('writes, reads')
			.eq('project_id', context.project.id)
			.eq('period', period)
			.maybeSingle()
	]);
	const { premium } = owner.data ? await planFor(service, owner.data.user_id) : { premium: false };
	const skill = await buildProjectSkill({
		scope: appScope(context).scope,
		project: context.project,
		origin: event.url.origin
	});

	return {
		keys: ((keys.data ?? []) as Record<string, unknown>[]).map((key) => ({
			id: String(key.id),
			name: String(key.name ?? ''),
			key_prefix: String(key.key_prefix ?? ''),
			created_by: String(key.created_by ?? ''),
			created_at: String(key.created_at ?? ''),
			last_used_at: typeof key.last_used_at === 'string' ? key.last_used_at : null,
			access: key.access === 'super' ? ('super' as const) : ('limited' as const),
			requests_per_minute: typeof key.requests_per_minute === 'number' ? key.requests_per_minute : null,
			writes_per_month: typeof key.writes_per_month === 'number' ? key.writes_per_month : null,
			permissions: readPermissions(key.permissions)
		})),
		keyAccessReady: !accessMissing && !withAccess.error,
		permissionsReady: !permissionsMissing && !accessMissing && !withAccess.error,
		limits: planOf(premium),
		usage: { writes: Number(usage.data?.writes ?? 0), reads: Number(usage.data?.reads ?? 0) },
		apiBase: `${event.url.origin}/api/v1`,
		docsUrl: `${event.url.origin}/docs`,
		skill
	};
};

export const actions: Actions = {
	create: async (event) => {
		const context = await projectContext(event);
		if (!context.canEdit) return fail(403, { message: VIEW_ONLY });

		const form = await event.request.formData();
		const name = text(form, 'name');
		if (name.length < 2 || name.length > 80) {
			return fail(400, {
				message: 'Please fix the highlighted fields.',
				errors: { name: 'Give the key a name (2 to 80 characters).' }
			});
		}
		const access = text(form, 'access') || 'limited';
		if (access !== 'limited' && access !== 'super') {
			return fail(400, { message: 'Choose limited or super admin.' });
		}
		const service = getServiceClient();
		const { data: owner } = await service
			.from('organization_members')
			.select('user_id')
			.eq('organization_id', context.project.organization_id)
			.eq('role', 'owner')
			.limit(1)
			.maybeSingle();
		const { premium } = owner ? await planFor(service, owner.user_id) : { premium: false };
		const plan = planOf(premium);
		const chosen = [...new Set(form.getAll('perm').map(String).filter(knownPermission))];
		const requests = wholeNumber(text(form, 'requests_per_minute'));
		const writes = wholeNumber(text(form, 'writes_per_month'));
		if (requests === 'bad' || writes === 'bad') {
			return fail(400, { message: 'Limits must be whole numbers, 1 or more.' });
		}
		if (access === 'limited' && requests !== null && requests > plan.apiPerMinute) {
			return fail(400, { message: `Requests a minute cannot be above ${plan.apiPerMinute} on the ${plan.name} plan.` });
		}
		if (access === 'limited' && writes !== null && writes > plan.apiWritesPerMonth) {
			return fail(400, { message: `Writes a month cannot be above ${plan.apiWritesPerMonth.toLocaleString('en-US')} on the ${plan.name} plan.` });
		}

		// The full key is shown once and never stored. Only a prefix and a hash are kept.
		const full = `mint_${randomBytes(24).toString('base64url')}`;
		const row: Record<string, unknown> = {
			project_id: context.project.id,
			name,
			key_prefix: full.slice(0, 15),
			key_hash: createHash('sha256').update(full).digest('hex'),
			created_by: displayName(context.profile),
			access,
			requests_per_minute: access === 'super' ? null : requests,
			writes_per_month: access === 'super' ? null : writes,
			permissions: access === 'super' ? null : chosen
		};
		let saved = await untyped(context).from('api_keys').insert(row);
		if (saved.error && /could not find the .+ column/i.test(saved.error.message)) {
			const customLimits = access === 'super' || requests !== null || writes !== null;
			const customActions = access === 'limited' && chosen.length !== KEY_PERMISSIONS.length;
			if (/permissions/i.test(saved.error.message) && customActions) {
				return fail(400, {
					message: 'Action ticks are not in the database yet. Apply 20261208230000_api_key_permissions.sql in the Supabase SQL editor, then create the key again.'
				});
			}
			if (customLimits || customActions) {
				return fail(400, {
					message: 'Key permissions are not in the database yet. Apply 20261208220000_api_key_access.sql and 20261208230000_api_key_permissions.sql in the Supabase SQL editor, then create the key again.'
				});
			}
			delete row.access;
			delete row.requests_per_minute;
			delete row.writes_per_month;
			delete row.permissions;
			saved = await untyped(context).from('api_keys').insert(row);
		}
		if (saved.error) {
			console.error('api key create failed:', saved.error.message);
			return fail(400, { message: 'Could not create the key. Please try again.' });
		}

		await logActivity(context, `API key created: ${name}`);
		return { message: 'Key created. Copy the prompt now. The key will not be shown again.', key: full };
	},

	delete: async (event) => {
		const context = await projectContext(event);
		if (!context.canEdit) return fail(403, { message: VIEW_ONLY });

		const id = text(await event.request.formData(), 'id');
		if (!isUuid(id)) return fail(400, { message: 'That key could not be found.' });

		const { data, error: failure } = await context.supabase
			.from('api_keys')
			.delete()
			.eq('id', id)
			.eq('project_id', context.project.id)
			.select('name')
			.maybeSingle();
		if (failure || !data) return fail(400, { message: 'That key could not be found.' });

		await logActivity(context, `API key revoked: ${data.name}`);
		return { message: 'Key revoked. Any agent using it will stop working.' };
	}
};

function wholeNumber(raw: string): number | null | 'bad' {
	if (!raw) return null;
	if (!/^\d+$/.test(raw)) return 'bad';
	const value = Number(raw);
	if (!Number.isInteger(value) || value < 1) return 'bad';
	return value;
}
