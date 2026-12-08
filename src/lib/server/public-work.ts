import type { RequestEvent } from '@sveltejs/kit';
import { WORK_STATES } from '#lib/constants.ts';
import { buildProjectSkill, installableSkill } from './project-skill.ts';
import { KEY_PERMISSIONS } from '#lib/key-permissions.ts';
import { authenticate, blockIfSpecDraft, can, fail, forbid, pageOf, readJson, reply, type ApiContext } from './public-api.ts';
import {
	acceptWork,
	addNote,
	approveWork,
	board,
	claimWork,
	createWork,
	decideScope,
	dropWork,
	editPlan,
	handOff,
	listWork,
	postCheck,
	proposeScope,
	releaseWork,
	reopenWork,
	workDetail,
	type Board,
	type Outcome,
	type WorkItem
} from './work.ts';

const STATE_IDS = WORK_STATES.map((state) => state.value) as string[];

function workUrl(event: RequestEvent, ctx: ApiContext, id: string): string {
	return `${event.url.origin}/dashboard/projects/${ctx.project.id}/work/${id}`;
}

function withUrl(event: RequestEvent, ctx: ApiContext, item: WorkItem) {
	return { ...item, url: workUrl(event, ctx, item.id) };
}

function send<T>(outcome: Outcome<T>, shape: (value: T) => unknown, status = 200): Response {
	if (!outcome.ok) return fail(outcome.status, outcome.error);
	return reply({ data: shape(outcome.value) }, status);
}

function boardPayload(event: RequestEvent, ctx: ApiContext, value: Board) {
	return {
		needs_you: value.needsYou.map((card) => ({
			kind: card.kind,
			work_id: card.workId,
			decision_id: card.decisionId ?? null,
			title: card.title,
			detail: card.detail,
			since: card.since,
			url: workUrl(event, ctx, card.workId)
		})),
		moving: value.moving.map((card) => ({
			work_id: card.workId,
			title: card.title,
			state: card.state,
			claimed_by: card.owner,
			claim_until: card.until,
			next_action: card.next,
			detail: card.detail,
			url: workUrl(event, ctx, card.workId)
		})),
		slipped: value.slipped.map((card) => ({
			work_id: card.workId,
			title: card.title,
			state: card.state,
			failures: card.failures,
			fixed_build: card.fixedBuild,
			deferred: card.deferred,
			released_version: card.released,
			follows: card.follows,
			at: card.at,
			url: workUrl(event, ctx, card.workId)
		}))
	};
}

function presentedKey(request: Request): string {
	const header = request.headers.get('authorization') ?? '';
	if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
	return (request.headers.get('x-api-key') ?? '').trim();
}

export async function handleSkill(event: RequestEvent): Promise<Response> {
	if (event.request.method !== 'GET') return fail(405, 'Use GET on /api/v1/skill.');
	const install = event.url.searchParams.has('install');
	if (!presentedKey(event.request)) {
		const skill = installableSkill(event.url.origin);
		if (install) {
			return new Response(skill, {
				headers: {
					'content-type': 'text/markdown; charset=utf-8',
					'access-control-allow-origin': '*',
					'cache-control': 'no-store'
				}
			});
		}
		return reply({
			skill,
			install: `${event.url.origin}/api/v1/skill?install=1`
		});
	}
	const ctx = await authenticate(event);
	if (ctx instanceof Response) return ctx;
	const skill = await buildProjectSkill({
		scope: ctx.work,
		project: ctx.project,
		origin: event.url.origin,
		agent: ctx.actor,
		visible: {
			project: can(ctx, 'project.read'),
			milestones: can(ctx, 'milestones.read'),
			work: can(ctx, 'work.read')
		}
	});
	const allowed = ctx.permissions
		? KEY_PERMISSIONS.filter((item) => ctx.permissions!.includes(item.id)).map((item) => `- ${item.label}`)
		: [];
	const abilities = ctx.permissions
		? allowed.length
			? `\n\n## What this key may do\n${allowed.join('\n')}\nAnything not listed returns 403.\n`
			: '\n\n## What this key may do\nNothing. Each other call returns 403.\n'
		: ctx.uncapped
			? '\n\n## What this key may do\nEvery action on this project. No request cap and no write cap.\n'
			: '\n\n## What this key may do\nEvery action on this project.\n';
	return reply({ skill: skill + abilities });
}

export async function handleBoard(event: RequestEvent): Promise<Response> {
	const ctx = await authenticate(event);
	if (ctx instanceof Response) return ctx;
	if (event.request.method !== 'GET') return fail(405, 'Use GET on /api/v1/board.');
	const blocked = forbid(ctx, 'work.read');
	if (blocked) return blocked;
	const value = await board(ctx.work);
	if (!value.ready) return fail(503, 'The work loop is not set up on this server yet. Ask the owner to apply the latest migration.');
	return reply({ data: boardPayload(event, ctx, value) });
}

export async function handleWorkList(event: RequestEvent): Promise<Response> {
	const ctx = await authenticate(event);
	if (ctx instanceof Response) return ctx;

	if (event.request.method === 'GET') {
		const blocked = forbid(ctx, 'work.read');
		if (blocked) return blocked;
		const page = pageOf(event.url);
		if ('error' in page) return fail(400, page.error);
		const state = event.url.searchParams.get('state') ?? '';
		if (state && !STATE_IDS.includes(state)) return fail(400, `state must be one of: ${STATE_IDS.join(', ')}.`);
		const open = event.url.searchParams.get('open') === 'true';
		const listed = await listWork(ctx.work, { state: state || undefined, open, ...page });
		if (!listed.ok) return fail(listed.status, listed.error);
		return reply({
			data: listed.value.items.map((item) => withUrl(event, ctx, item)),
			count: listed.value.count,
			limit: page.limit,
			offset: page.offset
		});
	}

	if (event.request.method !== 'POST') return fail(405, 'Use GET or POST on /api/v1/work.');
	const body = await readJson(event.request);
	if ('error' in body) return fail(400, body.error);
	const creating = forbid(ctx, ...(body.value.approve === true ? ['work.create', 'work.approve'] : ['work.create']));
	if (creating) return creating;
	if (body.value.spec_id) {
		const blocked = await blockIfSpecDraft(event.url.origin, ctx.project.id, body.value.spec_id, 'write a task');
		if (blocked) return blocked;
	}
	const created = await createWork(ctx.work, ctx.agent, body.value);
	return send(created, (item) => withUrl(event, ctx, item), 201);
}

export async function handleWorkItem(event: RequestEvent): Promise<Response> {
	const ctx = await authenticate(event);
	if (ctx instanceof Response) return ctx;
	const id = event.params.id ?? '';

	if (event.request.method === 'GET') {
		const blocked = forbid(ctx, 'work.read');
		if (blocked) return blocked;
		const detail = await workDetail(ctx.work, id);
		return send(detail, (value) => ({
			...withUrl(event, ctx, value.item),
			events: value.events,
			decisions: value.decisions,
			follows: value.follows,
			follow_ups: value.followUps
		}));
	}

	if (event.request.method !== 'PATCH') return fail(405, 'Use GET or PATCH on this work.');
	const editing = forbid(ctx, 'work.edit');
	if (editing) return editing;
	const body = await readJson(event.request);
	if ('error' in body) return fail(400, body.error);
	const edited = await editPlan(ctx.work, ctx.agent, id, body.value);
	return send(edited, (item) => withUrl(event, ctx, item));
}

export async function handleWorkAction(event: RequestEvent): Promise<Response> {
	const ctx = await authenticate(event);
	if (ctx instanceof Response) return ctx;
	if (event.request.method !== 'POST') return fail(405, 'Use POST for work actions.');
	const id = event.params.id ?? '';
	const action = event.params.action ?? '';

	const body = await readJson(event.request);
	if ('error' in body) return fail(400, body.error);
	const input = body.value;
	const shape = (item: WorkItem) => withUrl(event, ctx, item);

	const actionPermission: Record<string, string> = {
		claim: 'work.claim',
		handoff: 'work.handoff',
		notes: 'work.notes',
		checks: 'work.checks',
		scope: 'work.scope',
		approve: 'work.approve',
		accept: 'work.accept',
		drop: 'work.drop',
		decide: 'work.decide',
		release: 'work.release',
		reopen: 'work.reopen'
	};
	const needed = actionPermission[action];
	if (!needed) {
		return fail(
			404,
			'Unknown action. Use claim, handoff, notes, checks, scope, approve, accept, decide, drop, release or reopen.'
		);
	}
	const blocked = forbid(ctx, needed);
	if (blocked) return blocked;

	switch (action) {
		case 'claim':
			return send(await claimWork(ctx.work, ctx.agent, id, input), shape);
		case 'handoff':
			return send(await handOff(ctx.work, ctx.agent, id, input), shape);
		case 'notes':
			return send(await addNote(ctx.work, ctx.agent, id, input), shape, 201);
		case 'checks':
			return send(await postCheck(ctx.work, ctx.agent, id, input), shape, 201);
		case 'scope':
			return send(await proposeScope(ctx.work, ctx.agent, id, input), (decision) => decision, 201);
		case 'approve':
			return send(await approveWork(ctx.work, ctx.agent, id), shape);
		case 'accept':
			return send(await acceptWork(ctx.work, ctx.agent, id), shape);
		case 'drop':
			return send(await dropWork(ctx.work, ctx.agent, id, input), shape);
		case 'decide': {
			let decisionId = typeof input.decision_id === 'string' ? input.decision_id : '';
			if (!decisionId) {
				const pending = await ctx.work.db
					.from('work_decisions')
					.select('id')
					.eq('work_id', id)
					.eq('project_id', ctx.project.id)
					.eq('status', 'pending');
				if (pending.error) return fail(400, pending.error.message);
				const rows = pending.data ?? [];
				if (rows.length === 0) return fail(404, 'This task has no scope change waiting.');
				if (rows.length > 1) return fail(400, 'Send decision_id. This task has more than one scope change waiting.');
				decisionId = rows[0].id;
			}
			return send(await decideScope(ctx.work, ctx.agent, decisionId, input), (decision) => decision);
		}
		case 'release':
			return send(await releaseWork(ctx.work, ctx.agent, id, input), shape);
		case 'reopen':
			return send(await reopenWork(ctx.work, ctx.agent, id, input), shape, 201);
		default:
			return fail(
				404,
				'Unknown action. Use claim, handoff, notes, checks, scope, approve, accept, decide, drop, release or reopen.'
			);
	}
}
