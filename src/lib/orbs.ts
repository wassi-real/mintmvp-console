/** Looks and colors a project can wear. Stored as these ids, never as free-typed CSS. */

export const ORB_STYLES = [
	{ id: 'glow', label: 'Glow', hint: 'Sits still' },
	{ id: 'pulse', label: 'Pulse', hint: 'Breathes' },
	{ id: 'orbit', label: 'Orbit', hint: 'A dot goes around' },
	{ id: 'drift', label: 'Drift', hint: 'Light moves across' },
	{ id: 'morph', label: 'Morph', hint: 'The shape changes' }
] as const;

export const ORB_COLORS = [
	{ id: 'violet', label: 'Violet', hex: '#7c4dff' },
	{ id: 'blue', label: 'Blue', hex: '#4c8dff' },
	{ id: 'teal', label: 'Teal', hex: '#2bb8a6' },
	{ id: 'green', label: 'Green', hex: '#3dbe6e' },
	{ id: 'amber', label: 'Amber', hex: '#e6b44c' },
	{ id: 'orange', label: 'Orange', hex: '#f0783c' },
	{ id: 'rose', label: 'Rose', hex: '#f0627a' },
	{ id: 'pink', label: 'Pink', hex: '#e45ca8' }
] as const;

export type OrbStyle = (typeof ORB_STYLES)[number]['id'];
export type OrbColor = (typeof ORB_COLORS)[number]['id'];

export interface ProjectOrbChoice {
	style: OrbStyle;
	color: OrbColor;
}

export const defaultOrb: ProjectOrbChoice = { style: 'glow', color: 'blue' };

/** Apply this file in the Supabase SQL editor before orb choices can be stored. */
export const ORB_MIGRATION = '20261204200000_project_orbs.sql';

const styles = new Set<string>(ORB_STYLES.map((item) => item.id));
const colors = new Set<string>(ORB_COLORS.map((item) => item.id));

export function orbStyle(value: unknown): OrbStyle {
	return typeof value === 'string' && styles.has(value) ? (value as OrbStyle) : defaultOrb.style;
}

export function orbColor(value: unknown): OrbColor {
	return typeof value === 'string' && colors.has(value) ? (value as OrbColor) : defaultOrb.color;
}

export function orbChoice(style: unknown, color: unknown): ProjectOrbChoice {
	return { style: orbStyle(style), color: orbColor(color) };
}

export function orbHex(color: OrbColor | string): string {
	return ORB_COLORS.find((item) => item.id === color)?.hex ?? ORB_COLORS[1].hex;
}
