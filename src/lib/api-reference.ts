// Public description of the project API. The server enforces this same list.
// Safe to import from pages: it has no secrets and no database access.

import { MILESTONE_PHASES, MILESTONE_PRIORITIES, PRIORITIES, PROJECT_STATUSES, SPEC_STATUSES, TASK_STATUSES } from './constants.ts';

export type FieldKind = 'string' | 'text' | 'date' | 'enum' | 'uuid' | 'uuids' | 'number' | 'boolean' | 'tags' | 'url';

export interface ApiField {
	name: string;
	kind: FieldKind;
	required?: boolean;
	nullable?: boolean;
	max?: number;
	min?: number;
	options?: readonly string[];
}

export interface ApiResource {
	slug: string;
	title: string;
	summary: string;
	/** Verbs allowed on the collection. Project is a single record, so PATCH updates that record. */
	methods: readonly ('GET' | 'POST' | 'PATCH' | 'DELETE')[];
	fields: readonly ApiField[];
	filters?: readonly string[];
	/** Free and Mint caps per project per calendar month. A Mint cap of 0 means no cap. */
	monthly?: { free: number; premium: number };
	/** Omitted from list responses. Still returned when you fetch one record. */
	listOmits?: readonly string[];
	example?: Record<string, unknown>;
}

const values = (options: readonly { value: string }[]) => options.map((option) => option.value);

export const API_RESOURCES: readonly ApiResource[] = [
	{
		slug: 'project',
		title: 'Project',
		summary: 'The project this key belongs to. A key cannot see or change any other project.',
		methods: ['GET', 'PATCH'],
		fields: [
			{ name: 'name', kind: 'string', required: true, max: 120 },
			{ name: 'description', kind: 'text', max: 2000 },
			{ name: 'status', kind: 'enum', required: true, options: values(PROJECT_STATUSES) },
			{ name: 'priority', kind: 'enum', required: true, options: values(PRIORITIES) },
			{ name: 'target_date', kind: 'date', nullable: true },
			{ name: 'repo_url', kind: 'url', nullable: true },
			{ name: 'staging_url', kind: 'url', nullable: true },
			{ name: 'production_url', kind: 'url', nullable: true }
		],
		example: { description: 'Updated from the API.' }
	},
	{
		slug: 'specs',
		title: 'Specs',
		summary: 'What must be accomplished. A spec resolves one or more reports into one testable outcome. Send report_ids. Leave status draft. An agent key that sets status to approved, in_dev, or completed receives 403. A person approves it in Mint.',
		methods: ['GET', 'POST', 'PATCH', 'DELETE'],
		filters: ['status'],
		monthly: { free: 30, premium: 0 },
		fields: [
			{ name: 'title', kind: 'string', required: true, max: 200 },
			{ name: 'status', kind: 'enum', options: values(SPEC_STATUSES) },
			{ name: 'summary', kind: 'text', nullable: true, max: 8000 },
			{ name: 'goal', kind: 'text', nullable: true, max: 8000 },
			{ name: 'acceptance_criteria', kind: 'text', nullable: true, max: 8000 },
			{ name: 'edge_cases', kind: 'text', nullable: true, max: 8000 },
			{ name: 'regression_risks', kind: 'text', nullable: true, max: 8000 },
			{ name: 'report_ids', kind: 'uuids' }
		],
		example: {
			title: 'Fix the broken invite link',
			status: 'draft',
			summary: 'Invited people land on a blank page.',
			goal: 'An invite opens the workspace the person was invited to.'
		}
	},
	{
		slug: 'milestones',
		title: 'Milestones',
		summary: 'An achieved state, in logical order. The title is an outcome, not an activity. Dates are what the roadmap draws. Link the spec with spec_id.',
		methods: ['GET', 'POST', 'PATCH', 'DELETE'],
		filters: ['phase', 'priority'],
		monthly: { free: 30, premium: 0 },
		fields: [
			{ name: 'title', kind: 'string', required: true, max: 200 },
			{ name: 'description', kind: 'text', max: 8000 },
			{ name: 'phase', kind: 'enum', options: values(MILESTONE_PHASES) },
			{ name: 'priority', kind: 'enum', options: values(MILESTONE_PRIORITIES) },
			{ name: 'start_date', kind: 'date', nullable: true },
			{ name: 'due_date', kind: 'date', nullable: true },
			{ name: 'spec_id', kind: 'uuid', nullable: true },
			{ name: 'deliverables', kind: 'text', max: 8000 }
		],
		example: {
			title: 'Invite link works',
			phase: 'planning',
			priority: 'p2_high',
			start_date: '2026-12-04',
			due_date: '2026-12-08'
		}
	},
	{
		slug: 'tasks',
		title: 'Tasks',
		summary: 'The old checklist. Do not use this for a plan. A task an agent claims is POST /api/v1/work.',
		methods: ['GET', 'POST', 'PATCH', 'DELETE'],
		filters: ['status', 'priority'],
		monthly: { free: 30, premium: 0 },
		fields: [
			{ name: 'title', kind: 'string', required: true, max: 200 },
			{ name: 'description', kind: 'text', nullable: true, max: 10000 },
			{ name: 'status', kind: 'enum', options: values(TASK_STATUSES) },
			{ name: 'priority', kind: 'enum', options: values(PRIORITIES) },
			{ name: 'assignee_user_id', kind: 'uuid', nullable: true },
			{ name: 'due_date', kind: 'date', nullable: true },
			{ name: 'parent_task_id', kind: 'uuid', nullable: true },
			{ name: 'spec_id', kind: 'uuid', nullable: true },
			{ name: 'labels', kind: 'tags' },
			{ name: 'branch_name', kind: 'string', nullable: true, max: 200 }
		],
		example: { title: 'Ship the billing page', status: 'backlog', priority: 'high' }
	},
	{
		slug: 'reports',
		title: 'Reports',
		summary: 'The raw ask: a meeting, a complaint, or an idea, before anyone turns it into a spec. List responses omit content. Fetch one report to read it.',
		methods: ['GET', 'POST', 'PATCH', 'DELETE'],
		filters: ['folder_id'],
		monthly: { free: 5, premium: 40 },
		listOmits: ['content'],
		fields: [
			{ name: 'title', kind: 'string', required: true, max: 300 },
			{ name: 'content', kind: 'text', required: true, max: 400000 },
			{ name: 'folder_id', kind: 'uuid', nullable: true }
		],
		example: { title: 'Week 12', content: '## Done\n\n- Shipped invites' }
	},
	{
		slug: 'report-folders',
		title: 'Report folders',
		summary: 'Folders that group reports.',
		methods: ['GET', 'POST', 'PATCH', 'DELETE'],
		fields: [
			{ name: 'name', kind: 'string', required: true, max: 80 },
			{ name: 'icon', kind: 'string', max: 40 }
		],
		example: { name: 'Weekly' }
	},
	{
		slug: 'monitoring-targets',
		title: 'Monitoring',
		summary: 'URLs the console checks. Fetching one target also returns its recent checks.',
		methods: ['GET', 'POST', 'PATCH', 'DELETE'],
		fields: [
			{ name: 'name', kind: 'string', required: true, max: 100 },
			{ name: 'url', kind: 'url', required: true },
			{ name: 'enabled', kind: 'boolean' }
		],
		example: { name: 'Live website', url: 'https://example.com', enabled: true }
	},
	{
		slug: 'activity',
		title: 'Activity',
		summary: 'The project activity log. Read only. Writes from this API are recorded here.',
		methods: ['GET'],
		fields: []
	}
];

export function resourceBySlug(slug: string): ApiResource | undefined {
	return API_RESOURCES.find((resource) => resource.slug === slug);
}
