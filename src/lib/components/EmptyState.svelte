<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		message?: string;
		/** Buttons or links that let the person fix the empty state. */
		children?: Snippet;
	}

	let { title, message, children }: Props = $props();
</script>

<div class="rounded-block border border-line bg-surface px-6 py-10 text-center">
	<p class="text-base font-semibold">{title}</p>
	{#if message}
		<p class="mx-auto mt-1 max-w-prose text-sm text-muted">{message}</p>
	{/if}
	{#if children}
		<div class="mt-5 flex flex-wrap justify-center gap-2">
			{@render children()}
		</div>
	{/if}
</div>
