<script lang="ts">
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import Form from '#lib/components/Form.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import WorkspaceMark from '#lib/components/WorkspaceMark.svelte';
	import { AVATAR_MAX_BYTES, AVATAR_TYPES, role as roleOption } from '#lib/constants.ts';
	import { WORKSPACE_ICONS } from '#lib/workspace-marks.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let leaving = $state(false);
	let chosen = $state('letters');
	let preview = $state<string | null>(null);
	let logoError = $state('');
	let logoArmed = false;

	const hasPicture = $derived(Boolean(data.workspace.logo?.startsWith('https://')));
	const shown = $derived(preview ?? (chosen === 'letters' ? null : chosen === 'keep' ? data.workspace.logo : `icon:${chosen}`));

	$effect(() => {
		const logo = data.workspace.logo;
		chosen = !logo ? 'letters' : logo.startsWith('icon:') ? logo.slice(5) : 'keep';
		preview = null;
		logoError = '';
	});

	$effect(() => {
		const current = chosen;
		if (!logoArmed) {
			logoArmed = true;
			return;
		}
		preview = null;
		void current;
		const input = document.getElementById('workspace-logo');
		if (input instanceof HTMLInputElement) input.value = '';
	});

	function onLogoChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		logoError = '';
		if (!file) return;
		if (!(AVATAR_TYPES as readonly string[]).includes(file.type)) logoError = 'Choose a PNG, JPG, WebP or GIF image.';
		else if (file.size > AVATAR_MAX_BYTES) logoError = 'Choose an image smaller than 2 MB.';
		if (logoError) {
			input.value = '';
			preview = null;
			return;
		}
		preview = URL.createObjectURL(file);
	}
</script>

<svelte:head>
	<title>Workspace settings · {data.workspace.name}</title>
</svelte:head>

<PageHeader title="Workspace settings" description="Manage {data.workspace.name} and your other workspaces." />

<div class="grid max-w-3xl gap-8">
	{#if data.invites.length > 0}
		<section class="panel">
			<header class="panel-header"><h2 class="panel-title">Invitations waiting for you</h2></header>
			<div class="grid gap-3 p-5">
				{#each data.invites as invite (invite.id)}
					<div class="flex flex-wrap items-center gap-4 rounded-block bg-surface-2 p-4">
						<div class="min-w-0 flex-1">
							<p class="text-lg font-semibold">{invite.organization_name}</p>
							<p class="text-[0.92rem] text-muted">
								{invite.invited_by_name ? `${invite.invited_by_name} invited you` : 'You were invited'}
								as {roleOption(invite.role).label}.
							</p>
						</div>
						<Form action="?/accept">
							{#snippet children({ pending })}
								<input type="hidden" name="id" value={invite.id} />
								<button type="submit" class="btn btn-primary" disabled={pending}>Join</button>
							{/snippet}
						</Form>
					</div>
				{/each}
			</div>
		</section>
	{/if}

	<section class="panel">
		<header class="panel-header"><h2 class="panel-title">This workspace</h2></header>
		<div class="panel-body">
			<dl class="mb-7 grid grid-cols-3 gap-3">
				<div class="rounded-block bg-surface-2 p-4">
					<dt class="eyebrow">Your role</dt>
					<dd class="mt-1.5 text-lg font-bold">{roleOption(data.workspace.role).label.replace(' (view only)', '')}</dd>
				</div>
				<div class="rounded-block bg-surface-2 p-4">
					<dt class="eyebrow">People</dt>
					<dd class="mt-1.5 text-lg font-bold tabular-nums">{data.memberCount}</dd>
				</div>
				<div class="rounded-block bg-surface-2 p-4">
					<dt class="eyebrow">Projects</dt>
					<dd class="mt-1.5 text-lg font-bold tabular-nums">{data.projectCount}</dd>
				</div>
			</dl>

			<Form action="?/rename" reset={false}>
				{#snippet children({ pending, errors })}
					<label class="label" for="workspace-name">Workspace name</label>
					<div class="flex flex-wrap gap-3">
						<input
							id="workspace-name"
							name="name"
							class="input min-w-0 flex-1"
							required
							minlength="2"
							maxlength="80"
							value={data.workspace.name}
							disabled={!data.isOwner}
							aria-invalid={errors.name ? 'true' : undefined}
						/>
						{#if data.isOwner}
							<button type="submit" class="btn btn-primary" disabled={pending}>
								{pending ? 'Saving…' : 'Save name'}
							</button>
						{/if}
					</div>
					{#if errors.name}<p class="field-error">{errors.name}</p>{/if}
					{#if !data.isOwner}<p class="hint">Only owners can rename the workspace.</p>{/if}
				{/snippet}
			</Form>
		</div>
	</section>

	<section class="panel" id="workspace-icon">
		<header class="panel-header"><h2 class="panel-title">Workspace icon</h2></header>
		<div class="panel-body">
			{#if !data.logoReady}
				<p class="notice notice-warn mb-5">
					Apply <code class="mono">20261210120000_workspace_logo.sql</code> in the Supabase SQL editor to save an icon or logo.
				</p>
			{/if}
			<Form action="?/logo" enctype="multipart/form-data" reset={false}>
				{#snippet children({ pending, errors })}
					<div class="flex flex-wrap items-start gap-6">
						<WorkspaceMark name={data.workspace.name} mark={shown} size={72} />
						<div class="min-w-0 flex-1">
							<p class="mb-3 text-sm text-muted">Letters, a built-in icon, or your own logo.</p>
							<div class="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Workspace icon">
								<label class="icon-choice" class:selected={chosen === 'letters'}>
									<input type="radio" name="icon" value="letters" bind:group={chosen} disabled={!data.isOwner} />
									<WorkspaceMark name={data.workspace.name} size={28} />
									<span>Letters</span>
								</label>
								{#each WORKSPACE_ICONS as icon (icon.id)}
									<label class="icon-choice" class:selected={chosen === icon.id}>
										<input type="radio" name="icon" value={icon.id} bind:group={chosen} disabled={!data.isOwner} />
										<WorkspaceMark name={data.workspace.name} mark="icon:{icon.id}" size={28} />
										<span>{icon.label}</span>
									</label>
								{/each}
								{#if hasPicture}
									<label class="icon-choice" class:selected={chosen === 'keep'}>
										<input type="radio" name="icon" value="keep" bind:group={chosen} disabled={!data.isOwner} />
										<WorkspaceMark name={data.workspace.name} mark={data.workspace.logo} size={28} />
										<span>Logo</span>
									</label>
								{/if}
							</div>
							<label class="label mt-5" for="workspace-logo">Logo</label>
							<input
								id="workspace-logo"
								name="logo"
								type="file"
								accept={AVATAR_TYPES.join(',')}
								class="block w-full text-[0.95rem] text-muted file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-block file:border-0 file:bg-surface-2 file:px-5 file:font-semibold file:text-fg hover:file:bg-surface-3"
								disabled={!data.isOwner || !data.logoReady}
								onchange={onLogoChange}
							/>
							<p class={logoError || errors.logo ? 'field-error' : 'hint'}>
								{logoError || errors.logo || 'PNG, JPG, WebP or GIF. 2 MB at most. A logo replaces the icon.'}
							</p>
							{#if data.isOwner}
								<button type="submit" class="btn btn-primary mt-4" disabled={pending || !data.logoReady}>
									{pending ? 'Saving…' : 'Save icon'}
								</button>
							{:else}
								<p class="hint mt-4">Only owners can change the workspace icon.</p>
							{/if}
						</div>
					</div>
				{/snippet}
			</Form>
		</div>
	</section>

	<section class="panel" id="new-workspace">
		<header class="panel-header"><h2 class="panel-title">Create another workspace</h2></header>
		<div class="panel-body">
			<p class="mb-5 text-muted">
				Use a separate workspace for a different company or team. You will be its owner, and you
				can switch between workspaces from the top of the sidebar.
			</p>
			<Form action="?/create">
				{#snippet children({ pending, errors })}
					<label class="label" for="new-workspace-name">Name of the new workspace</label>
					<div class="flex flex-wrap gap-3">
						<input
							id="new-workspace-name"
							name="name"
							class="input min-w-0 flex-1"
							required
							minlength="2"
							maxlength="80"
							placeholder="For example: Acme Studio"
							aria-invalid={errors.name ? 'true' : undefined}
						/>
						<button type="submit" class="btn" disabled={pending}>
							{pending ? 'Creating…' : 'Create workspace'}
						</button>
					</div>
					{#if errors.name}<p class="field-error">{errors.name}</p>{/if}
				{/snippet}
			</Form>
		</div>
	</section>

	<section class="panel border-bad/40!">
		<header class="panel-header"><h2 class="panel-title">Leave this workspace</h2></header>
		<div class="panel-body flex flex-wrap items-center justify-between gap-4">
			<p class="max-w-prose text-muted">
				You will lose access to its projects. Nothing is deleted, and an owner can invite you back.
			</p>
			<button type="button" class="btn btn-danger" onclick={() => (leaving = true)}>
				Leave workspace
			</button>
		</div>
	</section>
</div>

<ConfirmDialog
	bind:open={leaving}
	title="Leave {data.workspace.name}?"
	message="You will lose access to every project in this workspace until an owner invites you again."
	action="?/leave"
	confirmLabel="Leave workspace"
	note="Nothing is deleted."
/>

<style>
	.icon-choice {
		position: relative;
		display: grid;
		justify-items: center;
		gap: 6px;
		padding: 10px 6px;
		border: 1px solid var(--line);
		border-radius: 12px;
		color: var(--fg-muted);
		font-size: 12px;
		cursor: pointer;
	}
	.icon-choice input {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
	.icon-choice.selected {
		border-color: var(--accent);
		color: var(--fg);
	}
</style>
