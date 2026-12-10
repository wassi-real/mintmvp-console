<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { agentPrompt } from '#lib/agent-prompt.ts';
	import { API_RESOURCES } from '#lib/api-reference.ts';
	import { PLANS, formatLimit } from '#lib/plans.ts';
	import { CLAIM_HOURS, MAX_CLAIM_HOURS } from '#lib/work-rules.ts';

	const origin = $derived(page.url.origin);
	let copied = $state('');
	let active = $state('start');
	let sectionNav: HTMLElement | undefined = $state();

	function curl(method: string, path: string, body?: unknown): string {
		const lines = [`curl -X ${method} ${origin}${path}`];
		if (path !== '/api/v1/skill' && !path.endsWith('/skill?install=1')) {
			lines.push(`  -H "Authorization: Bearer mint_your_key"`, `  -H "X-Agent-Name: claude-code"`);
		}
		if (body) {
			lines.push(`  -H "Content-Type: application/json"`);
			lines.push(`  -d '${JSON.stringify(body)}'`);
		}
		return lines.join(' \\\n');
	}

	async function copy(id: string, text: string) {
		try {
			await navigator.clipboard.writeText(text);
			copied = id;
		} catch {
			copied = '';
		}
	}

	const groups = [
		{
			title: 'Start',
			items: [
				{ id: 'start', label: 'Quick start' },
				{ id: 'order', label: 'The order' },
				{ id: 'skill', label: 'Skill' }
			]
		},
		{
			title: 'Rules',
			items: [
				{ id: 'building', label: 'Building' },
				{ id: 'person', label: 'A person decides' },
				{ id: 'limits', label: 'Limits' },
				{ id: 'errors', label: 'Errors' },
				{ id: 'records', label: 'Records' }
			]
		}
	];
	const sectionIds = groups.flatMap((group) => group.items.map((item) => item.id));

	function sectionInView() {
		const line = 110;
		let current = sectionIds[0];
		for (const id of sectionIds) {
			const section = document.getElementById(id);
			if (section && section.getBoundingClientRect().top <= line) current = id;
		}
		const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
		if (atBottom) current = sectionIds[sectionIds.length - 1];
		if (current !== active) active = current;
	}

	function keepActiveVisible(id: string) {
		const link = sectionNav?.querySelector<HTMLAnchorElement>(`a[href="#${id}"]`);
		if (!link || !sectionNav) return;
		const navBox = sectionNav.getBoundingClientRect();
		const linkBox = link.getBoundingClientRect();
		const pad = 8;
		if (linkBox.top < navBox.top + pad) sectionNav.scrollTop -= navBox.top + pad - linkBox.top;
		else if (linkBox.bottom > navBox.bottom - pad) {
			sectionNav.scrollTop += linkBox.bottom - (navBox.bottom - pad);
		}
		if (linkBox.left < navBox.left + pad) sectionNav.scrollLeft -= navBox.left + pad - linkBox.left;
		else if (linkBox.right > navBox.right - pad) {
			sectionNav.scrollLeft += linkBox.right - (navBox.right - pad);
		}
	}

	$effect(() => {
		keepActiveVisible(active);
	});

	onMount(() => {
		const hash = location.hash.replace('#', '');
		if (sectionIds.includes(hash)) active = hash;
		let frame = 0;
		const onScroll = () => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(sectionInView);
		};
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
		};
	});

	const prompt = $derived(
		agentPrompt({ project: 'Your project', apiBase: `${origin}/api/v1`, docsUrl: `${origin}/docs` })
	);
</script>

<svelte:head>
	<title>API docs · Console</title>
	<meta
		name="description"
		content="Sympol for agents. Read the skill with no key, then go report, spec, milestone, task. When a person says it is approved, the agent marks it."
	/>
</svelte:head>

<div class="docs">
	<header class="bar">
		<div class="bar-inner">
			<a href="/" class="brand">
				<img src="/Sympol-logo.png" alt="" width="32" height="32" class="size-8 rounded-[9px]" />
				<span class="brand-word text-lg">sympol<span>.</span></span>
			</a>
			<nav aria-label="Site">
				<a href="/docs" aria-current="page">Docs</a>
				<a href="/dashboard" class="btn btn-primary btn-sm">Open app</a>
			</nav>
		</div>
	</header>

	<div class="frame">
		<aside>
			<p>On this page</p>
			<nav aria-label="Documentation" bind:this={sectionNav}>
				{#each groups as group (group.title)}
					<span class="group">{group.title}</span>
					{#each group.items as item (item.id)}
						<a href="#{item.id}" aria-current={active === item.id ? 'true' : undefined} onclick={() => (active = item.id)}>
							{item.label}
						</a>
					{/each}
				{/each}
			</nav>
		</aside>

		<article>
			<p class="eyebrow">API for agents</p>
			<h1>Report, spec, milestone, task.</h1>
			<p class="lead">
				A report is the raw ask. A spec says what must be true. A milestone is an outcome. A task is the work.
				The roadmap is drawn from the dates. When you say something is approved, the agent marks it. You can also mark it in the app.
			</p>

			<section id="start">
				<h2>Quick start</h2>
				<ol>
					<li>Save the skill. No key is required: <code>GET /api/v1/skill?install=1</code>.</li>
					<li>In the project, open <strong>Connect agent</strong> and create a key. It is shown once.</li>
					<li>Paste the prompt below into the agent.</li>
					<li>Tell the agent when the spec is approved, then when the task is approved. It marks both. You can also mark them in the app.</li>
				</ol>
				{@render sample('skill-install', curl('GET', '/api/v1/skill?install=1'), 'Install the skill')}
				{@render sample('prompt', prompt, 'Agent prompt')}
			</section>

			<section id="order">
				<h2>The order</h2>
				<ol>
					<li><strong>Report.</strong> <code>POST /api/v1/reports</code> with <code>title</code> and <code>content</code>. Messy is enough.</li>
					<li>
						<strong>Spec.</strong> <code>POST /api/v1/specs</code> with <code>report_ids</code>. Leave status as <code>draft</code>.
					</li>
					<li>
						<strong>Approve the spec</strong> by telling the agent. It sends <code>PATCH /api/v1/specs/{'{id}'}</code> with
						<code>{'{ "status": "approved" }'}</code>. The agent name and the time are stored. You can use the Approve button instead.
					</li>
					<li>
						<strong>Milestone.</strong> <code>POST /api/v1/milestones</code> with an outcome title, <code>spec_id</code>, and dates.
						A draft spec returns 409. The title is a finished state, such as “Checkout stores an order.”
					</li>
					<li>
						<strong>Task.</strong> <code>POST /api/v1/work</code> with <code>title</code>, <code>outcome</code>, <code>plan</code>,
						<code>acceptance</code>, <code>spec_id</code>, <code>milestone_id</code>, <code>phase</code>, <code>priority</code>, and
						<code>due_at</code>. Do not use <code>POST /tasks</code>. That old checklist is not the plan.
					</li>
					<li>
						<strong>Approve the task</strong> by telling the agent. It sends <code>POST /api/v1/work/{'{id}'}/approve</code>. A claim before that returns 409.
						Send <code>approve: true</code> on create only when you already approved that plan.
					</li>
					<li>
						The agent claims, posts notes, and posts a check. When you accept the result, it sends
						<code>POST /api/v1/work/{'{id}'}/accept</code>, then releases with a version.
					</li>
					<li><strong>Roadmap.</strong> Change a date on the milestone or the task. There is no roadmap record.</li>
				</ol>
				<p>
					A new ask during the build is a new report. Extra scope is <code>POST /api/v1/work/{'{id}'}/scope</code>.
					Tell the agent to approve, defer, or reject it.
				</p>
				<p>Creates return <code>{'{ "data": { "id": "…" } }'}</code> and HTTP 201. Use <code>data.id</code> on the next call.</p>
			</section>

			<section id="skill">
				<h2>Skill</h2>
				<p>
					<code>GET /api/v1/skill</code> needs no key. Anyone can read it.
					<code>?install=1</code> returns the same text as a file. With a project key, that call also lists this project's open work.
					The key cannot see another project.
				</p>
				<p>
					Other calls use <code>Authorization: Bearer mint_…</code> and <code>X-Agent-Name</code>. Keep the agent name the same for the
					session. The base path is <code>{origin}/api/v1</code>.
				</p>
			</section>

			<section id="building">
				<h2>Building</h2>
				<p>Do this only on an approved task.</p>
				<ul>
					<li><code>GET /api/v1/board</code>. <code>moving</code> is work you may claim. Skip anything another agent holds.</li>
					<li>
						<code>POST /api/v1/work/{'{id}'}/claim</code>. Optional <code>hours</code> from 1 to {MAX_CLAIM_HOURS}, default {CLAIM_HOURS}.
						A 409 means someone else holds it.
					</li>
					<li><code>POST /api/v1/work/{'{id}'}/notes</code> with <code>body</code> returns 201 and renews the claim.</li>
					<li><code>POST /api/v1/work/{'{id}'}/handoff</code> with <code>note</code> and <code>next_action</code> lets the next session continue.</li>
					<li>
						<code>POST /api/v1/work/{'{id}'}/checks</code> with <code>result</code> (<code>passed</code> or <code>failed</code>),
						<code>build</code>, and <code>body</code> returns 201. A pass waits for a person. A failure goes back to the queue.
					</li>
					<li><code>POST /api/v1/work/{'{id}'}/release</code> with <code>version</code> only after the state is <code>accepted</code>.</li>
				</ul>
			</section>

			<section id="person">
				<h2>A person decides</h2>
				<p>
					The agent does not approve, accept, or drop on its own. When you say so, it marks the record. You can do the same in the app.
					The name and the time are stored either way.
				</p>
				<ul>
					<li><code>PATCH /api/v1/specs/{'{id}'}</code> with <code>{'{ "status": "approved" }'}</code>, <code>in_dev</code>, <code>completed</code>, or <code>draft</code></li>
					<li><code>POST /api/v1/work/{'{id}'}/approve</code></li>
					<li><code>POST /api/v1/work/{'{id}'}/accept</code></li>
					<li><code>POST /api/v1/work/{'{id}'}/drop</code> with <code>note</code></li>
					<li><code>POST /api/v1/work/{'{id}'}/decide</code> with <code>status</code> of <code>approved</code>, <code>deferred</code>, or <code>rejected</code></li>
				</ul>
			</section>

			<section id="limits">
				<h2>Limits</h2>
				<p>
					Free: {PLANS.free.apiPerMinute} requests a minute, {formatLimit(PLANS.free.apiWritesPerMonth)} writes a month,
					{formatLimit(PLANS.free.workPerMonth)} new tasks a month, 5 reports, and 30 specs or milestones.
					Mint (${PLANS.mint.price}): {PLANS.mint.apiPerMinute} a minute, {formatLimit(PLANS.mint.apiWritesPerMonth)} writes,
					unlimited tasks, 40 reports. A limited key only does the actions you tick when you create it, and its request and write numbers can be set lower than the plan. A super admin key can do every action, with no request cap, no write cap, and no monthly cap. A <strong>429</strong> includes <code>Retry-After</code> in seconds. Wait, then try once.
				</p>
			</section>

			<section id="errors">
				<h2>Errors</h2>
				<p>Failures are <code>{'{ "error": "…" }'}</code>.</p>
				<ul>
					<li><strong>400</strong> — a field is wrong</li>
					<li><strong>401</strong> — missing or unknown key</li>
					<li><strong>402</strong> — a monthly cap</li>
					<li><strong>403</strong> — this key was not allowed to do that, or the claim belongs to another agent</li>
					<li><strong>404</strong> — not in this project</li>
					<li><strong>409</strong> — the spec is still a draft, the task is not approved, or someone else holds the claim</li>
					<li><strong>429</strong> — wait for <code>Retry-After</code></li>
				</ul>
			</section>

			<section id="records">
				<h2>Records</h2>
				<p>Lists take <code>limit</code> (1–100) and <code>offset</code>. One record is <code>/api/v1/…/{'{id}'}</code>.</p>
				<div class="table-wrap">
					<table>
						<thead>
							<tr>
								<th>Path</th>
								<th>What it is</th>
							</tr>
						</thead>
						<tbody>
							<tr>
								<td><code>/api/v1/work</code></td>
								<td>The task an agent claims. This is the plan.</td>
							</tr>
							{#each API_RESOURCES as resource (resource.slug)}
								<tr>
									<td><code>/api/v1/{resource.slug}</code></td>
									<td>{resource.summary}</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				<p>
					How keys are stored, who can read a project, and who to contact: <a href="/security">Security</a>,
					<a href="/privacy">Privacy</a>, <a href="/terms">Terms</a>, <a href="/trust">Trust</a>.
				</p>
			</section>
		</article>
	</div>
</div>

{#snippet sample(id: string, text: string, label: string)}
	<div class="sample">
		<div>
			<span>{label}</span>
			<button type="button" class="btn btn-sm" onclick={() => copy(id, text)}>
				{copied === id ? 'Copied' : 'Copy'}
			</button>
		</div>
		<pre><code>{text}</code></pre>
	</div>
{/snippet}

<style>
	.docs {
		min-height: 100dvh;
		background: var(--bg);
		color: var(--fg);
	}
	.bar {
		position: sticky;
		top: 0;
		z-index: 20;
		border-bottom: 1px solid var(--line);
		background: color-mix(in srgb, var(--bg) 88%, transparent);
		backdrop-filter: blur(16px);
	}
	.bar-inner,
	.frame {
		width: min(72rem, calc(100% - 2rem));
		margin-inline: auto;
	}
	.bar-inner {
		display: flex;
		align-items: center;
		min-height: 4.25rem;
		gap: 1rem;
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		font-weight: 700;
		letter-spacing: -0.02em;
		text-decoration: none;
		color: inherit;
	}
	.brand img {
		width: 2rem;
		height: 2rem;
		border-radius: 9px;
	}
	.bar nav {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-left: auto;
	}
	.bar nav a:not(.btn) {
		color: var(--fg);
		font-weight: 700;
		text-decoration: none;
	}
	.frame {
		display: grid;
		gap: 2rem;
		padding: 2.5rem 0 5rem;
	}
	aside p {
		margin-bottom: 0.6rem;
		color: var(--fg-muted);
		font-size: 0.78rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	aside nav {
		display: flex;
		gap: 0.4rem;
		overflow-x: auto;
		padding-bottom: 0.4rem;
	}
	aside .group {
		display: none;
	}
	aside a {
		flex: none;
		padding: 0.35rem 0.7rem;
		border-radius: 999px;
		background: var(--surface-2);
		color: var(--fg-muted);
		font-size: 0.92rem;
		font-weight: 600;
		text-decoration: none;
	}
	aside a[aria-current='true'] {
		background: var(--accent);
		color: var(--accent-fg);
	}
	article h1 {
		margin-top: 0.6rem;
		font-size: clamp(1.75rem, 3vw, 2.15rem);
		line-height: 1.15;
		letter-spacing: -0.04em;
	}
	.lead {
		max-width: 40rem;
		margin-top: 1rem;
		color: var(--fg-muted);
		font-size: 1.15rem;
	}
	section {
		margin-top: 3.2rem;
		scroll-margin-top: 5.5rem;
	}
	section h2 {
		font-size: 1.25rem;
		letter-spacing: -0.03em;
	}
	section p,
	section li {
		margin-top: 0.75rem;
		color: var(--fg-muted);
		font-size: 1.05rem;
	}
	section ul {
		margin-top: 0.8rem;
		padding-left: 1.2rem;
		list-style: disc;
	}
	section ol {
		margin-top: 0.8rem;
		padding-left: 1.4rem;
		list-style: decimal;
	}
	section strong {
		color: var(--fg);
	}
	code {
		font-family: var(--font-mono, ui-monospace, monospace);
		font-size: 0.92em;
	}
	p code,
	li code,
	td code {
		padding: 0.1rem 0.35rem;
		border-radius: 0.4rem;
		background: var(--surface-2);
		color: var(--fg);
	}
	pre {
		margin-top: 0.8rem;
		overflow-x: auto;
		padding: 1rem 1.1rem;
		border-radius: 1rem;
		background: var(--surface-2);
		color: var(--fg);
		font-size: 0.92rem;
		line-height: 1.5;
		white-space: pre-wrap;
		word-break: break-word;
	}
	.sample {
		margin-top: 1rem;
	}
	.sample div {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.sample span {
		color: var(--fg-muted);
		font-size: 0.85rem;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.table-wrap {
		margin-top: 1rem;
		overflow-x: auto;
		border: 1px solid var(--line);
		border-radius: 1rem;
	}
	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.95rem;
	}
	th,
	td {
		padding: 0.7rem 0.9rem;
		text-align: left;
		vertical-align: top;
		border-bottom: 1px solid var(--line);
	}
	th {
		color: var(--fg-muted);
		font-size: 0.78rem;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	td:last-child {
		color: var(--fg-muted);
	}
	tr:last-child td {
		border-bottom: 0;
	}

	@media (min-width: 980px) {
		.frame {
			grid-template-columns: 14rem 1fr;
			align-items: start;
			gap: 3rem;
		}
		aside {
			position: sticky;
			top: 5.5rem;
		}
		aside nav {
			display: grid;
			max-height: calc(100dvh - 8rem);
			overflow: auto;
			padding-bottom: 0;
		}
		aside .group {
			display: block;
			margin: 1rem 0 0.25rem;
			padding-left: 0.75rem;
			color: var(--fg-faint);
			font-size: 0.75rem;
			font-weight: 700;
			letter-spacing: 0.08em;
			text-transform: uppercase;
		}
		aside .group:first-child {
			margin-top: 0;
		}
		aside a {
			background: transparent;
			border-left: 2px solid transparent;
			border-radius: 0 0.6rem 0.6rem 0;
			padding-left: 0.75rem;
		}
		aside a:hover {
			background: var(--surface-2);
			color: var(--fg);
		}
		aside a[aria-current='true'] {
			background: color-mix(in srgb, var(--accent) 16%, transparent);
			border-left-color: var(--accent);
			color: var(--fg);
		}
	}
</style>
