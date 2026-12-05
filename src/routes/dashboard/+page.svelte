<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import HeroOrb from '#lib/components/HeroOrb.svelte';
	import Badge from '#lib/components/Badge.svelte';
	import ProjectOrb from '#lib/components/ProjectOrb.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import NeedsYou from '#lib/components/NeedsYou.svelte';
	import Time from '#lib/components/Time.svelte';
	import { projectStatus } from '#lib/constants.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const firstName = $derived(data.me.name.split(' ')[0]);
	const movingTotal = $derived(data.projects.reduce((sum, project) => sum + project.moving, 0));
	const stamp = new Date().toLocaleDateString('en-US', {
		weekday: 'long',
		month: 'long',
		day: 'numeric'
	});
	const orbs = ['var(--info)', 'var(--ok)', 'var(--warn)'];
</script>

<svelte:head>
	<title>Today · {data.workspace.name}</title>
</svelte:head>

<header class="mb-6 flex flex-wrap items-end justify-between gap-4">
	<div>
		<p class="eyebrow">{stamp}</p>
		<h1 class="mt-2 text-3xl font-semibold tracking-tight">Hello, {firstName}.</h1>
		<p class="mt-1 text-base text-muted">One thing at a time. You decide. Agents do the rest.</p>
	</div>
	{#if data.canEdit}
		<a href="/dashboard/projects?new=1" class="btn btn-primary"><Plus size={18} /> New project</a>
	{/if}
</header>

<section class="mb-8 grid items-stretch gap-4 lg:grid-cols-[1.5fr_0.9fr]">
	<div class="overview-hero">
		<p class="eyebrow">Today</p>
		<h2 class="mt-3 max-w-sm text-2xl font-semibold tracking-tight">
			{#if data.needs.length === 0}
				Nothing is waiting on you.
			{:else if data.needs.length === 1}
				One thing needs you.
			{:else}
				{data.needs.length} things need you.
			{/if}
		</h2>
		<p class="mt-2 max-w-sm text-muted">
			{#if data.needs.length === 0}
				Your agents can keep going. Open a project when you want to see the work.
			{:else}
				Approve a plan, decide extra scope, or accept a result. Then you are done.
			{/if}
		</p>
		{#if data.needs[0]}
			<a class="btn mt-5" href="/dashboard/projects/{data.needs[0].projectId}">Open it</a>
		{:else if data.projects[0]}
			<a class="btn mt-5" href="/dashboard/projects/{data.projects[0].id}">Open a project</a>
		{/if}
		<div class="orb-slot" aria-hidden="true">
			<HeroOrb />
		</div>
	</div>

	<div class="tile flex flex-col justify-between p-6">
		<div>
			<p class="text-sm font-semibold text-muted">Right now</p>
			<p class="mt-3 text-5xl font-semibold tracking-tight tabular-nums">{data.needs.length}</p>
			<p class="mt-1 text-muted">need you</p>
		</div>
		<p class="mt-6 text-sm text-muted">
			<strong class="text-fg tabular-nums">{movingTotal}</strong> moving across your projects.
		</p>
		<div class="mt-4 flex gap-1.5" aria-hidden="true">
			{#each orbs as color, i (color)}
				<span class="sphere" style="--orb: {color}; width: {i === 1 ? '1.35rem' : '1rem'}"></span>
			{/each}
		</div>
	</div>
</section>

{#if data.projects.length === 0}
	<EmptyState
		title="Create your first project"
		message="A project is one product. You approve plans, your agents do the work, and Mint keeps the record."
	>
		{#if data.canEdit}
			<a href="/dashboard/projects?new=1" class="btn btn-primary btn-lg">
				<Plus size={20} /> New project
			</a>
		{:else}
			<p class="text-muted">Ask a workspace owner to add a project.</p>
		{/if}
	</EmptyState>
{:else}
	{#if !data.workReady}
		<p class="notice notice-warn mb-8">
			The work loop is not in the database yet. Apply the migration
			<code class="mono">20261125120000_work_loop_and_api_limits.sql</code> in the Supabase SQL editor, then refresh.
		</p>
	{/if}

	<div class="grid items-start gap-8 xl:grid-cols-[1.2fr_0.8fr]">
		<section>
			<h2 class="mb-3 text-lg font-semibold">Needs you <span class="text-muted">{data.needs.length}</span></h2>
			{#if data.needs.length === 0}
				<p class="tile p-5 text-muted">Nothing needs you. Agents can keep going.</p>
			{:else}
				<NeedsYou cards={data.needs} canEdit={data.canEdit} projectNames={data.projectNames} />
			{/if}
		</section>

		<section>
			<div class="mb-3 flex items-baseline justify-between gap-3">
				<h2 class="text-lg font-semibold">Projects</h2>
				<a class="link text-sm" href="/dashboard/projects">View all</a>
			</div>
			<div class="grid gap-3">
				{#each data.projects as project (project.id)}
					<a href="/dashboard/projects/{project.id}" class="tile flex items-center gap-4 p-4">
						<ProjectOrb style={project.orb.style} color={project.orb.color} size={44} />
						<span class="min-w-0 flex-1">
							<span class="block truncate font-semibold">{project.name}</span>
							<span class="mt-0.5 block truncate text-sm text-muted">
								{project.needs} need you · {project.moving} moving
							</span>
						</span>
						<Badge option={projectStatus(project.status)} />
					</a>
				{/each}
			</div>
		</section>
	</div>

	<section class="mt-8">
		<h2 class="mb-3 text-lg font-semibold">Recent history</h2>
		{#if data.activity.length === 0}
			<p class="text-muted">Changes from you and your agents show up here.</p>
		{:else}
			<div class="list">
				{#each data.activity as entry (entry.id)}
					<a href="/dashboard/projects/{entry.project_id}/activity" class="list-row">
						<span class="min-w-0 flex-1">
							<span class="line-clamp-1 font-medium">{entry.action}</span>
							<span class="block truncate text-sm text-muted">
								{entry.actor} · {data.projectNames[entry.project_id]} · <Time value={entry.created_at} relative />
							</span>
						</span>
					</a>
				{/each}
			</div>
		{/if}
	</section>
{/if}

<style>
	.overview-hero {
		position: relative;
		overflow: hidden;
		min-height: 15rem;
		padding: 1.5rem min(15rem, 44%) 1.5rem 1.5rem;
		border: 1px solid var(--line);
		border-radius: var(--r-xl);
		background:
			radial-gradient(circle at 84% 50%, color-mix(in srgb, #4c1d78 22%, transparent), transparent 46%),
			var(--surface);
	}
	.orb-slot {
		position: absolute;
		top: 50%;
		right: -0.25rem;
		width: min(14rem, 46%);
		height: min(14rem, 100%);
		transform: translateY(-50%);
		border: 0;
		outline: none;
		background: transparent;
		box-shadow: none;
		pointer-events: none;
	}
	.sphere {
		display: block;
		border-radius: 999px;
		background: radial-gradient(circle at 32% 30%, #fff 0%, var(--orb) 42%, color-mix(in srgb, var(--orb) 55%, #000) 100%);
		box-shadow: inset -6px -8px 12px rgb(0 0 0 / 0.18);
	}
	@media (max-width: 720px) {
		.overview-hero {
			padding-right: 1.5rem;
		}
		.orb-slot {
			right: 0;
			width: 7.5rem;
			height: 7.5rem;
			opacity: 0.55;
		}
	}
</style>
