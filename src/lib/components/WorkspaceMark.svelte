<script lang="ts">
	import { initials } from '#lib/format.ts';
	import { isWorkspaceIcon } from '#lib/workspace-marks.ts';

	interface Props {
		name: string;
		mark?: string | null;
		size?: number;
	}

	let { name, mark = null, size = 32 }: Props = $props();
	let failed = $state(false);

	const icon = $derived(mark?.startsWith('icon:') ? mark.slice(5) : '');
	const drawn = $derived(isWorkspaceIcon(icon));
	const picture = $derived(
		mark && (mark.startsWith('https://') || mark.startsWith('blob:')) && !failed ? mark : null
	);

	$effect(() => {
		void mark;
		failed = false;
	});
</script>

{#if picture}
	<img
		src={picture}
		alt=""
		width={size}
		height={size}
		class="shrink-0 rounded-[10px] object-cover"
		style="width: {size}px; height: {size}px"
		onerror={() => (failed = true)}
	/>
{:else}
	<span
		class="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-surface-3 font-bold text-fg select-none"
		style="width: {size}px; height: {size}px; font-size: {Math.max(11, Math.round(size * 0.36))}px"
		aria-hidden="true"
	>
		{#if drawn}
			<svg viewBox="0 0 24 24" width={Math.round(size * 0.62)} height={Math.round(size * 0.62)} fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
				{#if icon === 'loop'}
					<circle cx="12" cy="12" r="6.25" />
					<path d="M15.5 8.5 18 6" />
				{:else if icon === 'knot'}
					<path d="M8 16c5-9 8 1 4 7" />
					<path d="M16 8C11 17 8 7 12 1" />
				{:else if icon === 'orbit'}
					<circle cx="12" cy="12" r="2.4" />
					<ellipse cx="12" cy="12" rx="8" ry="3.4" transform="rotate(-28 12 12)" />
				{:else if icon === 'leaf'}
					<path d="M6 17c7-1 11-6 12-13-7 2-12 6-12 13z" />
					<path d="M8.5 14.5c2-2 4-3.2 6.5-4" />
				{:else if icon === 'spark'}
					<path d="M12 3.5 13.4 9 19 10.5 13.4 12 12 17.5 10.6 12 5 10.5 10.6 9 12 3.5z" />
				{:else}
					<path d="M8.2 5.2h7.6L19.5 12l-3.7 6.8H8.2L4.5 12l3.7-6.8z" />
				{/if}
			</svg>
		{:else}
			{initials(name)}
		{/if}
	</span>
{/if}
