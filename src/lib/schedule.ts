/** Calendar dates as YYYY-MM-DD, with no time zone. Monday starts the week. */

export function dayStamp(value: string | null | undefined): string | null {
	if (!value) return null;
	const match = /^(\d{4}-\d{2}-\d{2})/.exec(value);
	return match ? match[1] : null;
}

export function todayStamp(now = new Date()): string {
	const y = now.getFullYear();
	const m = String(now.getMonth() + 1).padStart(2, '0');
	const d = String(now.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

export function addDays(iso: string, days: number): string {
	const [year, month, day] = iso.split('-').map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	date.setUTCDate(date.getUTCDate() + days);
	return date.toISOString().slice(0, 10);
}

export function mondayOf(iso: string): string {
	const [year, month, day] = iso.split('-').map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	const weekday = date.getUTCDay();
	const back = weekday === 0 ? 6 : weekday - 1;
	return addDays(iso, -back);
}

export function weekDays(monday: string): string[] {
	return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

export function weekdayLabel(iso: string): string {
	const [year, month, day] = iso.split('-').map(Number);
	return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
}

export function dayNumber(iso: string): number {
	return Number(iso.slice(8, 10));
}

export function rangeLabel(start: string, end: string): string {
	const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
	const left = `${months[Number(start.slice(5, 7)) - 1]} ${Number(start.slice(8, 10))}`;
	const right = `${months[Number(end.slice(5, 7)) - 1]} ${Number(end.slice(8, 10))}, ${end.slice(0, 4)}`;
	return start.slice(0, 4) === end.slice(0, 4) && start.slice(5, 7) === end.slice(5, 7)
		? `${left} – ${Number(end.slice(8, 10))}, ${end.slice(0, 4)}`
		: `${left} – ${right}`;
}

export interface ScheduleRow {
	id: string;
	title: string;
	phase: string;
	priority: string;
	start: string | null;
	due: string | null;
	done: number;
	total: number;
}

export interface ScheduleWeek {
	weekStart: string;
	days: string[];
	today: string;
	rows: ScheduleRow[];
	tasksDone: number;
	tasksTotal: number;
	milestonesDone: number;
	milestonesTotal: number;
	undated: number;
}

/** Where a bar sits inside a 7-day week. Null when it misses the week. */
export function barInWeek(start: string | null, due: string | null, monday: string): { left: number; width: number } | null {
	const from = start ?? due;
	const to = due ?? start;
	if (!from || !to) return null;
	const weekEnd = addDays(monday, 6);
	const begin = from < to ? from : to;
	const end = from < to ? to : from;
	if (end < monday || begin > weekEnd) return null;
	const clippedStart = begin < monday ? monday : begin;
	const clippedEnd = end > weekEnd ? weekEnd : end;
	const startIndex = daysBetween(monday, clippedStart);
	const endIndex = daysBetween(monday, clippedEnd);
	return { left: (startIndex / 7) * 100, width: ((endIndex - startIndex + 1) / 7) * 100 };
}

export function daysBetween(from: string, to: string): number {
	const a = Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - 1, Number(from.slice(8, 10)));
	const b = Date.UTC(Number(to.slice(0, 4)), Number(to.slice(5, 7)) - 1, Number(to.slice(8, 10)));
	return Math.round((b - a) / 86400000);
}
