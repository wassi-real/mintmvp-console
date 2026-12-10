<script lang="ts">
	import { milestonePhase, milestonePriority } from '#lib/constants.ts';
	import { addDays, barInWeek, dayNumber, rangeLabel, weekdayLabel, type ScheduleWeek } from '#lib/schedule.ts';

	let { schedule, base }: { schedule: ScheduleWeek; base: string } = $props();

	const end = $derived(schedule.days[6]);
	const taskPercent = $derived(schedule.tasksTotal === 0 ? 0 : Math.round((schedule.tasksDone / schedule.tasksTotal) * 100));
	const prev = $derived(addDays(schedule.weekStart, -7));
	const next = $derived(addDays(schedule.weekStart, 7));
</script>

<section id="roadmap" class="roadmap" aria-labelledby="roadmap-title">
	<div class="head">
		<div>
			<p class="eyebrow">The plan at a glance</p>
			<div class="mt-1 flex flex-wrap items-center gap-3">
				<h2 id="roadmap-title" class="text-2xl font-semibold tracking-tight">Roadmap</h2>
				<a class="btn" href="{base}/milestones">Open milestones</a>
			</div>
			<p class="mt-3 text-muted">
				Drawn from milestone dates. Change a date on the milestone and this week updates.
				{#if schedule.rows.length === 0}
					Nothing is scheduled this week.
				{:else if schedule.tasksTotal === 0 || schedule.tasksDone < schedule.tasksTotal}
					Some work is still open.
				{:else}
					Scheduled work is done.
				{/if}
			</p>
		</div>
		<div class="summary">
			<div class="meter" style="--p: {taskPercent}" aria-hidden="true">
				<strong>{taskPercent}%</strong>
				<span>done</span>
			</div>
			<div>
				<p class="font-semibold">{schedule.tasksDone} of {schedule.tasksTotal} tasks</p>
				<p class="text-sm text-muted">Accepted or released.</p>
				<p class="mt-2 text-sm text-muted">{schedule.milestonesDone} / {schedule.milestonesTotal} milestones finished</p>
			</div>
		</div>
	</div>

	<div class="weekbar">
		<p>
			<span class="font-semibold">{rangeLabel(schedule.weekStart, end)}</span>
			<span class="text-muted"> · Milestone calendar</span>
		</p>
		<nav class="flex gap-2" aria-label="Change week">
			<a class="btn" href="?week={prev}">Prev</a>
			<a class="btn" href="?week={schedule.today}" aria-current={schedule.days.includes(schedule.today) ? 'page' : undefined}>Today</a>
			<a class="btn" href="?week={next}">Next</a>
		</nav>
	</div>

	<div class="sheet" role="table" aria-label="Milestones this week">
		<div class="row head-row" role="row">
			<div role="columnheader">Milestones</div>
			<div class="days" role="columnheader">
				{#each schedule.days as day (day)}
					<div class:is-today={day === schedule.today}>
						<span>{weekdayLabel(day)}</span>
						<span class="num">{dayNumber(day)}</span>
					</div>
				{/each}
			</div>
		</div>
		{#if schedule.rows.length === 0}
			<p class="empty">No milestone falls in this week. Add a start and a due date on a milestone.</p>
		{:else}
			{#each schedule.rows as row (row.id)}
				{@const bar = barInWeek(row.start, row.due, schedule.weekStart)}
				{@const fill = row.total === 0 ? 0 : Math.round((row.done / row.total) * 100)}
				<div class="row" role="row">
					<div role="rowheader">
						<a href="{base}/milestones">{row.title}</a>
						<span class="meta">
							{row.total ? `${row.done}/${row.total} tasks done` : milestonePhase(row.phase).label}
							· {milestonePriority(row.priority).label}
						</span>
					</div>
					<div class="track" role="cell">
						{#each schedule.days as day (day)}
							<span class="cell" class:is-today={day === schedule.today}></span>
						{/each}
						{#if bar}
							<span class="bar" style="left: {bar.left}%; width: {bar.width}%">
								<span class="fill" style="width: {fill}%"></span>
								{#if fill > 18 && fill < 100}<span class="pct">{fill}%</span>{/if}
							</span>
						{/if}
						{#if row.due && schedule.days.includes(row.due)}
							<span class="diamond" style="left: {((schedule.days.indexOf(row.due) + 0.5) / 7) * 100}%"></span>
						{/if}
					</div>
				</div>
			{/each}
		{/if}
	</div>

	<div class="legend">
		<span><i class="swatch planned"></i> Planned</span>
		<span><i class="swatch complete"></i> Complete</span>
		<span><i class="swatch target"></i> Due</span>
		<span><i class="swatch today"></i> Today</span>
		<span class="text-muted">The fill is tasks on that milestone that are accepted or released.</span>
		{#if schedule.undated}
			<span class="text-muted">{schedule.undated} milestone{schedule.undated === 1 ? '' : 's'} have no due date.</span>
		{/if}
	</div>
</section>

<style>
	.roadmap {
		margin-bottom: 2.5rem;
		padding: 1.25rem;
		border: 1px solid var(--line);
		border-radius: var(--r-xl);
		background: var(--surface);
	}
	.head,
	.weekbar,
	.summary {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.weekbar {
		margin-top: 1.25rem;
	}
	.meter {
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 4.5rem;
		border-radius: 999px;
		background: conic-gradient(var(--ok) calc(var(--p) * 1%), var(--surface-3) 0);
	}
	.meter strong,
	.meter span {
		z-index: 1;
		grid-area: 1 / 1;
	}
	.meter strong {
		margin-top: -0.7rem;
		font-size: 0.95rem;
	}
	.meter span {
		margin-top: 0.85rem;
		font-size: 0.65rem;
		color: var(--fg-muted);
	}
	.meter::after {
		content: '';
		grid-area: 1 / 1;
		width: 3.35rem;
		height: 3.35rem;
		border-radius: 999px;
		background: var(--surface);
	}
	.sheet {
		margin-top: 1rem;
		overflow-x: auto;
	}
	.row {
		display: grid;
		grid-template-columns: minmax(11rem, 16rem) minmax(36rem, 1fr);
		min-width: 48rem;
		border-top: 1px solid var(--line);
	}
	.head-row {
		border-top: 0;
		color: var(--fg-muted);
		font-size: 0.82rem;
		font-weight: 650;
	}
	.days {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
	}
	.days > div {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
		padding: 0.55rem 0.2rem 0.7rem;
	}
	.head-row > div:first-child,
	.row > div:first-child {
		align-items: flex-start;
		justify-content: center;
		padding-left: 0.2rem;
	}
	.num {
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 999px;
	}
	.is-today .num,
	.head-row .is-today .num {
		background: var(--warn);
		color: #1a1204;
	}
	.row > div:first-child {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.15rem;
		padding: 0.7rem 0.75rem 0.7rem 0.2rem;
	}
	.row a {
		font-weight: 650;
		text-decoration: none;
	}
	.meta {
		color: var(--fg-muted);
		font-size: 0.82rem;
	}
	.track {
		position: relative;
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		min-height: 3.25rem;
	}
	.cell.is-today {
		background: color-mix(in srgb, var(--warn) 16%, transparent);
	}
	.bar {
		position: absolute;
		top: 0.7rem;
		height: 1.7rem;
		border-radius: 999px;
		background: color-mix(in srgb, var(--ok) 28%, var(--surface-3));
		overflow: hidden;
	}
	.fill {
		display: block;
		height: 100%;
		background: var(--ok);
	}
	.pct {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: #06210f;
		font-size: 0.75rem;
		font-weight: 700;
	}
	.diamond {
		position: absolute;
		top: 1.15rem;
		z-index: 1;
		width: 0.7rem;
		height: 0.7rem;
		margin-left: -0.35rem;
		border-radius: 1px;
		background: var(--fg);
		transform: rotate(45deg);
	}
	.empty {
		padding: 1rem 0.2rem;
		color: var(--fg-muted);
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.85rem 1.1rem;
		margin-top: 0.9rem;
		color: var(--fg-muted);
		font-size: 0.85rem;
	}
	.legend span {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.swatch {
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 999px;
	}
	.swatch.planned {
		background: color-mix(in srgb, var(--ok) 28%, var(--surface-3));
	}
	.swatch.complete {
		background: var(--ok);
	}
	.swatch.target {
		border-radius: 2px;
		background: var(--fg);
		transform: rotate(45deg);
	}
	.swatch.today {
		background: var(--warn);
	}
</style>
