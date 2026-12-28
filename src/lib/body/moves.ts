import { fullPose, lerpPose, type FullPose, type LimbPose, type Pose } from './rig.ts';
import { MOTIONS, type At, type Bar, type Frame, type Motion, type Prop } from './motions.ts';
import { kitOf, type Kit } from './kit.ts';
import raw from '../data/moves.json' with { type: 'json' };
import missRaw from '../data/mistakes.json' with { type: 'json' };
import type { Exercise } from '#lib/data/exercises.ts';

/**
 * Động tác riêng của từng bài, soạn trong data/moves/*.json rồi gộp bằng `npm run build:exercises`.
 * Góc khớp chỉ ghi phần khác với mẫu chung; `zero` thì dựng từ tư thế đứng thẳng.
 */
export type Limb = 'handL' | 'handR' | 'footL' | 'footR';
/** `reach`: điểm mà lòng bàn tay hoặc bàn chân phải chạm; góc khớp được giải sẵn lúc gộp dữ liệu */
export type Goal = Pose & { reach?: Partial<Record<Limb, At>> };
export type Move = Partial<Pick<Motion, 'vi' | 'anchor' | 'y' | 'support' | 'cam' | 'cable' | 'delts' | 'backbar' | 'hold1' | 'props' | 'stretch'>> & {
	/** Mẫu chung đã đúng với bài này */
	ok?: 1;
	/** Lấy theo động tác riêng của bài khác, các trường còn lại ghi đè lên */
	like?: string;
	/** Mẫu chung làm nền, mặc định là mẫu của bài */
	base?: string;
	zero?: 1;
	/** Áp cho mọi khung, khung đầu, khung cuối */
	all?: Goal; a?: Goal; b?: Goal;
	/** Chuỗi nhiều khung [tư thế, giây tới khung kế, mức gắng sức]; mỗi khung chồng lên `all` */
	frames?: [Goal, number, number][];
	up?: number; down?: number;
	/** Góc khớp thay thế ở khung chính để tay chân không lún sàn, tính sẵn lúc gộp dữ liệu */
	set?: Record<number, Pick<Pose, 'l' | 'r'>>;
	/** Góc khớp giữa hai khung, tính sẵn lúc gộp dữ liệu; khoá là số thứ tự khung (xem hold.ts) */
	via?: Record<number, Pick<Pose, 'l' | 'r'>[]>;
	bar?: Bar | null; gear?: Exercise['g']; kit?: Partial<Record<keyof Kit, unknown>> | null;
};
export type Played = { motion: Motion; gear: Exercise['g']; kit: Kit | null };

const lay = (f: FullPose, d?: Pose): FullPose => {
	if (!d) return f;
	const { l, r, ...rest } = d, put = <T extends object>(o: T, ...src: object[]): T => { const n = { ...o } as Record<string, unknown>; for (const s of src) for (const [k, v] of Object.entries(s)) if (k in o) n[k] = v; return n as T; };
	const { L, R, ...trunk } = f;
	return { ...put(trunk, rest), L: put(L, rest, l ?? {}), R: put(R, rest, r ?? {}) };
};
export const join = (x?: Goal, y?: Goal): Goal | undefined => (x && y ? { ...x, ...y, ...(x.reach || y.reach ? { reach: { ...x.reach, ...y.reach } } : {}), ...(x.l || y.l ? { l: { ...x.l, ...y.l } as LimbPose } : {}), ...(x.r || y.r ? { r: { ...x.r, ...y.r } as LimbPose } : {}) } : (x ?? y));

export function resolveMove(id: string, all: Record<string, Move>, depth = 0): Move | undefined {
	const m = all[id];
	if (!m?.like) return m;
	const p = depth < 6 ? resolveMove(m.like, all, depth + 1) : undefined;
	if (!p) throw new Error(`${id}: like "${m.like}" không có động tác riêng`);
	const { like: _l, ...own } = m;
	return { ...p, ...own, all: join(p.all, m.all), a: join(p.a, m.a), b: join(p.b, m.b) };
}
function withVia(F: Frame[], { via = {}, set }: Move): Frame[] {
	if (set) F = F.map((f, i) => (set[i] ? { ...f, p: lay(f.p, set[i]) } : f));
	const out = F.map((f, i) => { const g = F[(i + 1) % F.length], v = via[i]; return v ? { ...f, via: v.map((d, k) => lay(lerpPose(f.p, g.p, (k + 1) / (v.length + 1)), d)) } : f; });
	// Bài lặp đi và về cùng một đường
	if (F.length === 4 && via[0] && !via[2] && JSON.stringify([F[0].p, F[1].p]) === JSON.stringify([F[3].p, F[2].p])) out[2] = { ...out[2], via: [...out[0].via!].reverse() };
	return out;
}
export function playMove(e: Pick<Exercise, 'id' | 'en' | 'q' | 'm' | 'g'>, v: Move | undefined): Played {
	const base = MOTIONS[v?.base ?? e.m];
	if (!base) throw new Error(`${e.id}: không có mẫu "${v?.base ?? e.m}"`);
	if (!v || v.ok) return { motion: v?.via || v?.set ? { ...base, frames: withVia(base.frames, v) } : base, gear: e.g, kit: kitOf(e) };
	const zero = fullPose();
	let frames: Frame[];
	if (v.frames) frames = v.frames.map(([p, d, f]) => ({ p: lay(lay(v.zero ? zero : base.frames[0].p, v.all), p), d, e: f }));
	else {
		const src: Frame[] = v.zero ? [{ p: zero, d: 1.1, e: 1 }, { p: zero, d: 0.35, e: 0.9 }, { p: zero, d: 1.6, e: 0.55 }, { p: zero, d: 0.2, e: 0.35 }] : base.frames;
		frames = src.map((f, i) => ({ p: lay(lay(f.p, v.all), src.length === 4 ? (i === 1 || i === 2 ? v.b : v.a) : i ? undefined : v.a), d: src.length === 4 && i === 0 ? (v.up ?? f.d) : src.length === 4 && i === 2 ? (v.down ?? f.d) : f.d, e: f.e }));
	}
	const pick = <K extends keyof Motion>(k: K) => ((v as Partial<Motion>)[k] !== undefined ? { [k]: (v as Partial<Motion>)[k] } : {});
	const motion: Motion = { ...base, ...(v.zero ? { anchor: 'feet' as const, y: 0, support: 'none' as const, backbar: undefined, stretch: undefined } : {}), ...pick('vi'), ...pick('anchor'), ...pick('y'), ...pick('support'), ...pick('cam'), ...pick('cable'), ...pick('delts'), ...pick('backbar'), ...pick('hold1'), ...pick('props'), ...pick('stretch'), ...(v.bar ? { bar: v.bar } : {}), frames, own: true };
	if (v.bar) motion.backbar = undefined;
	if (v.via || v.set) motion.frames = withVia(frames, v);
	let kit = v.kit === null ? null : kitOf(e);
	if (v.kit) { const k = Object.fromEntries(Object.entries({ ...kit, ...v.kit }).filter(([, x]) => x !== null && x !== false)) as Kit; kit = Object.keys(k).length ? k : null; }
	return { motion, gear: v.gear !== undefined ? v.gear : e.g, kit };
}

const MOVES = raw as unknown as Record<string, Move>, seen = new Map<string, Played>();
/** Động tác, dụng cụ và máy của đúng bài này */
export function played(e: Exercise): Played {
	let p = seen.get(e.id);
	if (!p) seen.set(e.id, (p = playMove(e, resolveMove(e.id, MOVES))));
	return p;
}
export type Mistake = { vi: string; why: string; fix: string; cam?: number; move: Move };
const MISTAKES = missRaw as unknown as Record<string, Mistake[]>, wrongSeen = new Map<string, Played>();
export const mistakesOf = (e: Exercise) => MISTAKES[e.id] ?? [];
/** Động tác lỗi thứ `i` của bài, đã giải sẵn */
export function wrongPlayed(e: Exercise, i: number): Played {
	const key = `${e.id}:${i}`;
	let p = wrongSeen.get(key);
	if (!p) {
		const w = mistakesOf(e)[i];
		if (!w) throw new Error(`${e.id}: không có lỗi ${i}`);
		wrongSeen.set(key, (p = playMove(e, w.move)));
	}
	return p;
}
export const motionOf = (e: Exercise) => played(e).motion;
export type { Prop };
