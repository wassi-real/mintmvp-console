export const WORKSPACE_ICONS = [
	{ id: 'loop', label: 'Loop' },
	{ id: 'knot', label: 'Knot' },
	{ id: 'orbit', label: 'Orbit' },
	{ id: 'leaf', label: 'Leaf' },
	{ id: 'spark', label: 'Spark' },
	{ id: 'hex', label: 'Hex' }
] as const;

export type WorkspaceIconId = (typeof WORKSPACE_ICONS)[number]['id'];

export function isWorkspaceIcon(id: string): id is WorkspaceIconId {
	return WORKSPACE_ICONS.some((icon) => icon.id === id);
}
