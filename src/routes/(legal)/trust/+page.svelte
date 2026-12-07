<svelte:head>
	<title>Trust · Console</title>
	<meta name="description" content="What Mint Console is safe to hold, and where the written answers are." />
</svelte:head>

<p class="eyebrow">7 December 2026</p>
<h1>Trust</h1>
<p class="lead">
	Mint is a plan of record for text: reports, specs, milestones, tasks, notes, and checks. It is a poor place for credentials, customer records, or anything a customer would mind a vendor reading.
</p>
<ul>
	<li>Project keys are stored as a SHA-256 hash. The full key is shown once.</li>
	<li>Plan text sits in Supabase as ordinary database text. Disks are encrypted by Supabase. The operator can still read the text.</li>
	<li>A key sees one project. Workspace members see their own workspace. The operator can see the database.</li>
	<li>The companies involved are Vercel, Supabase, Stripe, and Resend.</li>
	<li>If something goes wrong, email <a href="mailto:hello@mintmvp.com">hello@mintmvp.com</a>.</li>
</ul>
<p>The full answers are on <a href="/security">Security</a>, <a href="/privacy">Privacy</a>, and <a href="/terms">Terms</a>.</p>
