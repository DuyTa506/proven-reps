import { EXERCISES, type Exercise } from './exercises.ts';
import type { Group } from './muscles.ts';

export const FOCUS = {
	full: { vi: 'Toàn thân', groups: ['quadriceps', 'chest', 'lats', 'hamstrings', 'shoulders', 'abdominals', 'middle back', 'glutes'] },
	push: { vi: 'Đẩy: ngực, vai, tay sau', groups: ['chest', 'shoulders', 'triceps', 'chest', 'shoulders', 'triceps'] },
	pull: { vi: 'Kéo: lưng, tay trước', groups: ['lats', 'middle back', 'biceps', 'lats', 'traps', 'forearms'] },
	legs: { vi: 'Chân và mông', groups: ['quadriceps', 'hamstrings', 'glutes', 'calves', 'quadriceps', 'adductors'] },
	core: { vi: 'Bụng và lưng dưới', groups: ['abdominals', 'lower back', 'abdominals', 'abdominals'] }
} as const satisfies Record<string, { vi: string; groups: readonly Group[] }>;
export const GOAL = {
	strength: { vi: 'Sức mạnh', sets: 5, reps: 5, rest: 180 },
	muscle: { vi: 'Tăng cơ', sets: 3, reps: 10, rest: 90 },
	endurance: { vi: 'Sức bền', sets: 3, reps: 18, rest: 45 }
} as const;
export type Focus = keyof typeof FOCUS;
export type Goal = keyof typeof GOAL;
export type Item = { id: string; sets: number; reps: number; rest: number };
/** `rir`: còn làm được mấy lần nữa khi dừng hiệp */
export type SetLog = { kg: number; reps: number; rir?: number };
/** `plan` và `made` trỏ tới buổi trong kế hoạch tuần, không có nếu là buổi tự soạn */
export type Session = { at: number; items: { id: string; sets: SetLog[] }[]; plan?: number; made?: number; /** Buổi kéo dài bao nhiêu phút */ min?: number; note?: string };
/** Buổi tự soạn được lưu lại để dùng nhiều lần */
export type Template = { id: string; name: string; items: Item[] };
export type Options = { focus: Focus; goal: Goal; equip: string[]; level: Exercise['l']; count: number };

/** Bài kế tiếp còn thiếu hiệp, tìm từ sau `index` rồi vòng lại đầu; −1 khi đã đủ hết */
export function nextItem(items: Item[], logs: Record<string, SetLog[]>, index: number): number {
	for (let k = 1; k <= items.length; k++) { const i = (index + k) % items.length; if ((logs[items[i].id]?.length ?? 0) < items[i].sets) return i; }
	return -1;
}

const LV = { beginner: 0, intermediate: 1, expert: 2 };
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 2 ** 32; };
const DAY = 864e5;

/** Nhóm cơ chính đã tập trong `hours` giờ qua */
export function recentGroups(history: Session[], byId: Map<string, Exercise>, now: number, hours = 48): Set<Group> {
	const out = new Set<Group>();
	for (const s of history) if (now - s.at < hours * 36e5) for (const it of s.items) if (it.sets.length) byId.get(it.id)?.p.forEach((g) => out.add(g));
	return out;
}

export const fits = (e: Exercise, o: Options) => ['strength', 'powerlifting'].includes(e.c) && o.equip.includes(e.q) && LV[e.l] <= LV[o.level];

function rank(o: Options, seed: string, history: Session[], now: number) {
	const last = new Map<string, number>();
	for (const s of history) for (const it of s.items) last.set(it.id, Math.max(last.get(it.id) ?? 0, s.at));
	return (e: Exercise, slot: number) => {
		let v = hash(seed + e.id) * 1.2;
		if (e.k === 'compound') v += slot < 3 ? 1.2 : 0.1;
		if (e.l === o.level) v += 0.4;
		if (e.q === 'body only' && o.equip.length > 1 && o.goal === 'strength') v -= 0.8;
		if (now - (last.get(e.id) ?? 0) < 6 * DAY) v -= 0.5; // đổi bài cho đỡ nhàm
		return v;
	};
}

/** Lập buổi tập: rải theo nhóm cơ của trọng tâm, bài đa khớp trước, tránh nhóm chưa nghỉ đủ 48 giờ. */
export function suggest(o: Options, seed: string, history: Session[] = [], byId = new Map(EXERCISES.map((e) => [e.id, e])), now = Date.now()): { items: Item[]; skipped: Group[] } {
	const tired = recentGroups(history, byId, now), groups: readonly Group[] = FOCUS[o.focus].groups;
	const fresh = groups.filter((g) => !tired.has(g)), order = fresh.length ? fresh : groups;
	const score = rank(o, seed, history, now), used = new Set<string>(), motions = new Set<string>(), items: Item[] = [];
	for (let i = 0; i < o.count * 3 && items.length < o.count; i++) {
		const g = order[i % order.length];
		const pool = EXERCISES.filter((e) => e.p.includes(g) && fits(e, o) && !used.has(e.id));
		const varied = pool.filter((e) => !motions.has(e.m));
		const best = (varied.length ? varied : pool).map((e) => [score(e, items.length), e] as const).sort((a, b) => b[0] - a[0])[0]?.[1];
		if (!best) continue;
		used.add(best.id); motions.add(best.m);
		const { sets, reps, rest } = GOAL[o.goal];
		items.push({ id: best.id, sets, reps: best.k === 'isolation' && o.goal === 'strength' ? 8 : reps, rest });
	}
	return { items, skipped: fresh.length ? [...new Set(groups.filter((g) => tired.has(g)))] : [] };
}
/** Bài thay thế cùng nhóm cơ, cùng điều kiện */
export function swap(id: string, o: Options, taken: string[], seed: string): Exercise | undefined {
	const cur = EXERCISES.find((e) => e.id === id);
	const score = rank(o, seed, [], 0);
	return EXERCISES.filter((e) => fits(e, o) && !taken.includes(e.id) && e.p[0] === cur?.p[0]).sort((a, b) => score(b, 0) - score(a, 0))[0];
}
export const volume = (s: Session) => s.items.reduce((t, i) => t + i.sets.reduce((u, x) => u + x.kg * x.reps, 0), 0);
/** Tập lại một buổi cũ: số hiệp như đã làm, số lần lấy hiệp ít nhất, bài đã bị gỡ khỏi app thì bỏ */
export function again(s: Session, byId: Map<string, Exercise>): Item[] {
	return s.items.filter((i) => i.sets.length && byId.has(i.id)).map((i) => ({ id: i.id, sets: i.sets.length, reps: Math.min(15, Math.max(5, Math.min(...i.sets.map((x) => x.reps)))), rest: byId.get(i.id)!.k === 'isolation' ? 60 : 90 }));
}
/** Đổi bài giữa buổi. Hiệp đã ghi ở bài cũ được giữ: bài mới chỉ nhận phần hiệp còn lại. */
export function replaceItem(items: Item[], logs: Record<string, SetLog[]>, i: number, id: string): { items: Item[]; index: number } {
	const it = items[i], n = logs[it.id]?.length ?? 0, out = [...items];
	if (!n) { out[i] = { ...it, id }; return { items: out, index: i }; }
	out.splice(i, 1, { ...it, sets: n }, { ...it, id, sets: Math.max(1, it.sets - n) });
	return { items: out, index: i + 1 };
}
