import { defaultOrb } from '#lib/orbs.ts';
import { displayName, workspaceContext } from '#lib/server/context.ts';
import { untyped } from '#lib/server/crud.ts';
import { readOrbs } from '#lib/server/orbs.ts';
import type { LayoutServerLoad } from './$types';

function sidebarWidth(raw: string | undefined): number {
	const value = Number(raw);
	if (value === 0) return 0;
	if (Number.isFinite(value) && value >= 200 && value <= 320) return Math.round(value);
	return 226;
}

function missingColumn(error: { code?: string; message?: string } | null): boolean {
	if (!error) return false;
	return error.code === '42703' || error.code === 'PGRST204' || /could not find the column/i.test(error.message ?? '');
}

export const load: LayoutServerLoad = async (event) => {
	const context = workspaceContext(event);
	const { supabase, profile } = context;
	const organizationId = profile.organization_id;

	const [memberships, projects, unread] = await Promise.all([
		supabase.from('organization_members').select('organization_id, role').eq('user_id', profile.id),
		supabase
			.from('projects')
			.select('id, name, status')
			.eq('organization_id', organizationId)
			.order('name'),
		supabase
			.from('notifications')
			.select('id', { count: 'exact', head: true })
			.eq('user_id', profile.id)
			.or(`organization_id.eq.${organizationId},kind.eq.workspace_invite`)
			.is('read_at', null)
	]);

	const ids = (memberships.data ?? []).map((membership) => membership.organization_id);
	let logoReady = true;
	let organizations: { id: string; name: string; logo_url?: string | null }[] = [];
	if (ids.length) {
		const withLogo = await untyped({ supabase })
			.from('organizations')
			.select('id, name, logo_url')
			.in('id', ids)
			.order('name');
		if (!withLogo.error) {
			organizations = (withLogo.data ?? []) as typeof organizations;
		} else {
			logoReady = !missingColumn(withLogo.error);
			if (!missingColumn(withLogo.error)) console.error('workspace load failed:', withLogo.error.message);
			const plain = await supabase.from('organizations').select('id, name').in('id', ids).order('name');
			organizations = plain.data ?? [];
		}
	}

	const roles = new Map((memberships.data ?? []).map((m) => [m.organization_id, m.role]));
	const workspaces = organizations.map((organization) => ({
		id: organization.id,
		name: organization.name,
		logo: organization.logo_url ?? null,
		role: roles.get(organization.id) ?? 'client',
		active: organization.id === organizationId
	}));

	const listed = projects.data ?? [];
	const marks = await readOrbs(
		supabase,
		listed.map((project) => project.id)
	);

	return {
		me: {
			id: profile.id,
			name: displayName(profile),
			username: profile.username,
			email: profile.email,
			avatarUrl: profile.avatar_url,
			role: profile.role
		},
		workspace: workspaces.find((workspace) => workspace.active) ?? {
			id: organizationId,
			name: 'Workspace',
			logo: null,
			role: profile.role,
			active: true
		},
		workspaces,
		logoReady,
		sidebar: sidebarWidth(event.cookies.get('sidebar')),
		projects: listed.map((project) => ({
			...project,
			orb: marks.orbs.get(project.id) ?? defaultOrb
		})),
		unread: unread.count ?? 0,
		canEdit: context.canEdit,
		isOwner: context.isOwner
	};
};
