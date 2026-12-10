<script lang="ts">
	import Bell from '@lucide/svelte/icons/bell';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Check from '@lucide/svelte/icons/check';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CreditCard from '@lucide/svelte/icons/credit-card';
	import FolderKanban from '@lucide/svelte/icons/folder-kanban';
	import LayoutGrid from '@lucide/svelte/icons/layout-grid';
	import LogOut from '@lucide/svelte/icons/log-out';
	import MenuIcon from '@lucide/svelte/icons/menu';
	import PanelLeft from '@lucide/svelte/icons/panel-left';
	import Moon from '@lucide/svelte/icons/moon';
	import Plus from '@lucide/svelte/icons/plus';
	import Settings from '@lucide/svelte/icons/settings';
	import Sun from '@lucide/svelte/icons/sun';
	import UserRound from '@lucide/svelte/icons/user-round';
	import Users from '@lucide/svelte/icons/users';
	import X from '@lucide/svelte/icons/x';
	import { fade, fly } from 'svelte/transition';
	import { page } from '$app/state';
	import Avatar from '#lib/components/Avatar.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import WorkspaceMark from '#lib/components/WorkspaceMark.svelte';
	import WorkspaceSearch from '#lib/components/WorkspaceSearch.svelte';
	import { projectStatus, role as roleOption } from '#lib/constants.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const path = $derived(page.url.pathname);
	const projectId = $derived(page.params.projectId ?? null);
	const currentProject = $derived(data.projects.find((project) => project.id === projectId) ?? null);

	let drawer = $state(false);
	let theme = $state<'dark' | 'light'>('dark');
	let sidebarOverride = $state<number | null>(null);
	let dragging = $state(false);
	let dragStartX = 0;
	let dragStartWidth = 226;
	const sidebarWidth = $derived(sidebarOverride ?? data.sidebar);

	$effect(() => {
		theme = data.theme;
	});
	$effect(() => {
		void path;
		drawer = false;
	});

	function limitSidebar(next: number): number {
		if (next < 160) return 0;
		if (next < 200) return 200;
		return Math.min(320, Math.round(next));
	}

	function onResizeDown(event: PointerEvent) {
		if (event.button !== 0) return;
		dragging = true;
		dragStartX = event.clientX;
		dragStartWidth = sidebarWidth;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
	}

	function onResizeMove(event: PointerEvent) {
		if (!dragging) return;
		const next = dragStartWidth + event.clientX - dragStartX;
		sidebarOverride =
			dragStartWidth === 0
				? next < 48
					? 0
					: Math.min(320, Math.max(200, Math.round(next)))
				: limitSidebar(next);
	}

	function onResizeUp() {
		dragging = false;
		document.cookie = `sidebar=${sidebarWidth}; path=/; max-age=31536000; samesite=lax`;
	}

	function setSidebar(next: number) {
		sidebarOverride = next;
		document.cookie = `sidebar=${next}; path=/; max-age=31536000; samesite=lax`;
	}

	function onResizeKey(event: KeyboardEvent) {
		if (event.key === 'ArrowLeft') setSidebar(sidebarWidth <= 200 ? 0 : sidebarWidth - 16);
		else if (event.key === 'ArrowRight') setSidebar(sidebarWidth === 0 ? 226 : Math.min(320, sidebarWidth + 16));
		else if (event.key === 'Home') setSidebar(0);
		else if (event.key === 'End') setSidebar(320);
		else return;
		event.preventDefault();
	}

	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark';
		document.documentElement.dataset.theme = theme;
		document.cookie = `theme=${theme}; path=/; max-age=31536000; samesite=lax`;
	}

	const links = $derived([
		{ href: '/dashboard', label: 'Overview', icon: LayoutGrid, current: path === '/dashboard' },
		{
			href: '/dashboard/notifications',
			label: 'For you',
			icon: CircleCheck,
			current: path.startsWith('/dashboard/notifications'),
			count: data.unread
		},
		{
			href: '/dashboard/projects',
			label: 'Projects',
			icon: FolderKanban,
			current: path === '/dashboard/projects'
		}
	]);

	const shownProjects = $derived(data.projects.filter((project) => project.status !== 'archived'));
	const pageLabel = $derived(
		path.startsWith('/dashboard/notifications')
			? 'For you'
			: path.startsWith('/dashboard/members')
				? 'People'
				: path.startsWith('/dashboard/billing')
					? 'Plan'
					: path.startsWith('/dashboard/settings')
						? 'Settings'
						: path.startsWith('/dashboard/account')
							? 'Account'
							: path.startsWith('/dashboard/projects')
								? 'Projects'
								: 'Overview'
	);
</script>

{#snippet sidebar()}
	<a href="/dashboard" class="mb-4 flex items-center gap-3 px-2 no-underline">
		<img src="/Sympol-logo.png" alt="" width="36" height="36" class="size-9 rounded-[10px]" />
		<span class="brand-word">sympol<span>.</span></span>
	</a>

	<Menu>
		{#snippet trigger({ open, toggle })}
			<button
				type="button"
				class="flex w-full items-center gap-3 rounded-block border border-line bg-surface-2 p-2 text-left transition-colors hover:bg-surface-3"
				aria-haspopup="true"
				aria-expanded={open}
				onclick={toggle}
			>
				<WorkspaceMark name={data.workspace.name} mark={data.workspace.logo} size={32} />
				<span class="min-w-0 flex-1">
					<span class="block truncate text-sm font-semibold">{data.workspace.name}</span>
					<span class="block truncate text-[0.75rem] text-muted">{roleOption(data.workspace.role).label}</span>
				</span>
				<ChevronsUpDown size={16} class="shrink-0 text-faint" />
			</button>
		{/snippet}

		<p class="eyebrow px-3 pt-2 pb-1.5">Your workspaces</p>
		{#each data.workspaces as workspace (workspace.id)}
			<form method="POST" action="/dashboard/switch">
				<input type="hidden" name="organization_id" value={workspace.id} />
				<button type="submit" class="menu-item" disabled={workspace.active}>
					<WorkspaceMark name={workspace.name} mark={workspace.logo} size={32} />
					<span class="min-w-0 flex-1 truncate">{workspace.name}</span>
					{#if workspace.active}<Check size={18} class="shrink-0" aria-label="Current" />{/if}
				</button>
			</form>
		{/each}
		<div class="my-2 border-t border-line"></div>
		<a href="/dashboard/settings#new-workspace" class="menu-item">
			<Plus size={18} class="text-muted" /> New workspace
		</a>
	</Menu>

	<nav class="mt-6 flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto" aria-label="Workspace">
		<p class="nav-heading" style="margin-top: 0">Workspace</p>
		<ul class="grid gap-1">
			{#each links as link (link.href)}
				<li>
					<a href={link.href} class="nav-item" aria-current={link.current ? 'page' : undefined}>
						<link.icon size={18} class="shrink-0" />
						<span class="flex-1 truncate">{link.label}</span>
						{#if link.count}
							<span class="rounded-full bg-surface-3 px-2 py-0.5 text-[0.75rem] font-semibold text-fg tabular-nums">
								{link.count > 99 ? '99+' : link.count}
								<span class="sr-only">unread</span>
							</span>
						{/if}
					</a>
				</li>
			{/each}
		</ul>

		<div class="mt-4 mb-1 flex items-center justify-between px-3">
			<p class="nav-heading" style="margin: 0; padding: 0">Pinned projects</p>
			{#if data.canEdit}
				<a href="/dashboard/projects?new=1" class="text-muted hover:text-fg" aria-label="New project">
					<Plus size={16} />
				</a>
			{/if}
		</div>
		<ul class="grid gap-0.5">
			{#each shownProjects as project (project.id)}
				{@const current = projectId === project.id}
				<li>
					<a href="/dashboard/projects/{project.id}" class="nav-item" aria-current={current ? 'page' : undefined}>
						<span
							class="size-2 shrink-0 rounded-full {projectStatus(project.status).tone === 'ok'
								? 'bg-ok'
								: projectStatus(project.status).tone === 'warn'
									? 'bg-warn'
									: projectStatus(project.status).tone === 'bad'
										? 'bg-bad'
										: 'bg-faint'}"
							aria-hidden="true"
						></span>
						<span class="flex-1 truncate">{project.name}</span>
					</a>
				</li>
			{/each}
		</ul>
	</nav>

	<div class="mt-3 border-t border-line pt-3">
		<Menu placement="above">
			{#snippet trigger({ open, toggle })}
				<button
					type="button"
					class="flex w-full items-center gap-3 rounded-block p-2 text-left transition-colors hover:bg-surface-2"
					aria-haspopup="true"
					aria-expanded={open}
					onclick={toggle}
				>
					<Avatar name={data.me.name} src={data.me.avatarUrl} size={36} />
					<span class="min-w-0 flex-1">
						<span class="block truncate text-sm font-semibold">{data.me.name}</span>
						<span class="block truncate text-[0.75rem] text-muted">Your account</span>
					</span>
					<ChevronsUpDown size={16} class="shrink-0 text-faint" />
				</button>
			{/snippet}

			<a href="/dashboard/account" class="menu-item">
				<UserRound size={18} class="text-muted" /> Your account
			</a>
			<a href="/dashboard/members" class="menu-item">
				<Users size={18} class="text-muted" /> People
			</a>
			<a href="/dashboard/billing" class="menu-item">
				<CreditCard size={18} class="text-muted" /> Plan
			</a>
			<a href="/dashboard/settings" class="menu-item">
				<Settings size={18} class="text-muted" /> Workspace settings
			</a>
			<a href="/docs" class="menu-item">
				<BookOpen size={18} class="text-muted" /> Docs
			</a>
			<button type="button" class="menu-item" onclick={toggleTheme}>
				{#if theme === 'dark'}
					<Sun size={18} class="text-muted" /> Light mode
				{:else}
					<Moon size={18} class="text-muted" /> Dark mode
				{/if}
			</button>
			<div class="my-2 border-t border-line"></div>
			<form method="POST" action="/auth/logout">
				<button type="submit" class="menu-item">
					<LogOut size={18} class="text-muted" /> Log out
				</button>
			</form>
		</Menu>
	</div>
{/snippet}

<a href="#main" class="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50">
	Skip to content
</a>

<div class="relative flex h-dvh overflow-hidden bg-bg text-fg" class:select-none={dragging}>
	<aside
		class="hidden shrink-0 flex-col overflow-hidden border-line bg-surface lg:flex {sidebarWidth === 0
			? 'border-r-0 px-0'
			: 'border-r px-3 py-4'}"
		style="width: {sidebarWidth}px"
	>
		{#if sidebarWidth > 0}
			{@render sidebar()}
		{/if}
	</aside>
	<button
		type="button"
		class="sidebar-resize hidden lg:block"
		style="left: {sidebarWidth}px"
		aria-label={sidebarWidth === 0 ? 'Show sidebar' : `Sidebar width ${sidebarWidth} pixels. Drag to resize.`}
		onpointerdown={onResizeDown}
		onpointermove={onResizeMove}
		onpointerup={onResizeUp}
		onpointercancel={onResizeUp}
		onkeydown={onResizeKey}
	></button>

	<div class="flex min-w-0 flex-1 flex-col">
		<header class="flex h-[64px] shrink-0 items-center gap-3 border-b border-line px-4 sm:px-6 lg:h-[73px] lg:px-8">
			{#if sidebarWidth === 0}
				<button
					type="button"
					class="btn btn-icon hidden lg:inline-flex"
					aria-label="Show sidebar"
					onclick={() => setSidebar(226)}
				>
					<PanelLeft size={18} />
				</button>
			{/if}
			<button
				type="button"
				class="btn btn-icon lg:hidden"
				aria-label="Open menu"
				aria-expanded={drawer}
				onclick={() => (drawer = true)}
			>
				<MenuIcon size={20} />
			</button>
			<nav class="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted" aria-label="Breadcrumb">
				<a href="/dashboard" class="shrink-0 no-underline hover:text-fg">Workspace</a>
				<span aria-hidden="true">/</span>
				{#if currentProject}
					<a href="/dashboard/projects" class="shrink-0 no-underline hover:text-fg">Projects</a>
					<span aria-hidden="true">/</span>
					<span class="truncate text-fg">{currentProject.name}</span>
				{:else}
					<span class="truncate text-fg">{pageLabel}</span>
				{/if}
			</nav>
			<WorkspaceSearch />
			<span class="hidden h-[22px] w-px bg-line sm:block" aria-hidden="true"></span>
			<button
				type="button"
				class="btn btn-icon"
				aria-label={theme === 'dark' ? 'Light mode' : 'Dark mode'}
				aria-pressed={theme === 'light'}
				onclick={toggleTheme}
			>
				{#if theme === 'dark'}
					<Sun size={18} />
				{:else}
					<Moon size={18} />
				{/if}
			</button>
			<a href="/dashboard/notifications" class="btn btn-icon relative" aria-label="For you">
				<Bell size={18} />
				{#if data.unread}
					<span class="absolute top-2 right-2 size-2 rounded-full bg-accent"></span>
				{/if}
			</a>
			<a href="/dashboard/account" class="hidden sm:block" aria-label="Your account">
				<Avatar name={data.me.name} src={data.me.avatarUrl} size={32} />
			</a>
		</header>

		<div id="main" class="flex min-h-0 flex-1 flex-col overflow-hidden">
			{#if projectId}
				{@render children()}
			{:else}
				<main class="min-h-0 flex-1 overflow-y-auto">
					{#key path}
						<div class="mx-auto w-full max-w-[1550px] px-4 py-6 sm:px-8 sm:py-8">
							{@render children()}
						</div>
					{/key}
				</main>
			{/if}
		</div>
	</div>
</div>

{#if drawer}
	<div class="fixed inset-0 z-40 lg:hidden">
		<button
			type="button"
			class="absolute inset-0 bg-black/70"
			aria-label="Close menu"
			transition:fade={{ duration: 180 }}
			onclick={() => (drawer = false)}
		></button>
		<aside
			class="absolute inset-y-0 left-0 flex w-[min(20rem,calc(100vw-3rem))] flex-col border-r border-line bg-surface p-3"
			transition:fly={{ x: -320, duration: 260 }}
		>
			<button
				type="button"
				class="btn btn-icon btn-sm absolute top-3 -right-12 rounded-full"
				aria-label="Close menu"
				onclick={() => (drawer = false)}
			>
				<X size={18} />
			</button>
			{@render sidebar()}
		</aside>
	</div>
{/if}

<style>
	.sidebar-resize {
		position: absolute;
		top: 0;
		z-index: 30;
		width: 18px;
		height: 100%;
		margin-left: -9px;
		padding: 0;
		border: 0;
		background: transparent;
		cursor: col-resize;
		touch-action: none;
	}
	.sidebar-resize::after {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		left: 8px;
		width: 2px;
		background: var(--line);
	}
	.sidebar-resize:hover::after,
	.sidebar-resize:focus-visible::after {
		background: var(--accent);
	}
</style>
