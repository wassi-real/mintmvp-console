import { workState } from '#lib/constants.ts';
import { CLAIM_HOURS, STALE_HOURS, defaultNext } from '#lib/work-rules.ts';
import { board, type WorkScope } from './work.ts';

/**
 * The skill anyone can read and save. No API key. It does not name a project or its open work.
 * A project key adds that live picture on top of these same rules.
 */
export function installableSkill(origin: string): string {
	const api = `${origin}/api/v1`;
	return [
		'# Mint skill',
		'',
		'Read this before you touch the product. No API key is required to read it or to install it.',
		`Install: save ${api}/skill?install=1 as SKILL.md.`,
		'',
		'Calls that change a project need a project key. Send these headers on every one of those calls:',
		'Authorization: Bearer mint_…',
		'X-Agent-Name: a short name you keep for the whole session',
		'Content-Type: application/json',
		'A create response is JSON: { "data": { "id": "..." } }. Use data.id on the next call. Errors are { "error": "..." } with a status of 400, 403, 409, or 402.',
		'',
		'## Be strict',
		'A change is a chain of different jobs. Do them in this order. Do not start coding, and do not skip a layer. A chat reply is not approval. If a call returns 403, stop and send the person the link in the error.',
		'',
		'1. Report. What do we want?',
		`POST ${api}/reports`,
		'{"title":"Shoppers need a cart","content":"People asked for a way to pick products and pay. The note is raw. It is not a plan."}',
		'Save the id from the response. created_by becomes your X-Agent-Name.',
		'',
		'2. Specification. What must be accomplished?',
		`POST ${api}/specs`,
		'{"title":"A shopper can check out","summary":"One local shop. A person can add a product to a cart and place an order.","goal":"An order is stored with its items and a total.","acceptance_criteria":"Add two products. Add one to the cart. Check out. The order total matches the product price.","report_ids":["<report id>"]}',
		'Leave status off, or send "draft". status "approved", "in_dev", or "completed" returns 403. A person approves the spec in Mint. Mint then stores their name in approved_by and the time in approved_at.',
		`Wait. GET ${api}/specs/<spec id> until status is "approved". A milestone or a task posted against a draft spec returns 409. Do not edit the spec after it leaves draft. If the ask changes, POST another report.`,
		'',
		'3. Milestone. What must be achieved, and in what order?',
		`POST ${api}/milestones`,
		'{"title":"Checkout stores an order","spec_id":"<approved spec id>","priority":"p2_high","phase":"planning","start_date":"YYYY-MM-DD","due_date":"YYYY-MM-DD","description":"The achieved state is a stored order, not the activity of coding a cart."}',
		'The title is an achieved state. Dates are when. The roadmap is drawn from these dates. Do not create a roadmap record.',
		'',
		'4. Task and phase. How exactly will we do it?',
		`POST ${api}/work`,
		'{"title":"Store an order from the cart","outcome":"Checkout writes an order and its lines into the local database.","plan":"1. List products. 2. Add to cart. 3. Post the order.","acceptance":"The stored total equals the sum of the line prices.","spec_id":"<spec id>","milestone_id":"<milestone id>","phase":"Checkout","priority":"high","due_at":"YYYY-MM-DD"}',
		'Do not send "approve": true. That returns 403. Do not use POST /tasks. That old checklist is not the plan.',
		`Wait. GET ${api}/work/<work id> until state is "approved". A person does that in Mint.`,
		'',
		'5. Build only the approved task.',
		`POST ${api}/work/<work id>/claim`,
		`POST ${api}/work/<work id>/notes with {"body":"what you just did"} returns 201.`,
		`POST ${api}/work/<work id>/checks with {"result":"passed","build":"local","body":"what you checked"} returns 201.`,
		'Then stop. A person accepts the result. You cannot accept, drop, or release it before that. Release is POST /work/<id>/release with {"version":"0.1.0"} only after state is "accepted".',
		'',
		'6. Roadmap. When will it happen?',
		`GET ${api}/milestones. Change a date with PATCH on that milestone. There is no roadmap record to edit.`,
		'',
		'Every task names its spec_id and milestone_id. Every spec names the report_ids it came from. If you cannot trace a task back to a report, write the report first.',
		'If building reveals a new ask, POST a new report. Do not quietly change the task. Extra scope is POST /work/<id>/scope with {"proposal":"...","reason":"..."}, then you wait.',
		'',
		'## What you must not do',
		'Approving a spec, approving a task, accepting a result, deciding a scope change, and dropping work belong to a person. Those calls return 403 and a link. Send the person that link.',
		`Docs: ${origin}/docs`
	].join('\n');
}

export interface SkillProject {
	name: string;
	description: string | null;
	production_url: string | null;
	staging_url: string | null;
	repo_url: string | null;
}

/**
 * The project skill. Built from the live project and its open work, so an agent that fetches it
 * sees the latest approved plans. It never includes another project.
 */
export async function buildProjectSkill(input: {
	scope: WorkScope;
	project: SkillProject;
	origin: string;
	agent?: string;
}): Promise<string> {
	const { scope, project, origin } = input;
	const api = `${origin}/api/v1`;
	const today = await board(scope);
	const withStart = await scope.db
		.from('milestones')
		.select('title, priority, phase, due_date, start_date')
		.eq('project_id', scope.project.id)
		.order('due_date', { ascending: true })
		.limit(8);
	const datesReady = !withStart.error || !/could not find the .+ column/i.test(withStart.error.message);
	const upcoming = datesReady
		? withStart
		: await scope.db
				.from('milestones')
				.select('title, priority, phase, due_date')
				.eq('project_id', scope.project.id)
				.order('due_date', { ascending: true })
				.limit(8);
	const lines: string[] = [];

	lines.push(`# Skill: ${project.name}`);
	lines.push('');
	lines.push(
		'You are working in Mint Console on this project only. Your API key cannot read other projects, other workspaces, keys, or stored provider tokens.'
	);
	if (input.agent) lines.push(`This request is from “${input.agent}”. Keep sending that name in X-Agent-Name.`);
	lines.push('');
	lines.push('## What this project is');
	lines.push(project.description?.trim() || 'No description has been written yet.');
	const links = [
		project.production_url ? `Live site: ${project.production_url}` : '',
		project.staging_url ? `Staging: ${project.staging_url}` : '',
		project.repo_url ? `Repository: ${project.repo_url}` : ''
	].filter(Boolean);
	if (links.length) lines.push(links.join('\n'));
	lines.push('');
	lines.push('## Be strict');
	lines.push(
		'A change is a chain of different jobs, not one plan written four times. Capture the ask before you define it. Define it before you break it into outcomes. Break it into outcomes before you write tasks. Do not start coding, and do not skip a layer. A chat reply is not approval.'
	);
	lines.push('1. Report. What do we want? POST /reports with title and content. Write the raw ask: the problem, the wish, the meeting note, the feedback. Do not organize it into a plan. created_by is your X-Agent-Name. A report is ready when the intent is captured, even if it is messy. Several reports may inform one spec.');
	lines.push(
		'2. Specification. What must be accomplished? POST /specs with title, summary, goal, acceptance_criteria, and report_ids (the report ids this spec draws on). Resolve conflicts, name what is out of scope, and say how a person can tell it is done. Leave status as draft. PATCH with status "approved", "in_dev", or "completed" returns 403. A person approves it in Mint, and Mint stores their name in approved_by and the time in approved_at. Do not edit a spec after it leaves draft. If the ask changed, POST a new report. Do not write a milestone from a draft.'
	);
	lines.push(
		'3. Milestone. What must be achieved, and in what order? POST /milestones. The title is an achieved state, not an activity. "Invite link works" is right. "Work on invites" is not. Set spec_id to the approved spec. One milestone can serve one spec here; if it satisfies more, name the others in description. Priority is p1_critical, p2_high, p3_normal, or p4_low. start_date and due_date (YYYY-MM-DD) are when it happens. They do not define the logical order. The roadmap is drawn from these dates. Do not create a separate roadmap record.'
	);
	lines.push(
		'4. Task and phase. How exactly will we do it? POST /work (not POST /tasks) with title, outcome, plan, acceptance, spec_id, milestone_id, phase, priority (low, medium, or high), and due_at as YYYY-MM-DD. A phase is a short name that groups tasks which can run together, such as "Invite email". A task is one actionable piece: an objective and a way to tell it is done. A person approves the task in Mint before you build it.'
	);
	lines.push(
		'5. Roadmap. When will it happen? Read GET /milestones. The calendar on Today is derived from those dates and from task due times. If a day changes, PATCH the milestone or the task. Do not keep a second schedule.'
	);
	lines.push('Every task must point at the milestone and the spec, and the spec must point at the reports, so the original ask is never lost. If you cannot trace a task back to a report, you do not understand the ask yet. Write the report.');
	lines.push('If building reveals a missing requirement or a wrong assumption, POST a new report or PATCH the spec. Do not quietly widen the task. Extra scope is POST /work/{id}/scope, then you wait.');
	lines.push('Finishing every task does not mean the spec is satisfied. The spec acceptance_criteria are the check. Say so in the handoff if they are not met.');
	lines.push('');
	lines.push('## How a task moves');
	lines.push(`- idea: ${defaultNext('idea')}`);
	lines.push(`- approved: ${defaultNext('approved')} A claim lasts ${CLAIM_HOURS} hours unless you renew it with a note or claim again.`);
	lines.push(`- in_progress: ${defaultNext('in_progress')}`);
	lines.push(`- check_failed: ${defaultNext('check_failed')}`);
	lines.push(`- qa_passed: ${defaultNext('qa_passed')}`);
	lines.push(`- accepted: ${defaultNext('accepted')}`);
	lines.push(`A task nobody claims for ${STALE_HOURS} hours shows under Needs you.`);
	lines.push('');
	lines.push('## What you do on an approved task');
	lines.push(`1. Read this skill at the start of a session: GET ${api}/skill`);
	lines.push(`2. Read the board: GET ${api}/board. "moving" is tasks you may pick up. Skip anything another agent has claimed.`);
	lines.push('3. Claim before you start: POST /work/{id}/claim. A 409 means someone else holds it.');
	lines.push('4. Build only the approved plan. To add scope, POST /work/{id}/scope with "proposal" and "reason", then continue without building it.');
	lines.push('5. Post progress with POST /work/{id}/notes. That returns 201. If you stop, POST /work/{id}/handoff with "note" and "next_action". Your name is X-Agent-Name. The time is stored on the note.');
	lines.push('6. When it is done, POST /work/{id}/checks with "result" ("passed" or "failed"), "build", and "body". That returns 201. Then check the result against the spec acceptance criteria. If the work revealed a new ask, POST /reports. Do not file the original ask as a closing note.');
	lines.push('');
	lines.push('## What you must not do');
	lines.push('Approving a plan, deciding a scope change, accepting a result, and dropping work belong to a person. Those calls return 403 and a link to the item in Mint. The item stays open. Send the person that link.');
	lines.push('You also cannot release work until a person has accepted it.');
	lines.push('');
	lines.push('## What Mint records');
	lines.push('- A claim, a note, a handoff, a check, and a scope proposal are stored on that work item. The next person sees them on the work page without your chat.');
	lines.push('- A passing check, a scope proposal, a new plan you create, and a reopen also notify owners and developers inside Mint.');
	lines.push('- A handoff does not send email. The next person finds it on the work item.');
	lines.push('- On 429, wait the number of seconds in Retry-After.');
	lines.push('');
	lines.push('## On the calendar');
	if (!datesReady) {
		lines.push('Start dates are not stored yet. Omit start_date until a person applies 20261204210000_schedule.sql. If another call says a column is missing, omit that field and say so.');
	}
	const dated = (upcoming.data ?? []).filter((row) => row.due_date || ('start_date' in row && row.start_date));
	if (upcoming.error || dated.length === 0) {
		lines.push('No milestone has a start or a due date yet. Add one before you promise a day.');
	} else {
		for (const row of dated) {
			const when = [
				'start_date' in row && row.start_date ? `starts ${row.start_date}` : '',
				row.due_date ? `due ${row.due_date}` : ''
			]
				.filter(Boolean)
				.join(', ');
			lines.push(`- ${row.priority ?? 'p3_normal'} · ${row.phase ?? 'planning'} · ${row.title}. ${when}.`);
		}
	}
	lines.push('Higher priority is p1_critical, then p2_high, then p3_normal, then p4_low. Do not put a low-priority change ahead of a higher one that is already due.');
	lines.push('');
	lines.push('## Open right now');
	if (!today.ready) {
		lines.push('The work loop is not available on this server yet.');
	} else if (today.needsYou.length + today.moving.length + today.slipped.length === 0) {
		lines.push('Nothing is open. For a new change, follow the order above: report, then spec, then milestone, then POST /work. Wait for a person to approve the spec before a milestone, and the task before you build.');
	} else {
		for (const card of today.needsYou.slice(0, 8)) {
			lines.push(`- Needs a person (${card.kind}): ${card.title}. ${card.detail}`);
		}
		for (const card of today.moving.slice(0, 8)) {
			const who = card.owner ? `claimed by ${card.owner}` : 'unclaimed';
			lines.push(`- ${workState(card.state).label}, ${who}: ${card.title}. Next: ${card.next}`);
		}
		for (const card of today.slipped.slice(0, 5)) {
			const last = card.failures.at(-1);
			lines.push(
				`- Slipped: ${card.title}.${last ? ` Last failure${last.build ? ` on ${last.build}` : ''}: ${last.body}` : ''}`
			);
		}
	}
	lines.push('');
	lines.push('## API');
	lines.push(`Base: ${api}`);
	lines.push('Headers: Authorization: Bearer <project key>, X-Agent-Name: <your name>');
	lines.push(`Docs: ${origin}/docs`);
	lines.push(`This project in Mint: ${origin}/dashboard/projects/${scope.project.id}`);
	return lines.join('\n');
}
