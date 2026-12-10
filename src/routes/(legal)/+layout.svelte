<script lang="ts">
	let { children } = $props();
</script>

<div class="legal">
	<header class="bar">
		<div class="bar-inner">
			<a href="/" class="brand">
				<img src="/Sympol-logo.png" alt="" width="32" height="32" class="size-8 rounded-[9px]" />
				<span class="brand-word text-lg">sympol<span>.</span></span>
			</a>
			<nav aria-label="Policies">
				<a href="/trust">Trust</a>
				<a href="/security">Security</a>
				<a href="/privacy">Privacy</a>
				<a href="/terms">Terms</a>
				<a href="/dashboard" class="btn btn-primary btn-sm">Open app</a>
			</nav>
		</div>
	</header>
	<main>
		{@render children()}
	</main>
</div>

<style>
	.legal {
		min-height: 100dvh;
		background: var(--bg);
		color: var(--fg);
	}
	.bar {
		position: sticky;
		top: 0;
		z-index: 20;
		border-bottom: 1px solid var(--line);
		background: color-mix(in srgb, var(--bg) 88%, transparent);
		backdrop-filter: blur(16px);
	}
	.bar-inner,
	main {
		width: min(44rem, calc(100% - 2rem));
		margin-inline: auto;
	}
	.bar-inner {
		display: flex;
		align-items: center;
		gap: 1rem;
		min-height: 4.25rem;
		width: min(72rem, calc(100% - 2rem));
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.7rem;
		font-weight: 700;
		letter-spacing: -0.02em;
		text-decoration: none;
		color: inherit;
	}
	.brand img {
		width: 2rem;
		height: 2rem;
		border-radius: 9px;
	}
	nav {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-left: auto;
	}
	nav a:not(.btn) {
		color: var(--fg);
		font-weight: 700;
		text-decoration: none;
	}
	main {
		padding: 2.5rem 0 5rem;
	}
	main :global(h1) {
		font-size: clamp(1.75rem, 3vw, 2.15rem);
		letter-spacing: -0.04em;
		line-height: 1.15;
	}
	main :global(.lead),
	main :global(p),
	main :global(li) {
		margin-top: 0.85rem;
		color: var(--fg-muted);
		font-size: 1.05rem;
	}
	main :global(h2) {
		margin-top: 2.2rem;
		font-size: 1.2rem;
		letter-spacing: -0.03em;
	}
	main :global(ul) {
		margin-top: 0.8rem;
		padding-left: 1.2rem;
	}
	main :global(strong) {
		color: var(--fg);
	}
	main :global(a) {
		color: var(--fg);
	}
</style>
