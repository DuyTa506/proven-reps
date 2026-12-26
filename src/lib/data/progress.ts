import { MOTIONS } from '#lib/body/motions.ts';
import { BY_ID } from './exercises.ts';
import { loads, type Group, type Load } from './muscles.ts';
import type { Days } from './nutrition.ts';
import { dayKey, eatenSum } from './nutrition.ts';
import type { Session, SetLog } from './plan.ts';
import { weekStart } from './program.ts';

const H = 36e5, WEEK = 7 * 864e5;

/** Mức tạ nâng được một lần, ước theo Epley. Quá 12 lần thì sai nhiều nên không tính. */
export function oneRep(s: SetLog): number {
	const n = s.reps + (s.rir ?? 0);
	return s.kg > 0 && n <= 12 ? (n <= 1 ? s.kg : s.kg * (1 + n / 30)) : 0;
}
export type Best = { kg: number; reps: number; one: number; at: number };
/** Tốt nhất từng bài. `reps` chỉ tính những hiệp không tạ. `at`: lần gần nhất lập kỷ lục */
export function records(history: Session[]): Map<string, Best> {
	const out = new Map<string, Best>();
	for (const s of [...history].sort((a, b) => a.at - b.at)) for (const it of s.items) for (const x of it.sets) {
		const b = out.get(it.id) ?? { kg: 0, reps: 0, one: 0, at: s.at }, one = oneRep(x), reps = x.kg ? 0 : x.reps;
		if (x.kg > b.kg || reps > b.reps || one > b.one + 0.05) b.at = s.at;
		out.set(it.id, { kg: Math.max(b.kg, x.kg), reps: Math.max(b.reps, reps), one: Math.max(b.one, one), at: b.at });
	}
	return out;
}
export type Win = { id: string; text: string };
const kg = (x: number) => `${(Math.round(x * 2) / 2).toLocaleString('vi-VN')} kg`;
/** Kỷ lục mới của một buổi so với trước đó. Lần đầu tập một bài thì chưa tính. */
export function wins(session: Pick<Session, 'items'>, before: Session[]): Win[] {
	const old = records(before), out: Win[] = [];
	for (const [id, b] of records([{ at: 0, items: session.items }])) {
		const o = old.get(id);
		if (!o) continue;
		if (b.kg > o.kg && o.kg) out.push({ id, text: `nâng ${kg(b.kg)}, trước đây ${kg(o.kg)}` });
		else if (o.one && b.one >= o.one + 0.5) out.push({ id, text: `sức nâng 1 lần ước tính ${kg(b.one)}, trước đây ${kg(o.one)}` });
		else if (!b.kg && o.reps && b.reps > o.reps) out.push({ id, text: `${b.reps} lần một hiệp, trước đây ${o.reps}` });
	}
	return out;
}
/** Mỗi buổi một điểm: 1RM ước tính nếu có tạ, không thì số lần nhiều nhất */
export function series(id: string, history: Session[]): { at: number; v: number }[] {
	const rows = history.flatMap((s) => { const x = s.items.find((i) => i.id === id)?.sets ?? []; return x.length ? [{ at: s.at, one: Math.max(...x.map(oneRep)), reps: Math.max(...x.map((q) => q.reps)) }] : []; }).sort((a, b) => a.at - b.at);
	const heavy = rows.some((r) => r.one > 0);
	return rows.filter((r) => !heavy || r.one > 0).map((r) => ({ at: r.at, v: heavy ? r.one : r.reps }));
}

/** Giờ nghỉ cho một cơ: 24 giờ, thêm 6 giờ mỗi hiệp nặng, tối đa 72. Quy tắc thực hành, không phải số đo. */
export const restHours = (sets: number) => Math.min(72, 24 + 6 * sets);
export type Recovery = { loads: Load[]; groups: { group: Group; hours: number }[] };
export function recovery(history: Session[], now: number): Recovery {
	const m = new Map<string, Load>(), g = new Map<Group, number>();
	for (const s of history) {
		const ago = (now - s.at) / H;
		if (ago < 0 || ago > 72) continue;
		const sets = new Map<string, { l: Load; n: number }>(), by = new Map<Group, number>();
		for (const it of s.items) {
			const e = BY_ID.get(it.id);
			if (!e || e.c === 'stretching') continue;
			for (const l of loads(e.p, e.s, MOTIONS[e.m])) { const o = sets.get(l.muscle.id); sets.set(l.muscle.id, { l, n: (o?.n ?? 0) + it.sets.length * (l.level > 0.6 ? 1 : 0.5) }); }
			for (const x of e.p) by.set(x, (by.get(x) ?? 0) + it.sets.length);
			for (const x of e.s) by.set(x, (by.get(x) ?? 0) + it.sets.length / 2);
		}
		for (const [id, { l, n }] of sets) { const left = 1 - ago / restHours(n); if (n >= 1 && left > 0.05 && left > (m.get(id)?.level ?? 0)) m.set(id, { ...l, level: left }); }
		for (const [x, n] of by) { const left = Math.ceil(restHours(n) - ago); if (n >= 1 && left > 0 && left > (g.get(x) ?? 0)) g.set(x, left); }
	}
	return { loads: [...m.values()], groups: [...g].map(([group, hours]) => ({ group, hours })).sort((a, b) => b.hours - a.hours) };
}

/** Số tuần liền có tập ít nhất một buổi. Tuần này chưa tập thì chưa bị ngắt. */
export function streak(history: Session[], now: number): number {
	const has = new Set(history.map((s) => weekStart(s.at)));
	let w = weekStart(now), n = 0;
	if (!has.has(w)) w = weekStart(w - WEEK / 2);
	while (has.has(w)) { n++; w = weekStart(w - WEEK / 2); }
	return n;
}
export type Review = { sessions: number; sets: number; tons: number; protein: number | null; sleep: number | null; wins: Win[] };
export function review(history: Session[], days: Days, from: number): Review {
	const to = weekStart(from + WEEK + WEEK / 2), list = history.filter((s) => s.at >= from && s.at < to);
	const sets = list.flatMap((s) => s.items.flatMap((i) => i.sets)), p: number[] = [], z: number[] = [];
	for (let i = 0; i < 7; i++) { const d = days[dayKey(from + H * 12, -i)]; if (d?.eaten.length) p.push(eatenSum(d)[1]); if (d?.sleep !== undefined) z.push(d.sleep); }
	const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
	return { sessions: list.length, sets: sets.length, tons: sets.reduce((n, s) => n + s.kg * s.reps, 0), protein: avg(p), sleep: avg(z), wins: wins({ items: list.flatMap((s) => s.items) }, history.filter((s) => s.at < from)) };
}

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
/** Bánh lắp mỗi bên đòn. `left`: phần lẻ không lắp được, tính cả hai bên */
export function plates(total: number, bar = 20): { each: number[]; left: number } | null {
	let r = (total - bar) / 2;
	if (!(r >= 0)) return null;
	const each: number[] = [];
	for (const p of PLATES) while (r >= p - 1e-9) { each.push(p); r -= p; }
	return { each, left: Math.round(r * 200) / 100 };
}
/** Hiệp khởi động cho bài tạ đầu tiên của buổi */
export function warmups(kgWork: number, bar = 0): { kg: number; reps: number }[] {
	if (kgWork < 20) return [];
	const at = [[0.4, 8], [0.6, 5], [0.8, 2]] as const, seen = new Set<number>();
	return at.map(([k, reps]) => ({ kg: Math.max(bar, Math.round((kgWork * k) / 2.5) * 2.5), reps })).filter((w) => w.kg < kgWork && !seen.has(w.kg) && seen.add(w.kg));
}
