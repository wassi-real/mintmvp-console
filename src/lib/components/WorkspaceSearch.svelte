<script lang="ts">
	import Calendar from '@lucide/svelte/icons/calendar';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import FileText from '@lucide/svelte/icons/file-text';
	import Flag from '@lucide/svelte/icons/flag';
	import FolderKanban from '@lucide/svelte/icons/folder-kanban';
	import Search from '@lucide/svelte/icons/search';
	import Target from '@lucide/svelte/icons/target';
	import { page } from '$app/state';
	import { onMount } from 'svelte';

	interface Hit {
		kind: 'project' | 'report' | 'spec' | 'milestone' | 'roadmap' | 'task';
		title: string;
		meta: string;
		href: string;
	}

	interface Group {
		label: string;
		hits: Hit[];
	}

	let open = $state(false);
	let query = $state('');
	let groups = $state<Group[]>([]);
	let loading = $state(false);
	let failed = $state(false);
	let shortcut = $state('Ctrl K');
	let element = $state<HTMLDialogElement>();
	let input = $state<HTMLInputElement>();
	let path = '';

	const icons = {
		project: FolderKanban,
		report: FileText,
		spec: Target,
		milestone: Flag,
		roadmap: Calendar,
		task: Target
	};

	$effect(() => {
		const next = page.url.pathname;
		if (path && path !== next) open = false;
		path = next;
	});

	$effect(() => {
		if (!element) return;
		if (open && !element.open) element.showModal();
		if (!open && element.open) element.close();
	});

	$effect(() => {
		if (!open) return;
		const current = query;
		const handle = setTimeout(() => void load(current), 140);
		return () => clearTimeout(handle);
	});

	async function load(current: string) {
		loading = true;
		failed = false;
		try {
			const response = await fetch(`/dashboard/search?q=${encodeURIComponent(current)}`);
			if (!response.ok) throw new Error('search failed');
			const body = (await response.json()) as { groups?: Group[] };
			if (current === query) groups = body.groups ?? [];
		} catch {
			if (current === query) {
				groups = [];
				failed = true;
			}
		} finally {
			if (current === query) loading = false;
		}
	}

	function show() {
		open = true;
		queueMicrotask(() => input?.focus());
	}

	onMount(() => {
		if (/Mac|iPhone|iPad/.test(navigator.platform)) shortcut = '⌘K';
		const onKey = (event: KeyboardEvent) => {
			const target = event.target instanceof HTMLElement ? event.target : null;
			const typing = Boolean(target?.closest('input, textarea, select, [contenteditable="true"]'));
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
				event.preventDefault();
				show();
				return;
			}
			if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey && !open) {
				event.preventDefault();
				show();
			}
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});
</script>

<button type="button" class="search-trigger" aria-label="Search workspace" onclick={show}>
	<Search size={16} />
	<span class="search-label">Search anything...</span>
	<kbd>{shortcut}</kbd>
</button>

<dialog
	bind:this={element}
	class="workspace-search"
	aria-label="Search workspace"
	onclose={() => (open = false)}
	onclick={(event) => {
		if (event.target === element) open = false;
	}}
>
	<div class="search-input-wrap">
		<Search size={18} />
		<input
			bind:this={input}
			bind:value={query}
			class="search-input"
			placeholder="Find a task, report, spec, or milestone..."
			aria-label="Search workspace content"
			autocomplete="off"
		/>
		<kbd>esc</kbd>
	</div>
	<div class="search-results">
		{#if failed}
			<p class="search-empty"><strong>Search is unavailable.</strong>Try again in a moment.</p>
		{:else if loading && groups.length === 0}
			<p class="search-empty">Looking through your workspace.</p>
		{:else if groups.length === 0}
			<p class="search-empty">
				<strong>Nothing here just yet.</strong>
				Try a report title, project name, or different word.
			</p>
		{:else}
			{#each groups as group (group.label)}
				<p class="search-group-label">{group.label}</p>
				{#each group.hits as hit (hit.href + hit.title)}
					{@const Icon = icons[hit.kind]}
					<a class="search-result" href={hit.href} onclick={() => (open = false)}>
						<Icon size={16} />
						<span class="result-copy">
							<strong>{hit.title}</strong>
							<small>{hit.meta}</small>
						</span>
						<ChevronRight size={16} />
					</a>
				{/each}
			{/each}
		{/if}
	</div>
	<div class="search-footer">
		<kbd>Tab</kbd> to explore <kbd>Enter</kbd> to open
		<span>A little less searching.</span>
	</div>
</dialog>

<style>
	.search-trigger {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 36px;
		padding: 0 8px;
		border-radius: 8px;
		color: var(--fg-muted);
		font-size: 13px;
	}
	.search-trigger:hover {
		background: var(--surface-2);
		color: var(--fg);
	}
	.search-label {
		display: none;
	}
	kbd {
		font-family: inherit;
		font-size: 11px;
		border: 1px solid var(--line);
		background: var(--surface-3);
		border-radius: 4px;
		min-width: 21px;
		padding: 1px 5px;
		color: var(--fg-muted);
	}
	.search-trigger kbd {
		display: none;
		margin-left: 12px;
	}
	@media (min-width: 768px) {
		.search-label {
			display: inline;
		}
	}
	@media (min-width: 1100px) {
		.search-trigger kbd {
			display: inline-block;
		}
	}

	dialog {
		width: min(620px, calc(100vw - 32px));
		margin: 12vh auto auto;
		max-height: 70vh;
		padding: 0;
		overflow: hidden;
		border: 1px solid var(--line);
		border-radius: 14px;
		background: var(--surface);
		color: var(--fg);
		box-shadow: var(--shadow);
	}
	.search-input-wrap {
		display: flex;
		align-items: center;
		gap: 12px;
		padding: 18px 22px;
		border-bottom: 1px solid var(--line);
		color: var(--fg-muted);
	}
	.search-input {
		flex: 1;
		min-width: 0;
		border: 0;
		background: transparent;
		box-shadow: none;
		padding: 5px 0;
		color: var(--fg);
		font-size: 16px;
	}
	.search-input:focus {
		border: 0;
		outline: none;
		box-shadow: none;
	}
	.search-input::placeholder {
		color: var(--fg-muted);
	}
	.search-results {
		max-height: 50vh;
		overflow: auto;
		padding: 12px;
	}
	.search-group-label {
		margin: 0;
		padding: 6px 11px 10px;
		color: var(--fg-muted);
		font-size: 12px;
		letter-spacing: 0.6px;
		text-transform: uppercase;
	}
	.search-result {
		display: flex;
		align-items: center;
		gap: 11px;
		width: 100%;
		padding: 12px 10px;
		border-radius: 7px;
		color: var(--fg-muted);
		text-align: left;
		text-decoration: none;
	}
	.search-result:hover,
	.search-result:focus-visible {
		background: var(--surface-2);
		color: var(--fg);
	}
	.result-copy {
		min-width: 0;
		flex: 1;
	}
	.result-copy strong,
	.search-empty strong {
		display: block;
		overflow-wrap: anywhere;
		color: var(--fg);
		font-size: 14px;
		font-weight: 500;
	}
	.result-copy small {
		display: block;
		margin-top: 2px;
		color: var(--fg-muted);
		font-size: 12px;
	}
	.search-empty {
		margin: 0;
		padding: 28px 16px;
		color: var(--fg-muted);
		text-align: center;
		font-size: 14px;
	}
	.search-empty strong {
		margin-bottom: 4px;
	}
	.search-footer {
		display: flex;
		align-items: center;
		gap: 6px;
		padding: 12px 22px;
		border-top: 1px solid var(--line);
		color: var(--fg-muted);
		font-size: 12px;
	}
	.search-footer span {
		margin-left: auto;
	}
</style>
