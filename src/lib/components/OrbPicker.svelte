<script lang="ts">
	import ProjectOrb from './ProjectOrb.svelte';
	import { ORB_COLORS, ORB_STYLES, orbColor, orbStyle } from '#lib/orbs.ts';

	let {
		style = $bindable('glow'),
		color = $bindable('blue'),
		disabled = false
	}: {
		style?: string;
		color?: string;
		disabled?: boolean;
	} = $props();

	const look = $derived(orbStyle(style));
	const ink = $derived(orbColor(color));
</script>

<fieldset class="orb-picker" {disabled}>
	<legend class="label">Project mark</legend>
	<p class="mb-4 text-sm text-muted">A small shape for this project. Four of them move. Glow stays still.</p>

	<div class="preview" aria-hidden="true">
		<ProjectOrb style={look} color={ink} size={92} live />
	</div>

	<p class="choice-label" id="orb-looks">Look</p>
	<div class="looks" role="radiogroup" aria-labelledby="orb-looks">
		{#each ORB_STYLES as item (item.id)}
			<label class="look" class:chosen={look === item.id}>
				<input type="radio" name="orb_style" value={item.id} bind:group={style} />
				<ProjectOrb style={item.id} color={ink} size={36} />
				<span>
					<span class="block font-semibold">{item.label}</span>
					<span class="block text-sm text-muted">{item.hint}</span>
				</span>
			</label>
		{/each}
	</div>

	<p class="choice-label" id="orb-colors">Color</p>
	<div class="colors" role="radiogroup" aria-labelledby="orb-colors">
		{#each ORB_COLORS as item (item.id)}
			<label class="swatch" class:chosen={ink === item.id} style="--swatch: {item.hex}">
				<input type="radio" name="orb_color" value={item.id} bind:group={color} />
				<span class="sr-only">{item.label}</span>
			</label>
		{/each}
	</div>
</fieldset>

<style>
	.orb-picker {
		margin: 0;
		padding: 0;
		border: 0;
		min-inline-size: 0;
	}
	.orb-picker:disabled {
		opacity: 0.7;
	}
	.preview {
		display: grid;
		place-items: center;
		height: 7.5rem;
		margin-bottom: 1rem;
	}
	.choice-label {
		margin: 0.85rem 0 0.45rem;
		font-size: 0.95rem;
		font-weight: 650;
	}
	.looks {
		display: grid;
		gap: 0.5rem;
	}
	.look {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 3.25rem;
		padding: 0.45rem 0.7rem;
		border: 1px solid var(--line);
		border-radius: var(--r-md);
		background: var(--surface);
		cursor: pointer;
	}
	.look input,
	.swatch input {
		position: absolute;
		opacity: 0;
		inset: 0;
		margin: 0;
		cursor: pointer;
	}
	.look.chosen,
	.swatch.chosen {
		border-color: var(--fg);
	}
	.look:has(input:focus-visible),
	.swatch:has(input:focus-visible) {
		outline: 2px solid var(--fg);
		outline-offset: 2px;
	}
	.colors {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.swatch {
		position: relative;
		width: 2.25rem;
		height: 2.25rem;
		border: 1px solid var(--line);
		border-radius: 999px;
		background: radial-gradient(circle at 32% 30%, #fff 0%, var(--swatch) 46%, color-mix(in srgb, var(--swatch) 50%, #000));
		cursor: pointer;
	}
</style>
