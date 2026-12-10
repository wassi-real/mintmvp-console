<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import RecordDialog from '#lib/components/RecordDialog.svelte';
	import Time from '#lib/components/Time.svelte';
	import { page } from '$app/state';
	import { tick } from 'svelte';
	import { milestonePhase, milestonePriority } from '#lib/constants.ts';
	import { formatDate } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let creating = $state(false);
	let editing = $state<(typeof data.milestones)[number] | null>(null);
	let editOpen = $state(false);
	let focused = $state('');

	$effect(() => {
		const openId = page.url.searchParams.get('open');
		if (!openId || focused === openId) return;
		focused = openId;
		void tick().then(() => document.getElementById(openId)?.scrollIntoView({ block: 'center' }));
		if (!data.canEdit) return;
		const milestone = data.milestones.find((item) => item.id === openId);
		if (!milestone) return;
		editing = milestone;
		editOpen = true;
	});

	const base = $derived(`/dashboard/projects/${data.project.id}`);
</script>

<svelte:head>
	<title>Milestones · {data.project.name}</title>
</svelte:head>

<PageHeader
	title="Milestones"
	description="What must be achieved, and in what order. A milestone is an outcome, not an activity. Its dates are what the roadmap draws."
>
	{#if data.canEdit}
		<button type="button" class="btn btn-primary" onclick={() => (creating = true)}>
			<Plus size={18} /> New milestone
		</button>
	{/if}
</PageHeader>

{#if !data.scheduleReady}
	<p class="notice notice-warn mb-6">
		Apply <code class="mono">20261204210000_schedule.sql</code> in the Supabase SQL editor to save a start date.
		Due dates already work.
	</p>
{/if}

{#if data.milestones.length === 0}
	<EmptyState title="No milestones yet" message="Break an approved spec into outcomes. Name the state you will reach, not the activity.">
		{#if data.canEdit}
			<button type="button" class="btn btn-primary btn-lg" onclick={() => (creating = true)}>
				<Plus size={18} /> Add a milestone
			</button>
		{/if}
	</EmptyState>
{:else}
	<div class="list">
		{#each data.milestones as milestone (milestone.id)}
			<div class="list-row" id={milestone.id}>
				<button
					type="button"
					class="min-w-0 flex-1 text-left"
					onclick={() => {
						editing = milestone;
						editOpen = true;
					}}
				>
					<span class="block font-semibold wrap-break-word">{milestone.title}</span>
					<span class="block text-sm text-muted">
						{#if milestone.start_date}Starts {formatDate(milestone.start_date)} · {/if}
						{milestone.due_date ? `Due ${formatDate(milestone.due_date)}` : 'No due date'}
						· <Time value={milestone.created_at} />
					</span>
				</button>
				{#if milestone.due_date}
					<a href="{base}?week={milestone.due_date}" class="btn btn-sm">On the calendar</a>
				{/if}
				<Badge option={milestonePriority(milestone.priority)} />
				<Badge option={milestonePhase(milestone.phase)} />
			</div>
		{/each}
	</div>
{/if}

{#if data.canEdit}
	<RecordDialog bind:open={creating} noun="milestone" fields={data.fields} size="lg" />
	<RecordDialog bind:open={editOpen} noun="milestone" fields={data.fields} record={editing} size="lg" />
{/if}
