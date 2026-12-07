// The prompt people paste into their coding agent. Shown on the Connect agent page and in the docs.

export function agentPrompt(input: { project: string; apiBase: string; docsUrl: string; key?: string }): string {
	const key = input.key || '<paste the key from Mint>';
	return `You are working on the project "${input.project}". Mint Console holds the plans I approved and the record of what happened. Use it as the source of truth.

API: ${input.apiBase}
Send these headers on every request:
  Authorization: Bearer ${key}
  X-Agent-Name: <a short name for yourself, for example claude-code>
Docs: ${input.docsUrl}

How to work:
1. At the start of every session, GET /skill and follow it. That address needs no key. With this key it also lists this project's open work. A change goes report, then spec, then milestone, then task (POST /work, not POST /tasks). The roadmap is drawn from the dates. Then GET /board. "moving" lists tasks you can pick up. Never start a task another agent has claimed.
2. Claim before you start: POST /work/{id}/claim. A 409 means someone else holds it. Pick something else.
3. Build only what the approved plan says. To add scope, POST /work/{id}/scope with "proposal" and "reason", then carry on without building it.
4. Post progress with POST /work/{id}/notes (this renews your claim). If you stop, POST /work/{id}/handoff with "note" and "next_action".
5. When it is done, run the checks and POST /work/{id}/checks with "result" ("passed" or "failed"), "build" and "body".
6. For a new change, capture the raw ask with POST /reports. Then POST /specs with report_ids and leave status draft. When I say the spec is approved, PATCH /specs/{id} with {"status":"approved"}. Then POST /milestones with an outcome title, spec_id, and dates. Then POST /work with spec_id, milestone_id, phase, priority and due_at. When I say the task is approved, POST /work/{id}/approve before you build. When I accept the result, POST /work/{id}/accept, then release. If the work reveals a new ask, POST /reports again. Do not invent a roadmap record.

When I tell you a spec, task, result, or scope change is approved, accepted, or dropped, mark it with the API. Do not do those on your own. I can also do them in Mint. On a 429, wait the number of seconds in Retry-After.`;
}
