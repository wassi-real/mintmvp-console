<script lang="ts">
	import Calendar from '@lucide/svelte/icons/calendar';
	import Check from '@lucide/svelte/icons/check';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Plus from '@lucide/svelte/icons/plus';
	import TrendingDown from '@lucide/svelte/icons/trending-down';
	import TrendingUp from '@lucide/svelte/icons/trending-up';
	import { invalidateAll } from '$app/navigation';
	import Dialog from '#lib/components/Dialog.svelte';
	import Form from '#lib/components/Form.svelte';
	import Time from '#lib/components/Time.svelte';
	import { projectStatus } from '#lib/constants.ts';
	import { initials } from '#lib/format.ts';
	import type { PageProps } from './$types';
	import './overview.css';

	let { data }: PageProps = $props();

	const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
	const covers = [
		{ light: '/brand/orbit-cover.svg', dark: '/brand/orbit-cover-dark.svg' },
		{ light: '/brand/fieldwork-cover.svg', dark: '/brand/fieldwork-cover-dark.svg' }
	];
	const kinds = {
		approve: 'Work approval',
		decide: 'Scope decision',
		accept: 'Result approval',
		stale: 'Waiting to be picked up'
	};

	const now = new Date();
	const stamp = now
		.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
		.toUpperCase();
	const hello = now.getHours() < 12 ? 'Good morning' : now.getHours() < 17 ? 'Good afternoon' : 'Good evening';
	const firstName = $derived(data.me.name.split(' ')[0] || data.me.name);
	const shown = $derived(data.projects.slice(0, 2));
	const latest = $derived(data.activity[0] ?? null);
	let showAll = $state(false);
	const visibleNeeds = $derived(showAll ? data.needs : data.needs.slice(0, 4));
	const batch = $derived(
		data.needs.filter((card) => card.kind === 'approve' || card.kind === 'accept' || (card.kind === 'decide' && card.decisionId))
	);
	const taskProject = $derived(data.projects.find((project) => project.moving > 0) ?? data.projects[0] ?? null);
	const peak = $derived(Math.max(1, ...data.week.bars));

	let batchOpen = $state(false);
	let batching = $state(false);
	let batchError = $state('');

	function dueLabel(value: string | null): string {
		const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
		if (!match) return 'No date yet';
		const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
		return `${months[Number(match[2]) - 1]} ${Number(match[3])}`;
	}

	function people(project: (typeof data.projects)[number]): string[] {
		return project.people.length ? project.people : [data.me.name];
	}

	function growth(): string {
		if (data.week.delta > 0) return `${data.week.delta} more than last week`;
		if (data.week.delta < 0) return `${Math.abs(data.week.delta)} fewer than last week`;
		return 'Same as last week';
	}

	async function approveAll() {
		batching = true;
		batchError = '';
		for (const card of batch) {
			const body = new FormData();
			const action = card.kind === 'accept' ? 'accept' : card.kind === 'decide' ? 'decide' : 'approve';
			if (action === 'decide') {
				body.set('decision', card.decisionId ?? '');
				body.set('status', 'approved');
			} else {
				body.set('id', card.workId);
			}
			const response = await fetch(`/dashboard/projects/${card.projectId}?/${action}`, {
				method: 'POST',
				headers: { accept: 'application/json', 'x-sveltekit-action': 'true' },
				body
			});
			const payload = (await response.json().catch(() => null)) as { type?: string; data?: { message?: string } } | null;
			if (!response.ok || payload?.type === 'failure' || payload?.type === 'error') {
				batchError = payload?.data?.message || `Could not approve “${card.title}”.`;
				batching = false;
				await invalidateAll();
				return;
			}
		}
		batching = false;
		batchOpen = false;
		await invalidateAll();
	}
</script>

<svelte:head>
	<title>Overview · {data.workspace.name}</title>
</svelte:head>

<div class="overview">
	<header class="page-header">
		<div>
			<p class="eyebrow">{stamp}</p>
			<h1>A little clarity. A lot of momentum.</h1>
			<p class="page-subtitle">{hello}, {firstName}. Let’s make room for your best work.</p>
		</div>
		{#if data.canEdit}
			<div class="header-actions">
				{#if taskProject}
					<a class="ov-button primary" href="/dashboard/projects/{taskProject.id}/work?new=1">
						<Plus size={16} /> New task
					</a>
				{:else}
					<a class="ov-button primary" href="/dashboard/projects?new=1"><Plus size={16} /> New project</a>
				{/if}
			</div>
		{/if}
	</header>

	<div class="dashboard-top">
		<section class="focus-hero" aria-labelledby="hero-title">
			<p class="eyebrow"><CircleCheck size={13} /> Ready for your go-ahead</p>
			<h2 id="hero-title">A few decisions.<br />A little momentum.</h2>
			<p>
				{#if data.needs.length === 0}
					No approvals are waiting.<br />Your team has the go-ahead.
				{:else if data.needs.length === 1}
					1 request is waiting for your approval.<br />A little direction goes a long way.
				{:else}
					{data.needs.length} requests are waiting for your approval.<br />A little direction goes a long way.
				{/if}
			</p>
			<a class="ov-button" href="#for-you"><CircleCheck size={14} /> Review approvals</a>
			<img
				class="hero-art"
				src="/brand/sympol-sculpture.svg"
				alt="An abstract sculptural loop, a symbol of momentum"
			/>
			<span class="hero-caption">SMALL STEPS, GOOD THINGS.</span>
		</section>

		<section class="week-card" aria-labelledby="week-title">
			<div class="card-heading">
				<h2 id="week-title">Your momentum</h2>
				<span class="subtle-chip">This week</span>
			</div>
			<div class="week-number">
				<strong>{data.week.total}</strong>
				<span>tasks completed</span>
			</div>
			<div class="week-growth">
				{#if data.week.delta < 0}
					<TrendingDown size={12} />
				{:else}
					<TrendingUp size={12} />
				{/if}
				{growth()}
			</div>
			<div class="week-chart" role="img" aria-label="{data.week.total} tasks completed this week">
				{#each days as day, index (index)}
					<div class="chart-day" class:current={index === data.week.today}>
						<div class="chart-track">
							<div
								class="chart-bar"
								class:current={index === data.week.today}
								class:completed={index !== data.week.today && data.week.bars[index] > 0}
								style="height: {data.week.bars[index] === 0 ? 12 : Math.max(28, Math.round((data.week.bars[index] / peak) * 100))}%"
							></div>
						</div>
						<span>{day}</span>
					</div>
				{/each}
			</div>
		</section>
	</div>

	<div class="dashboard-bottom">
		<section class="ap-dashboard" id="for-you" aria-labelledby="ap-dashboard-title">
			<div class="section-heading">
				<h2 id="ap-dashboard-title">For you <span class="section-count">{data.needs.length}</span></h2>
				<a class="text-button" href="/dashboard/notifications">View approvals <ChevronRight size={14} /></a>
			</div>
			<div class="ap-card">
				<div class="ap-card-toolbar">
					<div class="ap-queue-heading">
						<CircleCheck size={19} />
						<div>
							<strong>Awaiting approval</strong>
							<small>Your next decisions</small>
						</div>
					</div>
					{#if data.canEdit && batch.length}
						<button type="button" class="ov-button primary small" onclick={() => (batchOpen = true)}>
							<CircleCheck size={15} /> Approve all ({batch.length})
						</button>
					{/if}
				</div>
				{#if visibleNeeds.length === 0}
					<div class="ap-empty">
						<div class="ap-empty-icon"><CircleCheck size={23} /></div>
						<h3>You’re all caught up.</h3>
						<p>No requests are waiting for your approval.</p>
					</div>
				{:else}
					<div>
						{#each visibleNeeds as card (card.kind + card.workId + (card.decisionId ?? ''))}
							<article class="ap-row">
								<span class="ap-avatar" aria-hidden="true">{initials(data.projectNames[card.projectId] ?? 'Project')}</span>
								<a class="ap-request" href="/dashboard/projects/{card.projectId}/work/{card.workId}">
									<span class="ap-row-top">
										<span class="ap-kind">{kinds[card.kind]}</span>
										<span class="ap-due">{card.kind === 'stale' ? 'Nobody has picked it up' : 'Ready for review'}</span>
									</span>
									<strong class="ap-title">{card.title}</strong>
									<span class="ap-meta">{data.projectNames[card.projectId] ?? 'Project'}</span>
								</a>
								{#if data.canEdit}
									<div class="ap-actions">
										{#if card.kind === 'approve'}
											<Form action="/dashboard/projects/{card.projectId}?/approve">
												{#snippet children({ pending })}
													<input type="hidden" name="id" value={card.workId} />
													<button type="submit" class="ov-button ap-approve" disabled={pending}>
														<Check size={14} /> Approve
													</button>
												{/snippet}
											</Form>
										{:else if card.kind === 'accept'}
											<Form action="/dashboard/projects/{card.projectId}?/accept">
												{#snippet children({ pending })}
													<input type="hidden" name="id" value={card.workId} />
													<button type="submit" class="ov-button ap-approve" disabled={pending}>
														<Check size={14} /> Approve
													</button>
												{/snippet}
											</Form>
										{:else if card.kind === 'decide' && card.decisionId}
											<Form action="/dashboard/projects/{card.projectId}?/decide">
												{#snippet children({ pending })}
													<input type="hidden" name="decision" value={card.decisionId} />
													<button type="submit" class="ov-button ap-approve" name="status" value="approved" disabled={pending}>
														<Check size={14} /> Approve
													</button>
												{/snippet}
											</Form>
										{:else}
											<a class="ov-button small" href="/dashboard/projects/{card.projectId}/work/{card.workId}">Open</a>
										{/if}
									</div>
								{/if}
							</article>
						{/each}
					</div>
				{/if}
				{#if !showAll && data.needs.length > 4}
					<div class="ap-card-footer">
						<span>Showing 4 of {data.needs.length} requests</span>
						<button type="button" class="text-button" onclick={() => (showAll = true)}>
							View all {data.needs.length}
						</button>
					</div>
				{/if}
			</div>
		</section>

		<section aria-labelledby="projects-title">
			<div class="section-heading">
				<h2 id="projects-title">Projects in motion</h2>
				<a class="text-button" href="/dashboard/projects">
					View all <ChevronRight size={14} />
				</a>
			</div>
			{#if shown.length === 0}
				<p class="empty-projects">
					No projects yet.
					{#if data.canEdit}<a href="/dashboard/projects?new=1">Create one</a> to give the work a home.{/if}
				</p>
			{:else}
				{#each shown as project, index (project.id)}
					{@const art = covers[index % covers.length]}
					{@const percent = project.total === 0 ? 0 : Math.round((project.done / project.total) * 100)}
					<a class="project-preview" href="/dashboard/projects/{project.id}">
						<span class="preview-art">
							<img class="cover-light" src={art.light} alt="" />
							<img class="cover-dark" src={art.dark} alt="" />
						</span>
						<span class="preview-content">
							<span class="preview-label">{projectStatus(project.status).label}</span>
							<span class="preview-title">{project.name}</span>
							<span class="progress-label">
								<span>{project.done} of {project.total} tasks</span>
								<span>{percent}%</span>
							</span>
							<span class="progress-track">
								<span class="progress-fill" style="width: {percent}%"></span>
							</span>
							<span class="preview-bottom">
								<span class="avatar-stack">
									{#each people(project) as name, person (name)}
										<span class="ov-avatar {person === 1 ? 'b' : person === 2 ? 'c' : ''}">{initials(name)}</span>
									{/each}
								</span>
								<span class="preview-due"><Calendar size={12} /> {dueLabel(project.target_date)}</span>
							</span>
						</span>
					</a>
				{/each}
			{/if}
		</section>
	</div>

	<footer class="activity-strip">
		<div class="activity-copy">
			{#if latest}
				<span class="ov-avatar">{initials(latest.actor || 'Someone')}</span>
				<span>
					<strong>{(latest.actor || 'Someone').split(' ')[0]}</strong>
					<a href="/dashboard/projects/{latest.project_id}/activity">{latest.action}</a>
					<span> · <Time value={latest.created_at} relative /></span>
				</span>
			{:else}
				<span>Quiet for now. New activity will show up here.</span>
			{/if}
		</div>
		<span class="quiet-brand"><span class="brand-word">sympol<span>.</span></span> A little space for good work.</span>
	</footer>
</div>

<Dialog bind:open={batchOpen} title="Approve {batch.length} {batch.length === 1 ? 'request' : 'requests'}?">
	<p class="text-muted">These get your go-ahead. You can still open any of them first.</p>
	<ul class="mt-4 grid gap-3">
		{#each batch as card (card.kind + card.workId + (card.decisionId ?? ''))}
			<li>
				<strong class="block">{card.title}</strong>
				<span class="text-sm text-muted">{data.projectNames[card.projectId] ?? 'Project'} · {kinds[card.kind]}</span>
			</li>
		{/each}
	</ul>
	{#if batchError}
		<p class="notice notice-bad mt-4" role="alert">{batchError}</p>
	{/if}
	<div class="mt-6 flex flex-wrap justify-end gap-2">
		<button type="button" class="btn" onclick={() => (batchOpen = false)} disabled={batching}>Keep reviewing</button>
		<button type="button" class="btn btn-primary" onclick={approveAll} disabled={batching || batch.length === 0}>
			{batching ? 'Approving…' : `Approve ${batch.length}`}
		</button>
	</div>
</Dialog>
