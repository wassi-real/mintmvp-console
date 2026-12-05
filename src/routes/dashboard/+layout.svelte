<script lang="ts">
	import Bell from '@lucide/svelte/icons/bell';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Check from '@lucide/svelte/icons/check';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import CreditCard from '@lucide/svelte/icons/credit-card';
	import FolderKanban from '@lucide/svelte/icons/folder-kanban';
	import House from '@lucide/svelte/icons/house';
	import LogOut from '@lucide/svelte/icons/log-out';
	import MenuIcon from '@lucide/svelte/icons/menu';
	import PanelLeftClose from '@lucide/svelte/icons/panel-left-close';
	import PanelLeftOpen from '@lucide/svelte/icons/panel-left-open';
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
	import ProjectOrb from '#lib/components/ProjectOrb.svelte';
	import Menu from '#lib/components/Menu.svelte';
	import { projectStatus, role as roleOption } from '#lib/constants.ts';
	import { initials } from '#lib/format.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const path = $derived(page.url.pathname);
	const projectId = $derived(page.params.projectId ?? null);
	/** Inside a project the workspace sidebar shrinks to icons and the project sidebar takes over. */
	const rail = $derived(Boolean(projectId));

	let drawer = $state(false);
	/** Full sidebar is on until the person collapses it. Remembered on this browser. */
	let collapsed = $state(false);

	$effect(() => {
		collapsed = localStorage.getItem('mint-sidebar') === 'closed';
	});

	const tips = new Set<HTMLElement>();

	function clearTips() {
		for (const bubble of tips) bubble.remove();
		tips.clear();
	}

	function toggleSidebar() {
		clearTips();
		collapsed = !collapsed;
		localStorage.setItem('mint-sidebar', collapsed ? 'closed' : 'open');
	}

	function tip(node: HTMLElement, label: string) {
		let bubble: HTMLDivElement | null = null;
		const hide = () => {
			if (!bubble) return;
			tips.delete(bubble);
			bubble.remove();
			bubble = null;
		};
		const show = () => {
			hide();
			if (!label) return;
			bubble = document.createElement('div');
			bubble.className = 'os-tooltip';
			bubble.textContent = label;
			const box = node.getBoundingClientRect();
			bubble.style.top = `${box.top + box.height / 2}px`;
			bubble.style.left = `${box.right + 12}px`;
			tips.add(bubble);
			document.body.appendChild(bubble);
		};
		node.addEventListener('mouseenter', show);
		node.addEventListener('mouseleave', hide);
		node.addEventListener('pointerdown', hide);
		node.addEventListener('blur', hide);
		return {
			update(next: string) {
				label = next;
				if (!next) hide();
				else if (bubble) bubble.textContent = next;
			},
			destroy() {
				hide();
				node.removeEventListener('mouseenter', show);
				node.removeEventListener('mouseleave', hide);
				node.removeEventListener('pointerdown', hide);
				node.removeEventListener('blur', hide);
			}
		};
	}
	let theme = $state<'dark' | 'light'>('dark');
	$effect(() => {
		theme = data.theme;
	});
	$effect(() => {
		void path;
		drawer = false;
		clearTips();
	});

	function toggleTheme() {
		theme = theme === 'dark' ? 'light' : 'dark';
		document.documentElement.dataset.theme = theme;
		document.cookie = `theme=${theme}; path=/; max-age=31536000; samesite=lax`;
	}

	const links = $derived([
		{ href: '/dashboard', label: 'Today', icon: House, current: path === '/dashboard' },
		{
			href: '/dashboard/projects',
			label: 'Projects',
			icon: FolderKanban,
			current: path === '/dashboard/projects'
		},
		{
			href: '/dashboard/notifications',
			label: 'Notifications',
			icon: Bell,
			current: path.startsWith('/dashboard/notifications'),
			count: data.unread
		},
		{
			href: '/dashboard/members',
			label: 'People',
			icon: Users,
			current: path.startsWith('/dashboard/members')
		},
		{
			href: '/dashboard/billing',
			label: 'Plan',
			icon: CreditCard,
			current: path.startsWith('/dashboard/billing')
		},
		{
			href: '/docs',
			label: 'Docs',
			icon: BookOpen,
			current: path.startsWith('/docs')
		},
		{
			href: '/dashboard/settings',
			label: 'Workspace settings',
			icon: Settings,
			current: path.startsWith('/dashboard/settings')
		}
	]);

	const shownProjects = $derived(data.projects.filter((project) => project.status !== 'archived'));
	const dots: Record<string, string> = {
		ok: 'bg-ok',
		warn: 'bg-warn',
		bad: 'bg-bad',
		info: 'bg-info',
		neutral: 'bg-faint'
	};
</script>

{#snippet sidebar(compact: boolean, toggleable = true)}
	{#if toggleable}
		<div class="mb-2 flex {compact ? 'justify-center' : ''}">
			<button
				type="button"
				class="btn btn-ghost {compact ? 'btn-icon' : ''}"
				aria-label={compact ? 'Show sidebar' : 'Hide sidebar'}
				use:tip={compact ? 'Show sidebar' : ''}
				onclick={toggleSidebar}
			>
				{#if compact}
					<PanelLeftOpen size={20} />
				{:else}
					<PanelLeftClose size={20} /> Hide sidebar
				{/if}
			</button>
		</div>
	{/if}
	<!-- Workspace switcher -->
	<Menu>
		{#snippet trigger({ open, toggle })}
			<button
				type="button"
				class="flex w-full items-center gap-3 rounded-block p-2 text-left transition-colors hover:bg-surface-2 {compact
					? 'justify-center'
					: ''}"
				aria-haspopup="true"
				aria-expanded={open}
				use:tip={compact ? data.workspace.name : ''}
				onclick={toggle}
			>
				<span
					class="flex shrink-0 items-center justify-center rounded-block bg-accent font-bold text-accent-fg {compact
						? 'size-8 text-xs'
						: 'size-11 text-[0.95rem]'}"
					aria-hidden="true"
				>
					{initials(data.workspace.name)}
				</span>
				{#if !compact}
					<span class="min-w-0 flex-1">
						<span class="block truncate font-bold tracking-tight">{data.workspace.name}</span>
						<span class="block truncate text-[0.82rem] text-muted">
							{roleOption(data.workspace.role).label}
						</span>
					</span>
					<ChevronsUpDown size={18} class="shrink-0 text-faint" />
				{:else}
					<span class="sr-only">{data.workspace.name}: switch workspace</span>
				{/if}
			</button>
		{/snippet}

		<p class="eyebrow px-3 pt-2 pb-1.5">Your workspaces</p>
		{#each data.workspaces as workspace (workspace.id)}
			<form method="POST" action="/dashboard/switch">
				<input type="hidden" name="organization_id" value={workspace.id} />
				<button type="submit" class="menu-item" disabled={workspace.active}>
					<span
						class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-[0.78rem] font-bold"
						aria-hidden="true"
					>
						{initials(workspace.name)}
					</span>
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

	<nav class="mt-5 flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto" aria-label="Workspace">
		<ul class="grid gap-1">
			{#each links as link (link.href)}
				<li>
					<a
						href={link.href}
						class="nav-item {compact ? 'justify-center px-0!' : ''}"
						aria-current={link.current ? 'page' : undefined}
						use:tip={compact ? link.label : ''}
					>
						<span class="relative shrink-0">
							<link.icon size={21} />
							{#if compact && link.count}
								<span class="absolute -top-1 -right-1 size-2.5 rounded-full bg-bad"></span>
							{/if}
						</span>
						{#if compact}
							<span class="sr-only">{link.label}</span>
						{:else}
							<span class="flex-1 truncate">{link.label}</span>
							{#if link.count}
								<span
									class="rounded-full bg-accent px-2 py-0.5 text-[0.75rem] font-bold text-accent-fg tabular-nums"
								>
									{link.count > 99 ? '99+' : link.count}
									<span class="sr-only">unread</span>
								</span>
							{/if}
						{/if}
					</a>
				</li>
			{/each}
		</ul>

		{#if compact}
			<div class="mx-auto my-4 h-px w-8 bg-line"></div>
		{:else}
			<p class="nav-heading">Projects</p>
		{/if}

		<ul class="grid gap-1">
			{#each shownProjects as project (project.id)}
				{@const current = projectId === project.id}
				<li>
					<a
						href="/dashboard/projects/{project.id}"
						class="nav-item {compact ? 'justify-center px-0!' : ''}"
						aria-current={current ? 'page' : undefined}
						use:tip={compact ? project.name : ''}
					>
						{#if compact}
							<ProjectOrb style={project.orb.style} color={project.orb.color} size={28} />
							<span class="sr-only">{project.name}</span>
						{:else}
							<ProjectOrb style={project.orb.style} color={project.orb.color} size={22} />
							<span class="flex-1 truncate">{project.name}</span>
							<span
								class="size-2 shrink-0 rounded-full {dots[projectStatus(project.status).tone ?? 'neutral']}"
								aria-hidden="true"
							></span>
						{/if}
					</a>
				</li>
			{/each}
			{#if data.canEdit}
				<li>
					<a
						href="/dashboard/projects?new=1"
						class="nav-item {compact ? 'justify-center px-0!' : ''}"
						use:tip={compact ? 'New project' : ''}
					>
						<Plus size={21} class="shrink-0" />
						{#if compact}<span class="sr-only">New project</span>{:else}New project{/if}
					</a>
				</li>
			{/if}
		</ul>
	</nav>

	<!-- Account -->
	<div class="mt-3 flex items-center gap-1 border-t border-line pt-3 {compact ? 'flex-col' : ''}">
		<div class="min-w-0 {compact ? 'w-full' : 'flex-1'}">
		<Menu placement="above">
			{#snippet trigger({ open, toggle })}
				<button
					type="button"
					class="flex w-full items-center gap-3 rounded-block p-2 text-left transition-colors hover:bg-surface-2 {compact
						? 'justify-center'
						: ''}"
					aria-haspopup="true"
					aria-expanded={open}
					use:tip={compact ? 'Your account' : ''}
					onclick={toggle}
				>
					<Avatar name={data.me.name} src={data.me.avatarUrl} size={compact ? 32 : 44} />
					{#if !compact}
						<span class="min-w-0 flex-1">
							<span class="block truncate font-semibold">{data.me.name}</span>
							<span class="block truncate text-[0.82rem] text-muted">
								{data.me.username ? `@${data.me.username}` : data.me.email}
							</span>
						</span>
						<ChevronsUpDown size={18} class="shrink-0 text-faint" />
					{:else}
						<span class="sr-only">Your account</span>
					{/if}
				</button>
			{/snippet}

			<a href="/dashboard/account" class="menu-item">
				<UserRound size={18} class="text-muted" /> Your account
			</a>
			<button type="button" class="menu-item" onclick={toggleTheme}>
				{#if theme === 'dark'}
					<Sun size={18} class="text-muted" /> White mode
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
		<button
			type="button"
			class="btn btn-ghost btn-icon shrink-0"
			aria-label={theme === 'dark' ? 'White mode' : 'Dark mode'}
			aria-pressed={theme === 'light'}
			use:tip={compact ? (theme === 'dark' ? 'White mode' : 'Dark mode') : ''}
			onclick={toggleTheme}
		>
			{#if theme === 'dark'}
				<Sun size={18} />
			{:else}
				<Moon size={18} />
			{/if}
		</button>
	</div>
{/snippet}

<a
	href="#main"
	class="btn btn-primary sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
>
	Skip to content
</a>

<div class="flex h-dvh overflow-hidden bg-bg lg:gap-3 lg:p-3">
	<aside
		class="float-panel hidden shrink-0 flex-col py-3 transition-[width] duration-300 ease-(--ease) lg:flex {collapsed
			? 'w-[4.75rem] px-2'
			: 'w-[18.5rem] px-3'}"
	>
		{@render sidebar(collapsed)}
	</aside>

	<div class="flex min-w-0 flex-1 flex-col">
		<!-- Top bar (phones and tablets) -->
		<header class="flex items-center gap-3 border-b border-line px-4 py-3 lg:hidden">
			<button
				type="button"
				class="btn btn-icon"
				aria-label="Open menu"
				aria-expanded={drawer}
				onclick={() => (drawer = true)}
			>
				<MenuIcon size={22} />
			</button>
			<a href="/dashboard" class="flex min-w-0 flex-1 items-center gap-2.5 no-underline">
				<img src="/logo-64.png" alt="" width="36" height="36" class="size-9 rounded-[10px]" />
				<span class="truncate text-lg font-bold tracking-tight">{data.workspace.name}</span>
			</a>
			<a href="/dashboard/notifications" class="btn btn-icon relative" aria-label="Notifications">
				<Bell size={21} />
				{#if data.unread}
					<span class="absolute top-2.5 right-2.5 size-2.5 rounded-full bg-bad"></span>
				{/if}
			</a>
		</header>

		<!-- The "window": everything the person is working on -->
		<div id="main" class="flex min-h-0 flex-1 gap-3 overflow-hidden">
			{#if rail}
				{@render children()}
			{:else}
				<main class="float-panel min-w-0 flex-1 overflow-y-auto">
					{#key path}
						<div class="mx-auto w-full max-w-6xl px-5 py-6 sm:px-8 lg:px-8 lg:py-7">
							{@render children()}
						</div>
					{/key}
				</main>
			{/if}
		</div>
	</div>
</div>

<!-- Menu drawer (phones and tablets) -->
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
			class="absolute inset-y-0 left-0 flex w-[min(20rem,calc(100vw-3rem))] flex-col rounded-r-block-xl border-r border-line bg-surface p-3"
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
			{@render sidebar(false, false)}
		</aside>
	</div>
{/if}
