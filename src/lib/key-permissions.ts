// Actions a limited API key can be allowed to do. Safe to import from pages.
// Super admin ignores this list. A null list means every action (a key created before ticks existed).

export interface KeyPermission {
	id: string;
	group: string;
	label: string;
}

export const KEY_PERMISSIONS: readonly KeyPermission[] = [
	{ id: 'project.read', group: 'Project', label: 'Read the project' },
	{ id: 'project.write', group: 'Project', label: 'Edit the project' },

	{ id: 'reports.read', group: 'Reports', label: 'Read reports' },
	{ id: 'reports.write', group: 'Reports', label: 'Create and edit reports' },
	{ id: 'reports.delete', group: 'Reports', label: 'Delete reports' },

	{ id: 'folders.read', group: 'Report folders', label: 'Read folders' },
	{ id: 'folders.write', group: 'Report folders', label: 'Create and edit folders' },
	{ id: 'folders.delete', group: 'Report folders', label: 'Delete folders' },

	{ id: 'specs.read', group: 'Specs', label: 'Read specs' },
	{ id: 'specs.write', group: 'Specs', label: 'Create and edit specs' },
	{ id: 'specs.approve', group: 'Specs', label: 'Approve specs and change status' },
	{ id: 'specs.delete', group: 'Specs', label: 'Delete specs' },

	{ id: 'milestones.read', group: 'Milestones', label: 'Read milestones' },
	{ id: 'milestones.write', group: 'Milestones', label: 'Create and edit milestones' },
	{ id: 'milestones.delete', group: 'Milestones', label: 'Delete milestones' },

	{ id: 'work.read', group: 'Tasks', label: 'Read tasks and the board' },
	{ id: 'work.create', group: 'Tasks', label: 'Create tasks' },
	{ id: 'work.edit', group: 'Tasks', label: 'Edit a task plan' },
	{ id: 'work.claim', group: 'Tasks', label: 'Claim a task' },
	{ id: 'work.handoff', group: 'Tasks', label: 'Hand off a task' },
	{ id: 'work.notes', group: 'Tasks', label: 'Post notes' },
	{ id: 'work.checks', group: 'Tasks', label: 'Post checks' },
	{ id: 'work.scope', group: 'Tasks', label: 'Propose a scope change' },
	{ id: 'work.approve', group: 'Tasks', label: 'Approve a task' },
	{ id: 'work.accept', group: 'Tasks', label: 'Accept a result' },
	{ id: 'work.decide', group: 'Tasks', label: 'Decide a scope change' },
	{ id: 'work.drop', group: 'Tasks', label: 'Drop a task' },
	{ id: 'work.release', group: 'Tasks', label: 'Release' },
	{ id: 'work.reopen', group: 'Tasks', label: 'Reopen a task' },

	{ id: 'checklist.read', group: 'Checklist', label: 'Read checklist items' },
	{ id: 'checklist.write', group: 'Checklist', label: 'Create and edit checklist items' },
	{ id: 'checklist.delete', group: 'Checklist', label: 'Delete checklist items' },
	{ id: 'checklist.comment', group: 'Checklist', label: 'Comment on checklist items' },

	{ id: 'monitoring.read', group: 'Monitoring', label: 'Read monitors' },
	{ id: 'monitoring.write', group: 'Monitoring', label: 'Create and edit monitors' },
	{ id: 'monitoring.delete', group: 'Monitoring', label: 'Delete monitors' },

	{ id: 'activity.read', group: 'Activity', label: 'Read activity' }
];

const KNOWN = new Set(KEY_PERMISSIONS.map((item) => item.id));

export function knownPermission(id: string): boolean {
	return KNOWN.has(id);
}

export function permissionLabel(id: string): string {
	return KEY_PERMISSIONS.find((item) => item.id === id)?.label ?? id;
}

/** Keeps only known ids. Null means the column was empty, which is every action. */
export function readPermissions(value: unknown): string[] | null {
	if (!Array.isArray(value)) return null;
	const ids = value.filter((item): item is string => typeof item === 'string' && KNOWN.has(item));
	return [...new Set(ids)];
}

export function permissionGroups(): { group: string; items: KeyPermission[] }[] {
	const groups: { group: string; items: KeyPermission[] }[] = [];
	for (const item of KEY_PERMISSIONS) {
		const found = groups.find((group) => group.group === item.group);
		if (found) found.items.push(item);
		else groups.push({ group: item.group, items: [item] });
	}
	return groups;
}

/** Short line for the key list. Null permissions on a limited key means it was created before ticks. */
export function permissionSummary(access: 'super' | 'limited', permissions: string[] | null): string {
	if (access === 'super') return 'Super admin · every action · no caps';
	if (permissions === null) return 'Limited · every feature';
	if (permissions.length === 0) return 'Limited · no actions selected';
	const groups: string[] = [];
	for (const item of KEY_PERMISSIONS) {
		if (permissions.includes(item.id) && !groups.includes(item.group)) groups.push(item.group);
	}
	return `Limited · ${groups.join(', ')}`;
}
