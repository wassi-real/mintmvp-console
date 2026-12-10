<script lang="ts">
	import Activity from '@lucide/svelte/icons/activity';
	import Bot from '@lucide/svelte/icons/bot';
	import CalendarRange from '@lucide/svelte/icons/calendar-range';
	import Flag from '@lucide/svelte/icons/flag';
	import HeartPulse from '@lucide/svelte/icons/heart-pulse';
	import LayoutGrid from '@lucide/svelte/icons/layout-grid';
	import NotebookText from '@lucide/svelte/icons/notebook-text';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Settings from '@lucide/svelte/icons/settings';
	import Workflow from '@lucide/svelte/icons/workflow';
	import { page } from '$app/state';
	import Badge from '#lib/components/Badge.svelte';
	import ProjectOrb from '#lib/components/ProjectOrb.svelte';
	import { projectStatus } from '#lib/constants.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const base = $derived(`/dashboard/projects/${data.project.id}`);
	const path = $derived(page.url.pathname);
	const hash = $derived(page.url.hash);

	const tabs = $derived([
		{ href: base, label: 'Overview', icon: LayoutGrid, exact: true },
		{ href: `${base}/reports`, label: 'Reports', icon: NotebookText },
		{ href: `${base}/specs`, label: 'Specs', icon: ScrollText },
		{ href: `${base}/milestones`, label: 'Milestones', icon: Flag },
		{ href: `${base}/work`, label: 'Tasks', icon: Workflow, count: data.counts.moving },
		{ href: `${base}#roadmap`, label: 'Roadmaps', icon: CalendarRange, hash: '#roadmap' }
	]);

	const more = $derived(
		[
			{ href: `${base}/activity`, label: 'History', icon: Activity },
			{ href: `${base}/monitoring`, label: 'Monitoring', icon: HeartPulse },
			...(data.canEdit
				? [
						{ href: `${base}/api-keys`, label: 'Connect agent', icon: Bot },
						{ href: `${base}/settings`, label: 'Settings', icon: Settings }
					]
				: [])
		]
	);

	function current(link: { href: string; exact?: boolean; hash?: string }): boolean {
		if (link.hash) return path === base && hash === link.hash;
		const target = link.href.split('#')[0];
		if (link.exact) return path === target && hash !== '#roadmap';
		return path === target || path.startsWith(`${target}/`);
	}
</script>

<main class="min-h-0 flex-1 overflow-y-auto">
	<div class="mx-auto w-full max-w-[1550px] px-4 py-6 sm:px-8 sm:py-8">
		<section class="mb-2 flex items-center justify-between gap-4 rounded-block-xl border border-line bg-surface px-5 py-4 sm:px-6">
			<div class="min-w-0">
				<div class="mb-2"><Badge option={projectStatus(data.project.status)} /></div>
				<h1 class="truncate text-[1.75rem] font-medium tracking-tight">{data.project.name}</h1>
				{#if data.project.description}
					<p class="mt-1 line-clamp-2 max-w-2xl text-sm text-muted">{data.project.description}</p>
				{/if}
			</div>
			<ProjectOrb style={data.orb.style} color={data.orb.color} size={64} />
		</section>

		<div class="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-line">
			<nav class="flex gap-4 overflow-x-auto" aria-label="Project sections">
				{#each tabs as tab (tab.label)}
					<a href={tab.href} class="section-tab" aria-current={current(tab) ? 'page' : undefined}>
						<tab.icon size={16} />
						{tab.label}
						{#if tab.count}
							<span class="text-xs text-muted tabular-nums">{tab.count}</span>
						{/if}
					</a>
				{/each}
			</nav>
			<nav class="flex gap-4 pb-2 text-sm text-muted" aria-label="More project pages">
				{#each more as link (link.href)}
					<a
						href={link.href}
						class="no-underline hover:text-fg"
						aria-current={path === link.href || path.startsWith(`${link.href}/`) ? 'page' : undefined}
					>
						{link.label}
					</a>
				{/each}
			</nav>
		</div>

		{#key path + hash}
			{@render children()}
		{/key}
	</div>
</main>
