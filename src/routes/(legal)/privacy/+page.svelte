<svelte:head>
	<title>Privacy · Console</title>
	<meta name="description" content="What Mint Console stores, who else handles it, and how to ask about it." />
</svelte:head>

<p class="eyebrow">7 December 2026</p>
<h1>Privacy</h1>
<p class="lead">Mint Console stores the account and the plan text you put in a workspace. It is not a place for passwords or customer secrets.</p>

<h2>What is stored</h2>
<ul>
	<li>Account: email address, name, and the password hash held by Supabase Auth.</li>
	<li>Workspace: projects, reports, specs, milestones, tasks, notes, checks, and the activity log.</li>
	<li>Agent keys: a SHA-256 hash and a short prefix. The full key is shown once and is not stored.</li>
	<li>The agent name sent in <code>X-Agent-Name</code>, on the records that agent writes.</li>
	<li>Billing: a Stripe customer id and subscription id. Card numbers stay at Stripe.</li>
</ul>

<h2>Who else receives it</h2>
<p>
	Vercel hosts the app. Supabase hosts the database and accounts. Resend receives an email address when Mint sends an invite or a notification. Stripe receives the payment. Details are on the <a href="/security">security page</a>.
</p>

<h2>How long it stays</h2>
<p>
	It stays until someone in the workspace deletes it, or until the project is deleted. A delete removes it from the live database. Supabase may still hold it in a backup for the host’s retention period. There is no separate Mint archive.
</p>

<h2>Ask about your data</h2>
<p>Email <a href="mailto:hello@mintmvp.com">hello@mintmvp.com</a>.</p>
