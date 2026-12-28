import { MOTIONS } from '#lib/body/motions.ts';
import { jointMoves } from './analysis.ts';
import { BY_ID, EXERCISES, type Exercise } from './exercises.ts';
import { GROUPS, type Group } from './muscles.ts';
import { fits, type Item, type Options, type Session, type SetLog } from './plan.ts';
import { EXPS, SPLITS, GOALS, DAYS, equipOf, hasBar, isGentle, PAINS, type PainId, type Profile, type SplitId } from './profile.ts';
import { STAPLES } from './staples.ts';

export type Why = { text: string; ref?: keyof typeof REFS };
export const REFS = {
	acsm: { vi: 'ACSM 2026', url: 'https://acsm.org/resistance-training-guidelines-update-2026/' },
	volume: { vi: 'Schoenfeld 2017', url: 'https://doi.org/10.1080/02640414.2016.1210197' },
	failure: { vi: 'Robinson 2024', url: 'https://link.springer.com/article/10.1007/s40279-024-02069-2' },
	sex: { vi: 'Refalo 2025', url: 'https://peerj.com/articles/19042' },
	plan: { vi: 'Bélanger-Gravel 2013', url: 'https://www.mcmasteroptimalaging.org/full-article/HE/meta-analytic-review-effect-implementation-intentions-physical-activity-25322' }
} as const;
/** `day` là ngày dự định, 0 là thứ hai */
export type DayPlan = { day: number; title: string; items: Item[] };
export type Program = { days: DayPlan[]; why: Why[]; made: number };

const DAY = 864e5, WARMUP = 4, MIN_ITEMS = 4;
const LV = { beginner: 0, intermediate: 1, expert: 2 };
const LOWER: Group[] = ['quadriceps', 'hamstrings', 'glutes', 'calves', 'abdominals'];
const UPPER: Group[] = ['chest', 'middle back', 'lats', 'shoulders', 'biceps', 'triceps'];
const PUSH: Group[] = ['chest', 'shoulders', 'triceps', 'abdominals'], PULL: Group[] = ['lats', 'middle back', 'biceps', 'abdominals'];
const FULL: Group[] = [...new Set([...LOWER, ...UPPER])];
const SPLIT: Record<number, [string, Group[]][]> = {
	4: [['Thân trên', UPPER], ['Thân dưới', LOWER], ['Thân trên', UPPER], ['Thân dưới', LOWER]],
	5: [['Đẩy', PUSH], ['Kéo', PULL], ['Chân', LOWER], ['Thân trên', UPPER], ['Thân dưới', LOWER]],
	6: [['Đẩy', PUSH], ['Kéo', PULL], ['Chân', LOWER], ['Đẩy', PUSH], ['Kéo', PULL], ['Chân', LOWER]]
};
const UL = SPLIT[4], PPL = SPLIT[6].slice(0, 3);
const BRO4: [string, Group[]][] = [['Ngực và tay sau', ['chest', 'triceps']], ['Lưng và tay trước', ['lats', 'middle back', 'biceps']], ['Chân', LOWER], ['Vai và bụng', ['shoulders', 'abdominals']]];
const BRO5: [string, Group[]][] = [['Ngực', ['chest']], ['Lưng', ['lats', 'middle back']], ['Chân', LOWER], ['Vai và bụng', ['shoulders', 'abdominals']], ['Tay', ['biceps', 'triceps']]];
/** Kiểu chia thật sự dùng: chọn kiểu cần nhiều buổi hơn số buổi đang có thì quay về tự chọn */
export const splitOf = (p: Profile): SplitId => { const s = p.split ?? 'auto'; return p.days.length >= SPLITS[s].min ? s : 'auto'; };
/** Danh sách buổi lặp lại trong tuần, undefined là tập toàn thân */
function daysOf(p: Profile): [string, Group[]][] | undefined {
	const n = p.days.length;
	switch (splitOf(p)) {
		case 'full': return undefined;
		case 'ul': return UL;
		case 'ppl': return PPL;
		case 'bro': return n === 4 ? BRO4 : BRO5;
		default: return SPLIT[Math.min(6, n)];
	}
}
/** Phần của mức hiệp tuần mà mỗi nhóm cần; nhóm nhỏ được tập kèm trong bài lớn nên cần ít hơn */
const SHARE: Partial<Record<Group, number>> = { quadriceps: 1, chest: 1, lats: 0.8, 'middle back': 0.8, hamstrings: 0.9, glutes: 0.8, shoulders: 0.8, biceps: 0.6, triceps: 0.6, calves: 0.5, abdominals: 0.6 };
const NEEDS_BAR = new Set(['pull_up', 'hanging_leg_raise', 'dip']);
/** Dữ liệu gốc ghi là bài cho người mới, nhưng phải đỡ cả thân người */
const HARD = new Set(['pull_up', 'dip', 'hanging_leg_raise']);
/** Cần người giữ */
const PARTNER = /partner|manual/i;
/** Biến thể khó hơn, để dành cho người đã quen */
const HARDER = /decline push|feet elevated|single-arm push|clock push|jump|copenhagen|nordic/i;
const GENTLE_OUT = new Set(['pull_up', 'jump', 'clean', 'snatch', 'kb_swing', 'run', 'throw', 'mountain_climber', 'hanging_leg_raise', 'dip']);
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 2 ** 32; };

/** Mẫu chuyển động bắt khớp đau chịu tải ở biên độ lớn */
const hurts: Record<PainId, (e: Exercise) => boolean> = (() => {
	const range = (e: Exercise, ids: string[], min = 15) => jointMoves(MOTIONS[e.m]).some((m) => ids.includes(m.action.id) && Math.abs(m.to - m.from) >= min);
	const reach = (e: Exercise, ids: string[], to: number) => jointMoves(MOTIONS[e.m]).some((m) => ids.includes(m.action.id) && Math.max(m.to, m.from) >= to);
	const is = (...m: string[]) => (e: Exercise) => m.includes(e.m);
	return {
		neck: (e) => e.p.includes('neck') || is('neck', 'shrug', 'upright_row', 'crunch', 'sit_up')(e),
		shoulder: (e) => is('overhead_press', 'upright_row', 'dip', 'pullover', 'snatch', 'clean', 'pull_up', 'incline_press', 'front_raise', 'chest_fly')(e) || reach(e, ['vai-gap', 'vai-dang'], 100),
		elbow: (e) => is('skull_crusher', 'triceps_overhead', 'dip', 'curl', 'triceps_pushdown', 'pull_up')(e),
		wrist: (e) => e.p.includes('forearms') || is('push_up', 'wrist_curl', 'clean', 'snatch', 'mountain_climber', 'dip')(e),
		back: (e) => e.p.includes('lower back') || is('deadlift', 'rdl', 'bent_row', 'kb_swing', 'clean', 'snatch', 'sit_up', 'side_bend', 'trunk_twist', 'back_extension', 'row_machine')(e) || (e.m === 'squat' && e.q === 'barbell'),
		hip: (e) => is('deadlift', 'lunge', 'step_up', 'hip_adduction', 'leg_raise', 'hanging_leg_raise', 'jump')(e) || range(e, ['hong-duoi', 'hong-gap'], 95),
		knee: (e) => is('lunge', 'step_up', 'jump', 'leg_extension', 'run', 'squat', 'leg_press')(e),
		ankle: (e) => e.p.includes('calves') || is('jump', 'run', 'lunge', 'step_up')(e)
	};
})();

/** Các bài hợp với hồ sơ: dụng cụ, trình độ, chỗ đau, sức khoẻ */
export function allowed(p: Profile): Exercise[] {
	const equip = equipOf(p), bar = hasBar(p), gentle = isGentle(p), level = gentle ? 0 : LV[EXPS[p.exp].level];
	return EXERCISES.filter((e) =>
		(e.c === 'strength' || e.c === 'powerlifting') && equip.includes(e.q) && (LV[e.l] <= level || (STAPLES.has(e.id) && !gentle && LV[e.l] <= level + 1 && p.exp !== 'none')) &&
		(bar || !NEEDS_BAR.has(e.m)) && !(gentle && GENTLE_OUT.has(e.m)) && !((p.exp === 'none' || p.exp === 'back' || gentle) && (HARD.has(e.m) || HARDER.test(e.en))) && !PARTNER.test(e.en) && !p.pain.some((x) => hurts[x](e)));
}

/**
 * Bài thay được bài `id` khi máy bận hay thiếu đồ: cùng nhóm cơ chính, ưu tiên cùng kiểu động tác và khác dụng cụ.
 * Có `o` là buổi tự soạn, lọc theo dụng cụ đã chọn; không có thì lọc theo hồ sơ. Chỗ đau luôn được tránh.
 */
export function alternatives(id: string, p: Profile | null, o: Options | null, taken: string[], count = 5): Exercise[] {
	const cur = BY_ID.get(id);
	if (!cur) return [];
	const pool = o || !p ? EXERCISES.filter((e) => (!o || fits(e, o)) && !PARTNER.test(e.en) && !p?.pain.some((x) => hurts[x](e))) : allowed(p);
	const score = (e: Exercise) => (e.m === cur.m ? 2 : 0) + (STAPLES.has(e.id) ? 2 : 0) + (e.q !== cur.q ? 1.5 : 0) + (e.k === cur.k ? 1 : 0) + hash(id + e.id) * 0.5;
	const list = pool.filter((e) => e.p[0] === cur.p[0] && !taken.includes(e.id) && e.id !== id && isHold(e) === isHold(cur)).sort((a, b) => score(b) - score(a));
	// Mỗi dụng cụ tối đa hai bài, để máy bận thì vẫn còn lựa chọn khác
	const by = new Map<string, number>();
	return list.filter((e) => { const n = by.get(e.q) ?? 0; by.set(e.q, n + 1); return n < 2; }).slice(0, count);
}

/** Bài đa khớp thật sự: dữ liệu gốc ghi vài bài bụng là compound */
const big = (e: Exercise) => e.k === 'compound' && !e.p.includes('abdominals') && !e.p.includes('calves');
type Dose = { sets: number; reps: number; rest: number };
function dose(p: Profile, e: Exercise, first: boolean): Dose {
	const gentle = isGentle(p), heavy = p.goal === 'strong' && !gentle && p.exp !== 'none' && p.exp !== 'back';
	const sets = p.minutes <= 15 || p.exp === 'none' || p.exp === 'back' ? 2 : 3;
	if (heavy && big(e) && first && e.q !== 'body only') return { sets: sets + 1, reps: 5, rest: 150 };
	if (e.k === 'isolation' || e.p.includes('abdominals') || e.p.includes('calves')) return { sets, reps: 12, rest: 60 };
	return { sets, reps: gentle ? 12 : 8, rest: p.minutes <= 30 ? 60 : p.goal === 'muscle' || p.goal === 'strong' ? 90 : 75 };
}
/** Khoảng số lần của một bài: tập đủ mức trên thì mới tăng tạ */
export const repRange = (reps: number): [number, number] => [reps, reps <= 5 ? reps + 1 : reps + 4];
const HOLD = new Set(['plank']);
export const isHold = (e: Exercise) => HOLD.has(e.m);
const setMinutes = (d: Dose) => (d.sets * (40 + d.rest)) / 60 + 1;
export const minutesOf = (items: Item[]) => Math.round(WARMUP + items.reduce((t, i) => t + setMinutes(i), 0));

export function targets(p: Profile): Map<Group, number> {
	const base = EXPS[p.exp].sets * (p.job === 'heavy' ? 0.8 : 1) * (isGentle(p) ? 0.8 : 1);
	return new Map(FULL.map((g) => [g, base * SHARE[g]! + (p.priority.includes(g) ? 4 : 0)]));
}
/** Lúc chọn bài, cơ phụ tính ít hơn nửa hiệp ở những nhóm mà bài lớn chỉ chạm một phần */
const HELP: Partial<Record<Group, number>> = { shoulders: 0.2, hamstrings: 0.25, calves: 0.1, biceps: 0.35, triceps: 0.35 };
const add = (done: Map<Group, number>, e: Exercise, sets: number, help: Partial<Record<Group, number>> = {}) => { for (const g of e.p) done.set(g, (done.get(g) ?? 0) + sets); for (const g of e.s) done.set(g, (done.get(g) ?? 0) + sets * (help[g] ?? 0.5)); };

/** Lập tuần tập: mỗi lượt lấy nhóm cơ đang thiếu hiệp nhất rồi chọn bài nền hợp nhất, tới khi hết giờ hoặc đủ hiệp. */
export function buildProgram(p: Profile, seed = '0', now = Date.now()): Program {
	const pool = allowed(p), goal = targets(p), days = [...p.days].sort((a, b) => a - b), split = daysOf(p);
	const byGroup = new Map(FULL.map((g) => { const all = pool.filter((e) => e.p.includes(g)), good = all.filter((e) => STAPLES.has(e.id)); return [g, good.length ? good : all]; }));
	const names = 'ABCDEFG', week = new Map<Group, number>(), usedWeek = new Map<string, number>(), level = EXPS[p.exp].level;
	const plans = days.map((day, di): DayPlan => {
		const [title, groups] = split ? split[di % split.length] : [days.length === 1 ? 'Toàn thân' : `Toàn thân ${names[di]}`, FULL];
		const items: Item[] = [], motions = new Set<string>(), today = new Map<Group, number>(), later = days.slice(di + 1).filter((_, k) => !split || split[(di + 1 + k) % split.length][1].some((g) => groups.includes(g))).length;
		const share = 1 / (1 + later), dead = new Set<Group>();
		for (let guard = 0; guard < 40; guard++) {
			const want = groups.filter((g) => !dead.has(g)).map((g) => {
				const need = goal.get(g)! - (week.get(g) ?? 0), quota = (need + (today.get(g) ?? 0)) * share - (today.get(g) ?? 0);
				return { g, v: quota / 3 + (p.priority.includes(g) ? 0.35 : 0) + SHARE[g]! * 0.5 - (today.get(g) ?? 0) * 0.25, quota };
			}).filter((x) => x.quota > (items.length < 3 ? -Infinity : items.length < MIN_ITEMS ? -3 : 0.5)) // buổi nào cũng đủ vài bài, kể cả khi đầu tuần đã đủ hiệp
				.sort((a, b) => b.v - a.v)[0];
			if (!want) break;
			const room = p.minutes - WARMUP - items.reduce((t, i) => t + setMinutes(i), 0);
			const best = (byGroup.get(want.g) ?? []).filter((e) => !items.some((i) => i.id === e.id) && !motions.has(e.m) && setMinutes(dose(p, e, items.length < 2)) <= room + 1)
				.map((e) => {
					let v = hash(seed + di + e.id) * 0.5 + (STAPLES.has(e.id) ? 3 : 0) + (e.p[0] === want.g ? 0.4 : 0);
					if (big(e)) v += (today.get(want.g) ?? 0) < 2 ? 1.2 : -0.6; // nhóm đã được bài lớn chạm tới thì dùng bài cô lập
					if (big(e) && p.minutes <= 30) v += 1.8;
					if (e.l === level) v += 0.3;
					if (p.place === 'gym' && e.q === 'kettlebells') v -= 1; // phòng gym nào cũng có tạ đòn, tạ đơn, máy
					if (e.q !== 'body only' && p.goal !== 'move') v += 0.5; // dễ tăng tải hơn
					if (p.exp === 'none' && (e.q === 'machine' || e.q === 'dumbbell')) v += 0.4;
					v -= (usedWeek.get(e.id) ?? 0) * 1.6 + (usedWeek.get(e.m) ?? 0) * 0.5;
					if (want.g === 'shoulders' && e.m === 'lateral_raise' && (today.get('chest') ?? 0) > 0) v += 1.5; // đẩy ngực đã chạm vai trước, vai giữa thì chưa
					return [v, e] as const;
				}).sort((a, b) => b[0] - a[0])[0]?.[1];
			if (!best) { dead.add(want.g); continue; }
			const d = dose(p, best, items.length < 2);
			items.push({ id: best.id, ...d }); motions.add(best.m); for (const k of [best.id, best.m]) usedWeek.set(k, (usedWeek.get(k) ?? 0) + 1);
			add(week, best, d.sets, HELP); add(today, best, d.sets, HELP);
		}
		// Bài đa khớp lên trước, giữ thứ tự trong từng loại
		const rank = (i: Item) => { const e = BY_ID.get(i.id)!; return big(e) ? 0 : e.p.includes('abdominals') ? 2 : 1; };
		return { day, title, items: items.map((i, k) => [i, k] as const).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([i]) => i) };
	});
	return { days: plans, why: reasons(p, plans), made: now };
}

/** Số hiệp mỗi nhóm cơ của cả tuần kế hoạch */
export function plannedSets(plans: DayPlan[]): [Group, number][] {
	const n = new Map<Group, number>();
	for (const d of plans) for (const i of d.items) add(n, BY_ID.get(i.id)!, i.sets);
	return [...n].sort((a, b) => b[1] - a[1]);
}

function reasons(p: Profile, plans: DayPlan[]): Why[] {
	const out: Why[] = [], n = p.days.length, low = (s: string) => s.toLowerCase();
	const kind = splitOf(p), own = kind !== 'auto';
	if (own) {
		out.push({ text: `Bạn chọn kiểu "${low(SPLITS[kind].vi)}". Khi tổng số hiệp mỗi tuần như nhau thì các kiểu chia cho kết quả gần nhau, nên cứ theo kiểu bạn giữ được đều.` });
		const once = FULL.filter((g) => SHARE[g]! >= 0.8 && plans.filter((d) => d.items.some((i) => { const e = BY_ID.get(i.id)!; return e.p.includes(g) || e.s.includes(g); })).length === 1);
		if (once.length) out.push({ text: `Với lịch này, ${once.map((g) => low(GROUPS[g])).join(', ')} chỉ được tập 1 lần một tuần. Khuyến nghị là ít nhất 2 lần, và lỡ buổi đó thì cả tuần không tập nhóm này.`, ref: 'acsm' });
	} else out.push(n <= 3
		? { text: `Bạn tập ${n} buổi một tuần nên ${n === 1 ? 'buổi đó' : 'buổi nào cũng'} tập toàn thân.${n === 1 ? ' Nếu thêm được một buổi nữa thì tốt hơn: nên tập mỗi nhóm cơ lớn ít nhất 2 lần một tuần.' : ' Nhờ vậy mỗi nhóm cơ lớn được tập ít nhất 2 lần.'}`, ref: 'acsm' }
		: { text: `Bạn tập ${n} buổi một tuần nên chia theo vùng cơ, để mỗi vùng có ngày nghỉ mà vẫn được tập khoảng 2 lần.`, ref: 'acsm' });
	if (p.minutes <= 30) out.push({ text: `Mỗi buổi chỉ có ${p.minutes} phút nên ưu tiên bài đa khớp, một bài chạm nhiều nhóm cơ.` });
	const max = Math.round(EXPS[p.exp].sets);
	out.push(p.exp === 'none' || p.exp === 'under6m' || p.exp === 'back'
		? { text: `Bạn chọn "${low(EXPS[p.exp].vi)}" nên bắt đầu quanh ${max} hiệp mỗi tuần cho nhóm cơ lớn. Quen rồi mới tăng dần về mốc 10 hiệp.`, ref: 'volume' }
		: { text: `Bạn đã có nền nên nhắm khoảng ${max} hiệp mỗi tuần cho nhóm cơ lớn, trong giới hạn thời gian bạn có.`, ref: 'volume' });
	out.push(p.goal === 'fat' ? { text: 'Mục tiêu giảm mỡ: tập tạ để giữ cơ, còn cân nặng giảm chủ yếu nhờ ăn uống.' }
		: p.goal === 'strong' && plans.some((d) => d.items.some((i) => i.reps <= 5)) ? { text: 'Mục tiêu khoẻ hơn: các bài đầu buổi tập nặng, 5 lần mỗi hiệp và nghỉ lâu.', ref: 'acsm' }
		: p.goal === 'muscle' ? { text: 'Mục tiêu tăng cơ: dừng hiệp khi còn làm được 1 tới 2 lần nữa. Càng gần mức kiệt sức cơ càng dễ tăng.', ref: 'failure' }
		: { text: `Mục tiêu ${low(GOALS[p.goal].vi)}: tập đều quan trọng hơn giáo án phức tạp.`, ref: 'acsm' });
	if (p.priority.length) out.push({ text: `Thêm hiệp cho ${p.priority.map((g) => low(GROUPS[g])).join(' và ')} vì bạn chọn ưu tiên.` });
	if (p.pain.length) out.push({ text: `Đã bỏ các bài dồn tải lên ${p.pain.map((x) => low(PAINS[x].vi)).join(', ')}. Đây không phải chữa trị: nếu đau kéo dài hoặc đau tăng, hãy đi khám.` });
	if (p.job === 'heavy') out.push({ text: 'Công việc của bạn đã nặng nên số hiệp thấp hơn khoảng 20%.' });
	if (isGentle(p)) out.push({ text: 'Kế hoạch này nhẹ hơn thường lệ: bài dễ, không bật nhảy, dừng khi còn làm được 3 tới 4 lần. Đừng nín thở lúc gắng sức.' });
	if (p.sex === 'f') out.push({ text: 'Quy tắc tập giống nam: nữ tăng cơ theo tỷ lệ gần bằng nam. Khác nhau ở mức tạ và nhóm cơ bạn muốn ưu tiên.', ref: 'sex' });
	const have = new Map(plannedSets(plans)), miss = FULL.filter((g) => !(have.get(g) ?? 0) && SHARE[g]! >= 0.8);
	if (miss.length) out.push({ text: `Chưa có bài hợp cho ${miss.map((g) => low(GROUPS[g])).join(', ')} với dụng cụ, trình độ hoặc chỗ đau bạn chọn.${miss.some((g) => g === 'lats' || g === 'middle back') ? ' Một sợi dây kháng lực hoặc xà đơn sẽ giúp tập được lưng.' : ''}` });
	return out;
}

/** Rút buổi tập cho vừa số phút: giữ bài đa khớp, 2 hiệp, nghỉ ngắn. */
export function shorten(items: Item[], minutes = 15): Item[] {
	const by = [...items].sort((a, b) => Number(BY_ID.get(b.id)?.k === 'compound') - Number(BY_ID.get(a.id)?.k === 'compound'));
	const out: Item[] = [];
	for (const i of by) { const s = { ...i, sets: Math.min(2, i.sets), rest: Math.min(45, i.rest) }; if (!out.length || 2 + [...out, s].reduce((t, x) => t + setMinutes(x), 0) <= minutes) out.push(s); }
	return out;
}

/** 0 giờ thứ hai của tuần chứa `t`, theo giờ máy */
export function weekStart(t: number): number { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }
export const dayIndex = (t: number) => (new Date(t).getDay() + 6) % 7;
/** `from` là ngày dự định ban đầu của buổi bị dời */
export type Slot = { plan: number; day: number; state: 'done' | 'today' | 'next' | 'dropped'; moved: boolean; from?: number };
/**
 * Lịch của tuần này. Buổi lỡ được dời sang ngày còn lại: ưu tiên ngày rảnh, không chồng hai buổi một ngày.
 * Kế hoạch lập giữa tuần thì bắt đầu từ buổi đầu tiên ở ngày còn lại; các ngày đã qua không tính là lỡ.
 */
export function thisWeek(p: Profile, prog: Program, history: Session[], now: number): Slot[] {
	const from = weekStart(now), today = dayIndex(now), out: Slot[] = [];
	const doneAt = new Map<number, number>(), before = new Set<number>();
	for (const s of history) if (s.at >= from && s.plan !== undefined && s.made === prog.made && !doneAt.has(s.plan)) { doneAt.set(s.plan, dayIndex(s.at)); if (s.at < prog.made) before.add(s.plan); }
	const busy = new Set(doneAt.values()), todayDone = history.some((s) => s.at >= from && dayIndex(s.at) === today);
	let due = prog.days.map((d, i) => ({ i, day: d.day }));
	if (prog.made >= from) {
		const left = due.map((x) => x.day).filter((d) => d >= dayIndex(prog.made));
		due = due.filter((x) => !before.has(x.i)).slice(0, left.length).map((x, k) => ({ i: x.i, day: left[k] }));
	}
	const pending = due.filter((x) => !doneAt.has(x.i));
	for (const [i, day] of doneAt) if (prog.days[i]) out.push({ plan: i, day, state: 'done', moved: false });
	const taken = new Set([...busy, ...(todayDone ? [today] : [])]);
	for (const x of pending) if (x.day >= today && !taken.has(x.day)) { taken.add(x.day); out.push({ plan: x.i, day: x.day, state: x.day === today ? 'today' : 'next', moved: false }); }
	const free = p.flexible ? [0, 1, 2, 3, 4, 5, 6] : [...new Set([...p.slots.map((s) => Number(s[0])), ...p.days])];
	for (const x of pending) if (!out.some((s) => s.plan === x.i)) {
		const open = free.filter((d) => d >= today && !taken.has(d)).sort((a, b) => Number(taken.has(a - 1) || taken.has(a + 1)) - Number(taken.has(b - 1) || taken.has(b + 1)) || a - b)[0];
		if (open === undefined) out.push({ plan: x.i, day: x.day, state: 'dropped', moved: false });
		else { taken.add(open); out.push({ plan: x.i, day: open, state: open === today ? 'today' : 'next', moved: true, from: x.day }); }
	}
	return out.sort((a, b) => a.day - b.day);
}
export const dayName = (d: number) => DAYS[d];

export type Target = { kg: number; reps: number; note: string };
const round = (kg: number, step: number) => Math.round(kg / step) * step;
/** Bước tăng tạ theo dụng cụ */
export const weightStep = (e: Exercise) => e.q === 'barbell' || e.q === 'machine' || e.q === 'cable' ? 2.5 : e.q === 'dumbbell' ? 1 : e.q === 'kettlebells' ? 4 : 0.5;
/** Mức cho buổi này, dựa trên lần gần nhất tập bài đó: đủ số lần thì tăng tạ, chưa đủ thì tăng số lần. */
export function nextTarget(e: Exercise, item: Item, history: Session[], gentle = false): Target {
	const [lo, hi] = repRange(item.reps), last = history.find((s) => s.items.some((i) => i.id === e.id && i.sets.length));
	if (isHold(e)) return { kg: 0, reps: item.reps, note: 'Bài giữ tĩnh: ghi số nhịp thở chậm. Dừng khi lưng bắt đầu võng.' };
	if (!last) return { kg: 0, reps: lo, note: e.q === 'body only' ? `Lần đầu: làm chậm, dừng khi thấy còn làm được ${gentle ? 4 : 2} tới ${gentle ? 5 : 3} lần nữa.` : `Lần đầu: chọn mức tạ mà làm ${lo} lần xong vẫn còn sức cho khoảng ${gentle ? 4 : 3} lần nữa.` };
	const sets = last.items.find((i) => i.id === e.id)!.sets, kg = Math.max(...sets.map((s) => s.kg)), top = sets.filter((s) => s.kg === kg), min = Math.min(...top.map((s) => s.reps));
	const known = top.filter((s): s is SetLog & { rir: number } => s.rir !== undefined), rir = known.length ? Math.min(...known.map((s) => s.rir)) : null;
	const step = weightStep(e);
	const floor = gentle ? 3 : 1;
	if (kg > 0) {
		if (min < lo && rir === 0) return { kg: Math.max(step, Math.min(kg - step, round(kg * 0.9, step))), reps: lo, note: `Lần trước hụt số lần dù đã hết sức. Giảm tạ để làm đủ ${lo} lần.` };
		if (min >= hi && (rir === null || rir >= floor)) return { kg: kg + step, reps: lo, note: `Lần trước đủ ${min} lần mỗi hiệp. Tăng ${step.toLocaleString('vi-VN')} kg, quay lại ${lo} lần.` };
		if (min >= lo && rir !== null && rir >= (gentle ? 5 : 4)) return { kg: kg + step, reps: lo, note: `Lần trước vẫn còn dư nhiều sức. Tăng ${step.toLocaleString('vi-VN')} kg.` };
	} else if (min >= hi + 8) return { kg: 0, reps: min, note: 'Bài này đã dễ với bạn. Đổi sang bài khó hơn hoặc hạ người chậm 3 giây.' };
	if (rir !== null && rir < floor) return { kg, reps: Math.max(1, min), note: gentle ? 'Lần trước hơi quá sức. Giữ nguyên và dừng sớm hơn.' : 'Lần trước đã sát mức kiệt sức. Giữ nguyên, cố làm gọn hơn.' };
	const reps = kg > 0 ? Math.min(hi, Math.max(lo, min + 1)) : Math.max(lo, min + 1);
	return { kg, reps, note: reps > min ? `Giữ mức tạ, thêm 1 lần so với lần trước (${min} lần).` : 'Giữ như lần trước.' };
}
export const isStale = (prog: Program, now: number) => now - prog.made > 42 * DAY;
/** Đổi kế hoạch giữa tuần: các buổi đã tập trong tuần vẫn được tính là xong. */
export function carryOver(history: Session[], old: Program | null, next: Program): Session[] {
	if (!old) return history;
	const from = weekStart(next.made);
	return history.map((s) => (s.made === old.made && s.at >= from && s.plan !== undefined && s.plan < next.days.length ? { ...s, made: next.made } : s));
}
