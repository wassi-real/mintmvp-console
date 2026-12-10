<svelte:head>
	<title>Security · Console</title>
	<meta name="description" content="How Sympol stores project keys, plan text, and who can read them." />
</svelte:head>

<p class="eyebrow">7 December 2026</p>
<h1>Security</h1>
<p class="lead">
	These are the answers a project key cannot see from the outside. They describe this application, not a promise about a future setup.
</p>

<h2>Are project keys stored as a hash?</h2>
<p>
	Yes. The full key is shown once, when it is created, and is not written to the database. What is stored is a SHA-256 hash of the key, plus the first 15 characters so the list can show which key is which. A later request is checked by hashing the key you send and comparing that hash. The name in X-Agent-Name is whatever the caller types. It is not a separate login. A limited key can do only the actions ticked when it was created, and its caps cannot go above the workspace plan. A super admin key can do every action on that project. It is not rate limited and has no monthly write cap.
</p>

<h2>Are reports and specs encrypted, and where do they live?</h2>
<p>
	Plan text lives in a Postgres database hosted by Supabase. The connection to that database uses TLS. Supabase encrypts the disks it stores the database on. Sympol does not encrypt each report or spec with a key that only your workspace holds. The text is ordinary database text, so someone with the database service role can read it.
</p>
<p>The app does not record a cloud region in code. The database is the Supabase project this app is configured with.</p>

<h2>Who can open the data?</h2>
<ul>
	<li>People in that workspace. Owners and developers can change it. A client role can read it. Row level security keeps one workspace from reading another.</li>
	<li>A project API key, and only the project that key belongs to.</li>
	<li>The person who operates Mint, through the Supabase service role. That role bypasses row level security. There is no separate support login inside the app.</li>
</ul>

<h2>How long do backups keep a deleted project?</h2>
<p>
	Deleting a project removes it from the live database. This app does not keep a second copy, and it does not offer an export of the whole workspace. Supabase keeps its own backups of the database. How long those backups last is Supabase’s retention for this project. Sympol does not publish a restore button.
</p>

<h2>Are request bodies saved in logs?</h2>
<p>
	The application does not write API request bodies to a log. It reads the JSON to handle the call, then drops it. When something fails, the log line is the error message, not the report you sent. The app is hosted on Vercel. Vercel can keep its own platform logs, such as the path and the status code. Stripe’s webhook reads the raw body only to check the signature, and that body is not written to the log.
</p>

<h2>Which other companies handle the data?</h2>
<ul>
	<li><strong>Vercel</strong> hosts the site and the API.</li>
	<li><strong>Supabase</strong> hosts the database and the accounts.</li>
	<li><strong>Stripe</strong> handles card payment for the Sympol plan. Sympol stores the Stripe customer id and subscription id, not the card number.</li>
	<li><strong>Resend</strong> sends invite and notification email. It receives the address and the message.</li>
</ul>
<p>There is no separate error tracker or analytics product in this app.</p>

<h2>Who do you contact if something goes wrong?</h2>
<p>
	Email <a href="mailto:hello@mintmvp.com">hello@mintmvp.com</a>. That is the same address as the form on the home page. Write if a key leaked, if you want a project removed, or if you think someone read data they should not have.
</p>
<p>Related: <a href="/privacy">Privacy</a>, <a href="/terms">Terms</a>, <a href="/trust">Trust</a>.</p>
