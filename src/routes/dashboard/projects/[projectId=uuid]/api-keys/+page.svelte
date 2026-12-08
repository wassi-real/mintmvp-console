<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash from '@lucide/svelte/icons/trash';
	import { agentPrompt } from '#lib/agent-prompt.ts';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import Dialog from '#lib/components/Dialog.svelte';
	import Form from '#lib/components/Form.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Time from '#lib/components/Time.svelte';
import { KEY_PERMISSIONS, permissionGroups, permissionSummary } from '#lib/key-permissions.ts';
	import { formatLimit } from '#lib/plans.ts';
	import { toasts } from '#lib/toast.svelte.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let creating = $state(false);
	let access = $state<'limited' | 'super'>('limited');
	let picked = $state<Record<string, boolean>>(blankPicks());
	const groups = permissionGroups();
	let revealed = $state('');
	let copied = $state<'key' | 'prompt' | 'skill' | ''>('');
	let revoking = $state<{ id: string; name: string } | null>(null);
	let revokeOpen = $state(false);

	// The full key comes back once, inside the action result, and is never stored.
	$effect(() => {
		const key = form && 'key' in form ? String(form.key ?? '') : '';
		if (key) {
			revealed = key;
			creating = false;
			copied = '';
		}
	});

	const prompt = $derived(
		agentPrompt({ project: data.project.name, apiBase: data.apiBase, docsUrl: data.docsUrl, key: revealed })
	);
	const writesLeft = $derived(Math.max(data.limits.apiWritesPerMonth - data.usage.writes, 0));

	function blankPicks(): Record<string, boolean> {
		return Object.fromEntries(KEY_PERMISSIONS.map((item) => [item.id, false]));
	}

	function openCreate() {
		access = 'limited';
		picked = blankPicks();
		creating = true;
	}

	function setAll(on: boolean) {
		picked = Object.fromEntries(KEY_PERMISSIONS.map((item) => [item.id, on]));
	}

	function setGroup(group: string, on: boolean) {
		const next = { ...picked };
		for (const item of KEY_PERMISSIONS) {
			if (item.group === group) next[item.id] = on;
		}
		picked = next;
	}

	function groupOn(group: string): boolean {
		return KEY_PERMISSIONS.filter((item) => item.group === group).every((item) => picked[item.id]);
	}

	async function copy(what: 'key' | 'prompt' | 'skill') {
		const text = what === 'key' ? revealed : what === 'prompt' ? prompt : data.skill;
		try {
			await navigator.clipboard.writeText(text);
			copied = what;
			toasts.show(
				what === 'key' ? 'Key copied.' : what === 'prompt' ? 'Prompt copied. Paste it into your agent.' : 'Skill copied.'
			);
		} catch {
			toasts.show('Could not copy. Select the text and copy it by hand.', 'bad');
		}
	}
</script>

<svelte:head>
	<title>Connect agent · {data.project.name}</title>
</svelte:head>

<PageHeader
	title="Connect agent"
	description="Each key is for one agent. Tick what a limited key may do, or make a super admin key that can do everything."
>
	<button type="button" class="btn btn-primary" onclick={openCreate}>
		<Plus size={20} /> New key
	</button>
</PageHeader>

{#if revealed}
	<section class="notice notice-ok mb-8">
		<p class="font-semibold">Copy your new key now. It will not be shown again.</p>
		<div class="mt-3 flex flex-wrap gap-3">
			<code class="mono min-w-0 flex-1 rounded-block bg-bg px-4 py-3 break-all select-all">{revealed}</code>
			<button type="button" class="btn" onclick={() => copy('key')}>
				{#if copied === 'key'}<Check size={18} /> Copied{:else}<Copy size={18} /> Copy key{/if}
			</button>
		</div>
		<button type="button" class="btn btn-ghost btn-sm mt-3 -ml-2" onclick={() => (revealed = '')}>
			I have saved it
		</button>
	</section>
{/if}

<section class="panel mb-10">
	<div class="panel-header flex flex-wrap items-center justify-between gap-3">
		<h2 class="panel-title">Agent prompt</h2>
		<button type="button" class="btn btn-sm {revealed ? 'btn-primary' : ''}" onclick={() => copy('prompt')}>
			{#if copied === 'prompt'}<Check size={16} /> Copied{:else}<Copy size={16} /> Copy prompt{/if}
		</button>
	</div>
	<pre class="panel-body mono max-h-96 overflow-auto text-[0.85rem] leading-relaxed whitespace-pre-wrap">{prompt}</pre>
	<p class="px-6 pb-5 text-[0.9rem] text-muted">
		Paste this into the agent. Details are in the <a class="link" href="/docs">API docs</a>.
	</p>
</section>

<details class="panel mb-8">
	<summary class="panel-header cursor-pointer">
		<h2 class="panel-title">Project skill</h2>
	</summary>
	<div class="flex justify-end px-6 pt-4">
		<button type="button" class="btn btn-sm" onclick={() => copy('skill')}>
			{#if copied === 'skill'}<Check size={16} /> Copied{:else}<Copy size={16} /> Copy skill{/if}
		</button>
	</div>
	<pre class="panel-body mono max-h-96 overflow-auto text-[0.85rem] leading-relaxed whitespace-pre-wrap">{data.skill}</pre>
	<p class="px-6 pb-5 text-[0.9rem] text-muted">
		This project only. The agent should request <span class="mono">GET /api/v1/skill</span> each session.
	</p>
</details>

{#if !data.keyAccessReady}
	<p class="notice mb-8">
		Key limits need <span class="mono">20261208220000_api_key_access.sql</span> in the Supabase SQL editor. Until then, every key uses the workspace plan.
	</p>
{/if}
{#if !data.permissionsReady}
	<p class="notice mb-8">
		Action ticks need <span class="mono">20261208230000_api_key_permissions.sql</span> in the Supabase SQL editor. Until then, a limited key can still do every action on this project.
	</p>
{/if}

<p class="mb-8 text-muted">
	{data.limits.apiPerMinute} requests a minute · {data.usage.writes.toLocaleString('en-US')} of {formatLimit(data.limits.apiWritesPerMonth)} writes this month · {writesLeft.toLocaleString('en-US')} left · {data.limits.name} plan.
	<a class="link" href="/dashboard/billing">Plans</a>
</p>

<h2 class="mb-4 text-xl">Keys</h2>
{#if data.keys.length === 0}
	<p class="tile p-5 text-muted">No keys yet. Create one to connect your first agent.</p>
{:else}
	<div class="list">
		{#each data.keys as key (key.id)}
			<div class="list-row flex-wrap">
				<span class="flex size-12 shrink-0 items-center justify-center rounded-block bg-surface-2 text-muted" aria-hidden="true">
					<KeyRound size={21} />
				</span>
				<div class="min-w-64 flex-1">
					<p class="font-semibold">{key.name}</p>
					<p class="mono text-[0.9rem] text-muted">{key.key_prefix}…</p>
					<p class="text-[0.9rem] text-muted">{permissionSummary(key.access, key.permissions)}</p>
					{#if key.access !== 'super'}
						<p class="text-[0.9rem] text-muted">
							{key.requests_per_minute ?? data.limits.apiPerMinute} requests a minute · {formatLimit(key.writes_per_month ?? data.limits.apiWritesPerMonth)} writes a month
						</p>
					{/if}
				</div>
				<div class="text-[0.9rem] text-muted">
					<p>Created by {key.created_by || 'unknown'} · <Time value={key.created_at} relative /></p>
					<p>Last used <Time value={key.last_used_at} relative fallback="never" /></p>
				</div>
				<button
					type="button"
					class="btn btn-danger btn-sm"
					onclick={() => {
						revoking = { id: key.id, name: key.name };
						revokeOpen = true;
					}}
				>
					<Trash size={16} /> Revoke
				</button>
			</div>
		{/each}
	</div>
{/if}

<Dialog bind:open={creating} title="New agent key" size="lg">
	<Form action="?/create" reset={false}>
		{#snippet children({ pending, errors })}
			<label class="label" for="key-name">Name</label>
			<input
				id="key-name"
				name="name"
				class="input"
				required
				minlength="2"
				maxlength="80"
				placeholder="For example: Claude Code on my laptop"
				aria-invalid={errors.name ? 'true' : undefined}
			/>
			{#if errors.name}<p class="field-error">{errors.name}</p>{/if}
			<label class="label mt-4" for="key-access">Access</label>
			<select id="key-access" name="access" class="select" bind:value={access}>
				<option value="limited">Limited</option>
				<option value="super">Super admin</option>
			</select>
			{#if access === 'limited'}
				<div class="mt-4 flex flex-wrap items-center justify-between gap-3">
					<p class="label mb-0">What this key may do</p>
					<div class="flex gap-2">
						<button type="button" class="btn btn-sm" onclick={() => setAll(true)}>Select all</button>
						<button type="button" class="btn btn-sm" onclick={() => setAll(false)}>Clear</button>
					</div>
				</div>
				<p class="hint">Tick only the actions this agent should have. Anything left off returns an error.</p>
				<div class="mt-3 grid gap-4">
					{#each groups as group (group.group)}
						<fieldset class="rounded-block border border-line p-4">
							<legend class="px-1">
								<label class="flex items-center gap-3 font-semibold">
									<input
										type="checkbox"
										class="checkbox"
										checked={groupOn(group.group)}
										onchange={(event) => setGroup(group.group, event.currentTarget.checked)}
									/>
									{group.group}
								</label>
							</legend>
							<div class="mt-3 grid gap-2 sm:grid-cols-2">
								{#each group.items as item (item.id)}
									<label class="flex items-center gap-3">
										<input type="checkbox" name="perm" value={item.id} class="checkbox" bind:checked={picked[item.id]} />
										<span>{item.label}</span>
									</label>
								{/each}
							</div>
						</fieldset>
					{/each}
				</div>
				<label class="label mt-4" for="key-minute">Requests a minute</label>
				<input
					id="key-minute"
					name="requests_per_minute"
					class="input"
					type="number"
					min="1"
					max={data.limits.apiPerMinute}
					placeholder={String(data.limits.apiPerMinute)}
				/>
				<label class="label mt-4" for="key-writes">Writes a month</label>
				<input
					id="key-writes"
					name="writes_per_month"
					class="input"
					type="number"
					min="1"
					max={data.limits.apiWritesPerMonth}
					placeholder={formatLimit(data.limits.apiWritesPerMonth)}
				/>
				<p class="hint">Leave either blank to use the {data.limits.name} plan. A limited key cannot go above that plan.</p>
			{:else}
				<p class="hint">Every action, with no request cap, no write cap, and no monthly cap on reports, specs, milestones, or tasks. It still only sees this project.</p>
			{/if}
			<p class="hint">The key can read and change this project only. Agents show up under this name unless they send X-Agent-Name.</p>
			<div class="mt-8 flex flex-wrap justify-end gap-3">
				<button type="button" class="btn" onclick={() => (creating = false)}>Cancel</button>
				<button type="submit" class="btn btn-primary" disabled={pending}>
					{pending ? 'Creating…' : 'Create key'}
				</button>
			</div>
		{/snippet}
	</Form>
</Dialog>

<ConfirmDialog
	bind:open={revokeOpen}
	title="Revoke this key?"
	message={`“${revoking?.name ?? 'This key'}” will stop working immediately. Any agent using it will lose access.`}
	values={{ id: revoking?.id ?? '' }}
	confirmLabel="Revoke key"
/>
