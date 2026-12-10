<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import Badge from '#lib/components/Badge.svelte';
	import EmptyState from '#lib/components/EmptyState.svelte';
	import Form from '#lib/components/Form.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import RecordDialog from '#lib/components/RecordDialog.svelte';
	import Time from '#lib/components/Time.svelte';
	import { page } from '$app/state';
	import { tick } from 'svelte';
	import { specStatus } from '#lib/constants.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let creating = $state(false);
	let editing = $state<(typeof data.specs)[number] | null>(null);
	let editOpen = $state(false);
	let focused = $state('');

	$effect(() => {
		const openId = page.url.searchParams.get('open');
		if (!openId || focused === openId) return;
		focused = openId;
		void tick().then(() => document.getElementById(openId)?.scrollIntoView({ block: 'center' }));
		if (!data.canEdit) return;
		const spec = data.specs.find((item) => item.id === openId);
		if (!spec) return;
		editing = spec;
		editOpen = true;
	});
</script>

<svelte:head>
	<title>Specs · {data.project.name}</title>
</svelte:head>

<PageHeader
	title="Specs"
	description="What must be accomplished. A spec turns one or more reports into a clear, testable outcome. Write it after the reports, and before a milestone."
>
	{#if data.canEdit}
		<button type="button" class="btn btn-primary" onclick={() => (creating = true)}>
			<Plus size={18} /> New spec
		</button>
	{/if}
</PageHeader>

{#if !data.linksReady}
	<p class="notice notice-warn mb-6">
		Apply <code class="mono">20261205220000_refinement.sql</code> in the Supabase SQL editor so a spec can remember which reports it came from.
	</p>
{/if}

{#if data.specs.length === 0}
	<EmptyState title="No specs yet" message="Read the reports, then write one outcome a person could hand to someone else. Say what done looks like.">
		{#if data.canEdit}
			<button type="button" class="btn btn-primary btn-lg" onclick={() => (creating = true)}>
				<Plus size={18} /> Write a spec
			</button>
		{/if}
	</EmptyState>
{:else}
	<div class="list">
		{#each data.specs as spec (spec.id)}
			<div class="list-row" id={spec.id}>
				<button
					type="button"
					class="min-w-0 flex-1 text-left"
					onclick={() => {
						editing = spec;
						editOpen = true;
					}}
				>
					<span class="block font-semibold wrap-break-word">{spec.title}</span>
					<span class="block text-sm text-muted">
						{spec.summary || spec.goal || 'No summary yet.'}
						{#if spec.source_reports.length}
							· From {spec.source_reports.length} report{spec.source_reports.length === 1 ? '' : 's'}
						{/if}
						{#if spec.approved_by}
							· Approved by {spec.approved_by}
							{#if spec.approved_at}· <Time value={spec.approved_at} />{/if}
						{/if}
						· Created <Time value={spec.created_at} />
					</span>
				</button>
				<Badge option={specStatus(spec.status)} />
				{#if data.canEdit && spec.status === 'draft'}
					<Form action="?/approve">
						{#snippet children({ pending })}
							<input type="hidden" name="id" value={spec.id} />
							<button type="submit" class="btn btn-primary btn-sm" disabled={pending}>
								{pending ? 'Approving…' : 'Approve'}
							</button>
						{/snippet}
					</Form>
				{/if}
			</div>
		{/each}
	</div>
{/if}

{#if data.canEdit}
	<RecordDialog bind:open={creating} noun="spec" fields={data.fields} size="lg" />
	<RecordDialog bind:open={editOpen} noun="spec" fields={data.fields} record={editing} size="lg" />
{/if}
