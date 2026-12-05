<script lang="ts">
	import MiniMorph from './MiniMorph.svelte';
	import { orbColor, orbHex, orbStyle, type OrbColor, type OrbStyle } from '#lib/orbs.ts';

	let {
		style = 'glow',
		color = 'blue',
		size = 44,
		live = false
	}: {
		style?: string;
		color?: string;
		size?: number;
		/** Draw the Morph look with a real 3D shape. Lists stay as a light animation. */
		live?: boolean;
	} = $props();

	const look = $derived(orbStyle(style));
	const ink = $derived(orbColor(color));
	const hex = $derived(orbHex(ink));
</script>

<span
	class="project-orb"
	class:kind-pulse={look === 'pulse'}
	class:kind-drift={look === 'drift'}
	class:kind-morph={look === 'morph' && !live}
	class:kind-orbit={look === 'orbit'}
	class:is-live={live && look === 'morph'}
	style="--size: {size}px; --orb: {hex}"
	aria-hidden="true"
>
	{#if live && look === 'morph'}
		<MiniMorph color={ink} />
	{:else if look === 'orbit'}
		<span class="ringlet"><span class="satellite"></span></span>
	{/if}
</span>

<style>
	.project-orb {
		display: inline-grid;
		place-items: center;
		width: var(--size);
		height: var(--size);
		flex: none;
		border-radius: 999px;
		background: radial-gradient(
			circle at 32% 28%,
			#fff 0%,
			var(--orb) 42%,
			color-mix(in srgb, var(--orb) 42%, #000) 100%
		);
		box-shadow: inset -5px -7px 10px rgb(0 0 0 / 0.22);
	}

	.kind-pulse {
		animation: project-orb-pulse 2.6s ease-in-out infinite;
	}

	.kind-drift {
		background: radial-gradient(
			circle at var(--gx) 34%,
			#fff 0%,
			var(--orb) 40%,
			color-mix(in srgb, var(--orb) 35%, #000) 100%
		);
		animation: project-orb-drift 3.4s ease-in-out infinite alternate;
	}

	.kind-morph {
		animation: project-orb-morph 4.8s ease-in-out infinite;
	}

	.kind-orbit,
	.is-live {
		background: transparent;
		box-shadow: none;
	}

	.ringlet {
		width: 78%;
		height: 78%;
		border: max(2px, calc(var(--size) * 0.06)) solid color-mix(in srgb, var(--orb) 82%, #fff);
		border-radius: 999px;
		position: relative;
		animation: project-orb-spin 5.5s linear infinite;
	}

	.satellite {
		position: absolute;
		top: -12%;
		left: 50%;
		width: 32%;
		height: 32%;
		margin-left: -16%;
		border-radius: 999px;
		background: radial-gradient(circle at 35% 30%, #fff, var(--orb) 55%, color-mix(in srgb, var(--orb) 40%, #000));
	}

	@property --gx {
		syntax: '<percentage>';
		inherits: false;
		initial-value: 28%;
	}

	@keyframes project-orb-pulse {
		0%,
		100% {
			transform: scale(1);
		}
		50% {
			transform: scale(0.84);
		}
	}
	@keyframes project-orb-drift {
		to {
			--gx: 72%;
		}
	}
	@keyframes project-orb-morph {
		0%,
		100% {
			border-radius: 48% 52% 46% 54% / 52% 42% 58% 48%;
		}
		50% {
			border-radius: 58% 42% 60% 40% / 42% 58% 44% 56%;
			transform: rotate(18deg) scale(0.92);
		}
	}
	@keyframes project-orb-spin {
		to {
			transform: rotate(360deg);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.kind-pulse,
		.kind-drift,
		.kind-morph,
		.ringlet {
			animation: none;
		}
	}
</style>
