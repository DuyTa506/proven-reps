import { BY_ID } from './exercises.ts';
import type { Group } from './muscles.ts';
import type { Session } from './plan.ts';
import type { Profile } from './profile.ts';
import { isHold, plannedSets, targets, weekStart, type DayPlan } from './program.ts';
import { oneRep, series } from './progress.ts';

const DAY = 864e5, WEEK = 7 * DAY;
const MAJOR: Group[] = ['quadriceps', 'hamstrings', 'glutes', 'calves', 'abdominals', 'chest', 'lats', 'middle back', 'shoulders', 'biceps', 'triceps'];
/** Nhóm nhỏ được tập kèm trong bài lớn nên cần ít hiệp hơn */
const SMALL = new Set<Group>(['calves', 'abdominals', 'biceps', 'triceps']);

export type Stall = { id: string; sessions: number; days: number; best: number; unit: 'kg' | 'lần' };

const lifted = (id: string, history: Session[]) => history.some((s) => (s.items.find((i) => i.id === id)?.sets ?? []).some((x) => oneRep(x) > 0));

/** Bài tập đi ngang: đủ buổi gần đây mà chưa vượt được mốc tốt nhất. */
export function stalls(history: Session[], now: number): Stall[] {
	const out: Stall[] = [], from = now - 70 * DAY;
	for (const id of new Set(history.flatMap((s) => s.items.map((i) => i.id)))) {
		const e = BY_ID.get(id);
		if (!e || e.c === 'stretching' || isHold(e)) continue;
		const unit = lifted(id, history) ? 'kg' : 'lần', tol = unit === 'kg' ? 0.5 : 0;
		const points = series(id, history).filter((p) => p.at <= now);
		if (points.filter((p) => p.at >= from).length < 4) continue;
		const last = points[points.length - 1];
		if (now - last.at > 21 * DAY) continue;
		let at = 0;
		for (let i = 1; i < points.length; i++) if (points[i].v > points[at].v + tol + 1e-9) at = i;
		if (points.length - at - 1 < 3 || last.at - points[at].at < 14 * DAY) continue;
		out.push({ id, sessions: points.length - at - 1, days: Math.round((last.at - points[at].at) / DAY), best: points[at].v, unit });
	}
	return out.sort((a, b) => b.days - a.days);
}

/** Nên thử một tuần nhẹ khi nhiều bài cùng chững và đã tập đều vài tuần. */
export const deload = (list: Stall[], weeks: number): boolean => list.length >= 2 && weeks >= 4;

/** Số hiệp mỗi nhóm cơ trung bình các tuần đã trọn, chỉ tính từ tuần có buổi đầu tiên. Có `plan` thì không nhắc thiếu khi người tập đã theo gần đủ kế hoạch app xếp. */
export function volumeAdvice(history: Session[], profile: Profile | null, now: number, plan: DayPlan[] = []): { group: Group; avg: number; kind: 'low' | 'high'; goal: number }[] {
	if (!history.length) return [];
	const first = Math.min(...history.map((s) => s.at));
	const goals = profile ? targets(profile) : new Map(MAJOR.map((g) => [g, SMALL.has(g) ? 6 : 10]));
	const weeks: number[] = [];
	let w = weekStart(now);
	for (let i = 0; i < 3; i++) { w = weekStart(w - WEEK / 2); weeks.push(w); }
	const live = weeks.filter((x) => x >= weekStart(first));
	if (live.length < 2) return [];
	const has = new Set(history.map((s) => weekStart(s.at)));
	if (live.filter((x) => has.has(x)).length < 2) return [];
	const per = new Map(live.map((x) => [x, new Map<Group, number>()]));
	for (const s of history) {
		const map = per.get(weekStart(s.at));
		if (!map) continue;
		for (const it of s.items) {
			const e = BY_ID.get(it.id);
			if (!e || e.c === 'stretching') continue;
			const n = it.sets.length;
			for (const g of e.p) map.set(g, (map.get(g) ?? 0) + n);
			for (const g of e.s) map.set(g, (map.get(g) ?? 0) + n / 2);
		}
	}
	const total = new Map<Group, number>();
	for (const map of per.values()) for (const [g, n] of map) total.set(g, (total.get(g) ?? 0) + n);
	const asked = new Map(plannedSets(plan));
	const out: { group: Group; avg: number; kind: 'low' | 'high'; goal: number }[] = [];
	for (const g of new Set<Group>([...goals.keys(), ...total.keys()])) {
		const avg = (total.get(g) ?? 0) / live.length, goal = goals.get(g) ?? 10;
		if (avg > 20) out.push({ group: g, avg, kind: 'high', goal });
		else if (goals.has(g) && avg < 0.6 * goal && (!plan.length || avg < 0.8 * (asked.get(g) ?? 0))) out.push({ group: g, avg, kind: 'low', goal });
	}
	return out.sort((a, b) => a.kind !== b.kind ? (a.kind === 'high' ? -1 : 1)
		: a.kind === 'high' ? b.avg - a.avg : (b.goal - b.avg) / b.goal - (a.goal - a.avg) / a.goal);
}
