<script lang="ts">
	import './layout.css';
	import Toaster from '#lib/components/Toaster.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<title>Sympol</title>
	<meta
		name="description"
		content="Sympol: one workspace for the plan, the decisions, and the work."
	/>
</svelte:head>

{@render children()}
<Toaster />
