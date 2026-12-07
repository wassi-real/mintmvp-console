<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import { page } from '$app/state';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import RecordDialog from '#lib/components/RecordDialog.svelte';
	import Time from '#lib/components/Time.svelte';
	import { PRIORITIES, workState } from '#lib/constants.ts';
	import type { Field } from '#lib/fields.ts';
	import { WORK_NOTICES } from '#lib/work-notices.ts';
	import { PLAN_FIELDS } from '#lib/work-rules.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const base = $derived(`/dashboard/projects/${data.project.id}`);
	let creating = $state(page.url.searchParams.get('new') === '1');

	const fields = $derived<readonly Field[]>([
		...PLAN_FIELDS,
		{ name: 'priority', label: 'Priority', type: 'select', options: PRIORITIES, initial: 'medium' },
		{ name: 'due_at', label: 'Due', type: 'date' },
		{
			name: 'phase',
			label: 'Phase',
			type: 'text',
			max: 80,
			placeholder: 'Invite email',
			hint: 'A short name that groups tasks which can run together. Leave blank if this task stands alone.'
		},
		{ name: 'spec_id', label: 'Spec this comes from', type: 'select', nullable: true, options: data.specs },
		{ name: 'milestone_id', label: 'Milestone this achieves', type: 'select', nullable: true, options: data.milestones },
		{
			name: 'approve',
			label: 'Approve this plan now, so agents can start',
			type: 'checkbox',
			initial: true,
			wide: true
		}
	]);

	const filters = [
		{ value: 'open', label: 'Open' },
		{ value: 'released', label: 'Released' },
		{ value: 'dropped', label: 'Dropped' },
		{ value: 'all', label: 'All' }
	];

	const grouped = $derived.by(() => {
		const named = new Map<string, typeof data.items>();
		const loose: typeof data.items = [];
		for (const item of data.items) {
			const phase = item.phase?.trim();
			if (!phase) {
				loose.push(item);
				continue;
			}
			const list = named.get(phase) ?? [];
			list.push(item);
			named.set(phase, list);
		}
		return { phases: [...named.entries()].sort((a, b) => a[0].localeCompare(b[0])), loose };
	});

	function claimLine(item: (typeof data.items)[number]): string {
		if (item.claimed_by && item.claim_until && Date.parse(item.claim_until) > Date.now()) {
			return `Claimed by ${item.claimed_by}`;
		}
		return '';
	}
</script>

<svelte:head>
	<title>Tasks · {data.project.name}</title>
</svelte:head>

<PageHeader
	title="Tasks"
	description="How the outcome gets done. Each task is one piece of a milestone, and can share a phase with tasks that run together. Approve it here, or tell the agent to approve it, before anyone builds it."
>
	{#if data.canEdit}
		<button type="button" class="btn btn-primary" onclick={() => (creating = true)}>
			<Plus size={18} /> New task
		</button>
	{/if}
</PageHeader>

{#if !data.ready}
	<p class="notice notice-warn mb-8">
		The work loop is not in the database yet. Apply the migration
		<code class="mono">20261125120000_work_loop_and_api_limits.sql</code> in the Supabase SQL editor, then refresh.
	</p>
{/if}

<nav class="seg mb-6" aria-label="Filter tasks">
	{#each filters as filter (filter.value)}
		<a
			href="?show={filter.value}"
			class="seg-item"
			aria-current={data.show === filter.value ? 'page' : undefined}
			data-sveltekit-replacestate
		>
			{filter.label}
		</a>
	{/each}
</nav>

{#if data.items.length === 0}
	<EmptyState
		title={data.show === 'open' ? 'No open tasks' : 'Nothing here yet'}
		message="Break a milestone into one actionable piece. Name its phase if other tasks belong with it."
	>
		{#if data.canEdit}
			<button type="button" class="btn btn-primary" onclick={() => (creating = true)}>
				<Plus size={18} /> New task
			</button>
			<a href="{base}/api-keys" class="btn">Connect agent</a>
		{/if}
	</EmptyState>
{:else}
	{#snippet taskList(items: typeof data.items)}
		<div class="list">
			{#each items as item (item.id)}
				<a href="{base}/work/{item.id}" class="list-row flex-wrap">
					<span class="min-w-0 flex-1">
						<span class="block font-semibold wrap-break-word">{item.title}</span>
						<span class="block text-[0.9rem] text-muted wrap-break-word">
							{#if item.created_by}From {item.created_by} · {/if}
							{#if claimLine(item)}{claimLine(item)} · {/if}
							{#if item.priority}{item.priority} priority · {/if}
							{#if item.due_at}Due <Time value={item.due_at} /> · {/if}
							{#if item.next_action}Next: {item.next_action} · {/if}
							Created <Time value={item.created_at} />
						</span>
					</span>
					{#if item.plan_version > 1}
						<span class="chip text-muted">Plan v{item.plan_version}</span>
					{/if}
					<Badge option={workState(item.state)} />
				</a>
			{/each}
		</div>
	{/snippet}

	{#if grouped.phases.length === 0}
		{@render taskList(data.items)}
	{:else}
		<div class="grid gap-8">
			{#each grouped.phases as [phase, items] (phase)}
				<section>
					<h2 class="mb-3 text-lg font-semibold">{phase}</h2>
					{@render taskList(items)}
				</section>
			{/each}
			{#if grouped.loose.length}
				<section>
					<h2 class="mb-3 text-lg font-semibold text-muted">No phase</h2>
					{@render taskList(grouped.loose)}
				</section>
			{/if}
		</div>
	{/if}
	{#if data.count > data.items.length}
		<p class="mt-4 text-muted">Showing the latest {data.items.length} of {data.count}.</p>
	{/if}
{/if}

<RecordDialog bind:open={creating} noun="task" {fields} size="lg">
	{#snippet extra()}
		<p class="notice mt-6">{WORK_NOTICES.create}</p>
	{/snippet}
</RecordDialog>
