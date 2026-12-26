import { Matrix4, Vector3 } from 'three';
import { buildBones, lerpPose, lowest, palm, solePoints, worldPoint, type FullPose, type Skel } from './rig.ts';
import { duration, sample, type Motion } from './motions.ts';
import type { Played } from './moves.ts';
import { place } from './place.ts';
import { handClear } from './clash.ts';

/** Giữ tay chân bám đúng chỗ suốt cả động tác, không chỉ ở tư thế đầu và cuối. */
type Tip = 'handL' | 'handR' | 'footL' | 'footR';
const TIPS: Tip[] = ['footL', 'footR', 'handL', 'handR'];
const s = buildBones(), inv = new Matrix4();
const tip = (k: Tip) => { const sd = k.at(-1) as 'L' | 'R'; if (k[0] === 'h') return palm(s, sd); const [a, b] = solePoints(s, sd); return a.add(b).multiplyScalar(0.5); };
/** Những thứ tay chân có thể bám vào; `bar` là tay kia (cầm chung một thanh) */
const HOLDS = ['world', 'bar', 'head', 'thorax', 'pelvis', 'femur.L', 'femur.R', 'tibia.L', 'tibia.R', 'foot.L', 'foot.R'] as const;
type Hold = (typeof HOLDS)[number];
const own = (k: Tip, h: Hold) => k[0] === 'f' && h !== 'world' && h.endsWith(k.at(-1)!) || (k[0] === 'f' && (h === 'bar' || h === 'pelvis'));
const local = (k: Tip, h: Hold): Vector3 => {
	const p = tip(k);
	if (h === 'world') return p;
	if (h === 'bar') return p.set(p.distanceTo(tip(k === 'handL' ? 'handR' : 'handL')), 0, 0);
	return p.applyMatrix4(inv.copy(s.get(h).matrixWorld).invert());
};
/** Số tư thế chèn giữa hai khung */
export const VIA = 7;
const SAME = 0.04, OFF = 0.025, STEPS = Array.from({ length: VIA }, (_, i) => (i + 1) / (VIA + 1));
export type Slip = { limb: Tip; hold: Hold; off: number; a: Vector3; b: Vector3 };
type Play = Played;
const close = (x: FullPose, y: FullPose) => (['elev', 'plane', 'elbow'] as const).every((k) => Math.abs(x.L[k] - x.R[k]) < 6 && Math.abs(y.L[k] - y.R[k]) < 6);
/** Hai tay cầm chung một vật cứng */
const shared = ({ motion: m, gear, kit }: Play) => (gear === 'barbell' && (!m.bar || m.bar === 'hands') && !m.backbar) || gear === 'ball' || m.hold1 === 'both' || !!kit?.held || !!kit?.trap || !!kit?.smith && !m.backbar;

/** Chỗ bám giống nhau ở hai đầu quãng mà giữa quãng lại rời ra */
export function slips(pl: Play, A: FullPose, B: FullPose, via?: FullPose[]): Slip[] {
	const m = pl.motion, at = (p: FullPose) => { place(s, p, m.anchor, m.y); return Object.fromEntries(TIPS.map((k) => [k, Object.fromEntries(HOLDS.filter((h) => !own(k, h)).map((h) => [h, local(k, h)]))])) as Record<Tip, Record<Hold, Vector3>>; };
	const a = at(A), b = at(B), mids = STEPS.map((t, i) => at(via?.[i] ?? lerpPose(A, B, t))), out: Slip[] = [], both = shared(pl), even = close(A, B);
	for (const limb of TIPS) {
		const c = HOLDS.filter((h) => a[limb][h] && a[limb][h].distanceTo(b[limb][h]) < SAME).map((hold) => ({ limb, hold, a: a[limb][hold], b: b[limb][hold], off: Math.max(...mids.map((q, i) => q[limb][hold].distanceTo(a[limb][hold].clone().lerp(b[limb][hold], STEPS[i])))) }));
		if (!c.length) continue;
		// Cầm chung thanh đòn thì khoảng cách hai tay phải giữ nguyên, dù tay có bám thêm chỗ nào
		const bar = c.find((x) => x.hold === 'bar');
		if (bar && both && !c.some((x) => x.hold === 'world')) { if (bar.off > OFF) out.push(bar); continue; }
		const rest = c.filter((x) => x !== bar || even);
		if (!rest.length || Math.min(...rest.map((x) => x.off)) <= OFF) continue;
		// Hai tay rời nhau, mỗi tay một quả tạ: chỉ sửa khi đường đi bị phình ra rõ rệt
		if (rest[0] === bar && (bar.off < 0.12 || (via && pl.motion.hold1 !== 'both' && ['dumbbell', 'kettlebell'].includes(pl.gear ?? '')))) continue;
		out.push(rest[0]);
	}
	return out;
}

const RANGE: Record<string, [number, number]> = { elev: [-60, 180], plane: [-60, 180], elbow: [0, 150], arot: [-100, 100], hip: [-35, 140], habd: [-35, 85], knee: [0, 148], hrot: [-45, 80] };
const ARM = ['elev', 'plane', 'elbow', 'arot'], LEG = ['hip', 'habd', 'knee', 'hrot'], TWIN = [...ARM, ...LEG, 'prot', 'shrug'];
const mirror = (p: FullPose) => !p.side && !p.twist && !p.roll && !p.yaw && TWIN.every((k) => Math.abs((p.L as unknown as Record<string, number>)[k] - (p.R as unknown as Record<string, number>)[k]) < 1.5);
/** Khối lượng từng đoạn cơ thể (de Leva 1996, làm tròn), để tính trọng tâm */
const MASS: [string, number, number, number, number][] = [['head', 0, 1.62, 0.01, 0.07], ['thorax', 0, 1.27, 0, 0.3], ['pelvis', 0, 0.98, 0, 0.14], ...(['L', 'R'] as const).flatMap((sd): [string, number, number, number, number][] => { const x = sd === 'L' ? 1 : -1; return [[`femur.${sd}`, 0.09 * x, 0.72, 0, 0.14], [`tibia.${sd}`, 0.08 * x, 0.3, 0, 0.045], [`foot.${sd}`, 0.08 * x, 0.03, 0.05, 0.012], [`humerus.${sd}`, 0.2 * x, 1.25, 0, 0.028], [`ulna.${sd}`, 0.23 * x, 0.97, 0, 0.02]]; })];
const v0 = new Vector3();
const heart = (): Vector3 => { const c = new Vector3(); let w = 0; for (const [j, x, y, z, k] of MASS) { c.addScaledVector(worldPoint(s, j, [x, y, z], v0), k); w += k; } return c.multiplyScalar(1 / w); };
const STAND = new Set(['feet', 'footL', 'ground']);
/** Tính các tư thế giữa hai khung để những chỗ bám trong `list` không rời ra */
export function solveVia(m: Motion, A: FullPose, B: FullPose, list: Slip[]): FullPose[] {
	const out: FullPose[] = [], shift: Record<string, number[]> = {};
	place(s, A, m.anchor, m.y); const dA = palm(s, 'L').sub(palm(s, 'R')); place(s, B, m.anchor, m.y); const dB = palm(s, 'L').sub(palm(s, 'R'));
	// Hai bên đối xứng thì giải chung một bộ góc, nếu không bên này sửa sẽ đẩy bên kia lệch đi
	const even = mirror(A) && mirror(B), twin = (x: Slip) => (even ? list.find((y) => y !== x && y.hold === x.hold && y.limb.slice(0, 4) === x.limb.slice(0, 4)) : undefined), todo = list.filter((x) => !(x.limb.endsWith('R') && twin(x)));
	for (const t of STEPS) {
		const p = lerpPose(A, B, t); place(s, p, m.anchor, m.y);
		const hips = s.get('pelvis').position.clone(), stand = STAND.has(m.anchor);
		const mid = palm(s, 'L').add(palm(s, 'R')).multiplyScalar(0.5), gap = dA.clone().normalize().lerp(dB.clone().normalize(), t).normalize().multiplyScalar(dA.length() + (dB.length() - dA.length()) * t);
		const goal = new Vector3(), aim = (x: Slip) => { goal.copy(x.a).lerp(x.b, t); return x.hold === 'world' ? goal : x.hold === 'bar' ? goal.copy(mid).addScaledVector(gap, x.limb === 'handL' ? 0.5 : -0.5) : goal.applyMatrix4(s.get(x.hold).matrixWorld); };
		const work = todo.map((x) => { const pair = twin(x), o2 = pair ? (p.R as unknown as Record<string, number>) : null, o = p[x.limb.at(-1) as 'L' | 'R'] as unknown as Record<string, number>, keys = x.limb[0] === 'h' ? ARM : LEG, base = keys.map((k) => o[k]), was = shift[x.limb] ?? keys.map(() => 0); keys.forEach((k, i) => (o[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], base[i] + was[i])))); if (o2) keys.forEach((k) => (o2[k] = o[k])); return { x, pair, o, o2, keys, base, near: keys.map((k) => o[k]) }; });
		for (let round = 0; round < 3; round++) for (const { x, pair, o, o2, keys, near } of work) {
			const cost = () => { if (o2) for (const k of keys) o2[k] = o[k]; place(s, p, m.anchor, m.y); return tip(x.limb).distanceTo(aim(x)) + (pair ? tip(pair.limb).distanceTo(aim(pair)) : 0) + (stand && x.limb[0] === 'f' ? 0.3 * Math.max(0, s.get('pelvis').position.distanceTo(hips) - 0.01) : 0) + keys.reduce((n, k, i) => n + Math.abs(o[k] - near[i]) * 6e-5, 0); };
			let c = cost();
			for (let step = 12; step > 0.15; step *= 0.6) for (let again = 0; again < 4; again++) {
				const old = c;
				for (const k of keys) for (const d of [step, -step]) { const v = o[k]; o[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], v + d)); const n = cost(); if (n < c) c = n; else o[k] = v; }
				if (old - c < 1e-4) break;
			}
		}
		for (const { x, o, o2, keys, base } of work) { shift[x.limb] = keys.map((k, i) => o[k] - base[i]); keys.forEach((k) => { o[k] = Math.round(o[k] * 10) / 10; if (o2) o2[k] = o[k]; }); }
		out.push(p);
	}
	return out;
}
const legLow = (sd: 'L' | 'R') => Math.min(...solePoints(s, sd).map((q) => q.y));
const armLow = (sd: 'L' | 'R', room: number) => Math.min(palm(s, sd).y - 0.012 - room, s.get(`ulna.${sd}`).getWorldPosition(v0).y - 0.03);
/** Tay chân lún xuống sàn thì gập lại vừa đủ để nằm trên sàn; trả về tên các chi đã sửa */
export function unsink(m: Motion, p: FullPose, room = 0): Tip[] {
	const done: Tip[] = [];
	for (const limb of TIPS) {
		const sd = limb.at(-1) as 'L' | 'R', arm = limb[0] === 'h';
		if (arm ? m.anchor.startsWith('hands') : m.anchor === 'feet' || m.anchor === 'ground' || (m.anchor === 'footL' && sd === 'L')) continue;
		const low = () => { place(s, p, m.anchor, m.y); return arm ? armLow(sd, room) : legLow(sd); };
		if (low() > -0.012) continue;
		const o = p[sd] as unknown as Record<string, number>, keys = arm ? ARM : LEG, base = keys.map((k) => o[k]), at = tip(limb), cost = () => { const l = low(), q = tip(limb); return Math.max(0, -l) * 3 + 0.3 * Math.hypot(q.x - at.x, q.z - at.z) + keys.reduce((n, k, i) => n + Math.abs(o[k] - base[i]) * 1.5e-4, 0); };
		let c = cost();
		for (let step = 16; step > 0.15; step *= 0.6) for (let again = 0; again < 4; again++) { const old = c; for (const k of keys) for (const d of [step, -step]) { const v = o[k]; o[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], v + d)); const n = cost(); if (n < c) c = n; else o[k] = v; } if (old - c < 1e-4) break; }
		for (const k of keys) o[k] = Math.round(o[k] * 10) / 10;
		done.push(limb);
	}
	return done;
}
const alone = ({ motion: m, gear, kit }: Play) => STAND.has(m.anchor) && (!m.support || m.support === 'none') && !['cable', 'band'].includes(gear ?? '') && !m.props?.length && !kit;
/** Đứng hai chân song song mà trọng tâm lọt ra ngoài bàn chân thì xoay cả hai chân quanh cổ chân, thân giữ nguyên */
export function poise(pl: Play, p: FullPose): boolean {
	const m = pl.motion; if (m.anchor !== 'feet' || !alone(pl) || p.lift > 0.02) return false;
	const off = () => { place(s, p, m.anchor, m.y); const z = [...solePoints(s, 'L').slice(0, 3), ...solePoints(s, 'R').slice(0, 3)].map((q) => q.z), h = heart().z; return Math.max(Math.min(...z) + 0.03 - h, h - Math.max(...z) + 0.03); };
	place(s, p, m.anchor, m.y); const L = solePoints(s, 'L'), R = solePoints(s, 'R'); if (Math.abs(L[0].z - R[0].z) > 0.15 || Math.abs(L[0].y - R[0].y) > 0.04 || Math.max(L[0].y, R[0].y) > 0.1) return false;
	if (off() <= 0) return false;
	const l = p.L.hip, r = p.R.hip, first = off(); let best = 0, bv = first;
	for (let d = 1; d <= 18 && bv > 0; d++) for (const k of [d, -d]) { p.L.hip = l + k; p.R.hip = r + k; const v = off(); if (v < bv - 1e-4) (bv = v), (best = k); if (bv <= 0) break; }
	p.L.hip = l + best; p.R.hip = r + best; return best !== 0;
}
/** Phần góc khớp đã sửa, để ghi gọn vào dữ liệu */
type Part = { l?: Record<string, number>; r?: Record<string, number> };
export type Via = Record<number, Part[]>;
const HAND = [...ARM, 'pron', 'wrist'];
const part = (p: FullPose, limbs: Tip[]): Part => { const o: Part = {}; for (const x of limbs) { const sd = x.at(-1) as 'L' | 'R', d = (o[sd === 'L' ? 'l' : 'r'] ??= {}); for (const k of x[0] === 'h' ? HAND : LEG) d[k] = (p[sd] as unknown as Record<string, number>)[k]; } return o; };
const same = (a: FullPose, b: FullPose) => JSON.stringify(a) === JSON.stringify(b), copy = (p: FullPose): FullPose => ({ ...p, L: { ...p.L }, R: { ...p.R } });
const roomOf = (pl: Play) => (pl.gear === 'dumbbell' && !pl.kit?.held ? 0.05 : 0);
/** Khung chính có tay chân lún sàn: góc khớp thay thế */
export function setOf(pl: Play): Record<number, Part> | undefined {
	const out: Record<number, Part> = {}, clear = handClear(pl);
	pl.motion.frames.forEach((f, i) => { const p = copy(f.p), done: Tip[] = poise(pl, p) ? ['footL', 'footR'] : []; done.push(...unsink(pl.motion, p, roomOf(pl))); for (const sd of clear?.(p) ?? []) done.push(`hand${sd}`); if (done.length) out[i] = part(p, [...new Set(done)]); });
	return Object.keys(out).length ? out : undefined;
}
export function viaOf(pl: Play): Via | undefined {
	const F = pl.motion.frames, out: Via = {}, clear = handClear(pl);
	F.forEach((f, i) => {
		const g = F[(i + 1) % F.length].p; if (same(f.p, g)) return;
		if (i >= 2 && F.length === 4 && same(F[0].p, g) && same(F[1].p, f.p)) return;
		const list = slips(pl, f.p, g), path = list.length ? solveVia(pl.motion, f.p, g, list) : STEPS.map((t) => copy(lerpPose(f.p, g, t)));
		const sunk = new Set<Tip>(); for (const p of path) { if (poise(pl, p)) sunk.add('footL').add('footR'); for (const x of unsink(pl.motion, p, roomOf(pl))) sunk.add(x); for (const sd of clear?.(p) ?? []) sunk.add(`hand${sd}`); }
		const limbs = [...new Set([...list.map((x) => x.limb), ...sunk])]; if (limbs.length) out[i] = path.map((p) => part(p, limbs));
	});
	return Object.keys(out).length ? out : undefined;
}

const ELL: [string, number, number, number, number, number, number][] = [['thorax', 0, 1.27, -0.01, 0.125, 0.17, 0.085], ['pelvis', 0, 0.95, -0.02, 0.13, 0.1, 0.08], ['head', 0, 1.61, 0.005, 0.065, 0.1, 0.085]];
/** Phần cẳng tay hoặc bàn tay lún vào thân, 0 = không chạm, 1 = vào tới tâm */
function inside(sk: Skel): number {
	let worst = 0;
	for (const sd of ['L', 'R'] as const) {
		const e = sk.get(`ulna.${sd}`).getWorldPosition(new Vector3()), h = palm(sk, sd);
		for (let i = 0; i <= 4; i++) for (const [j, x, y, z, rx, ry, rz] of ELL) {
			const c = worldPoint(sk, j, [x, y, z]), q = e.clone().lerp(h, i / 4).sub(c).applyQuaternion(sk.get(j).getWorldQuaternion(sk.bones[0].quaternion.clone()).invert());
			worst = Math.max(worst, 1 - Math.hypot(q.x / rx, q.y / ry, q.z / rz));
		}
	}
	return worst;
}
export type Fault = { k: 'rời tay' | 'lệch thanh' | 'trượt chân' | 'lún sàn' | 'xuyên thân' | 'lơ lửng' | 'quá nhanh' | 'gập ngược' | 'đổ người'; v: number; at: string };
export function audit(pl: Play): Fault[] {
	const m = pl.motion;
	const out: Fault[] = [], F = m.frames, n = F.length, r = (x: number) => Math.round(x * 100) / 100;
	F.forEach((f, i) => { const g = F[(i + 1) % n]; if (JSON.stringify(f.p) !== JSON.stringify(g.p)) for (const x of slips(pl, f.p, g.p, f.via)) out.push({ k: x.limb[0] === 'h' ? 'rời tay' : 'trượt chân', v: r(x.off), at: `${i}→${(i + 1) % n} ${x.limb} khỏi ${x.hold}` }); });
	const T = duration(m), K = 48; let low = 9, lowT = 0, cut = 0, cutT = 0, fast = 0, fastT = 0, air = 9; let tip0 = 0, tipT = 0; let was: Vector3[] | null = null;
	const free = alone(pl);
	for (let i = 0; i <= K; i++) {
		const t = (i / K) * T, p = sample(m, t % T).pose; place(s, p, m.anchor, m.y);
		const l = lowest(s); if (l < low) (low = l), (lowT = i / K); air = Math.min(air, l);
		if (free) {
			// Đứng yên trên sàn thì trọng tâm phải nằm trong vùng hai bàn chân (nới 6 cm)
			const q = [...solePoints(s, 'L').slice(0, 3), ...solePoints(s, 'R').slice(0, 3), palm(s, 'L'), palm(s, 'R'), ...(['L', 'R'] as const).map((sd) => solePoints(s, sd)[3])].filter((x) => x.y < 0.09), h = heart();
			if (q.length) { const d = Math.max(Math.min(...q.map((x) => x.z)) - h.z, h.z - Math.max(...q.map((x) => x.z)), Math.min(...q.map((x) => x.x)) - h.x, h.x - Math.max(...q.map((x) => x.x))); if (d > tip0) (tip0 = d), (tipT = i / K); }
		}
		const c = inside(s); if (c > cut) (cut = c), (cutT = i / K);
		const now = TIPS.map(tip); if (was) for (let j = 0; j < 4; j++) { const v = now[j].distanceTo(was[j]) / (T / K); if (v > fast) (fast = v), (fastT = i / K); } was = now;
	}
	if (pl.gear === 'barbell' && (!m.bar || m.bar === 'hands') && !m.backbar && !['bar', 'dipbars'].includes(m.support)) { let v = 0, vt = 0; for (let i = 0; i < K; i++) { place(s, sample(m, (i / K) * T).pose, m.anchor, m.y); const d = palm(s, 'L').sub(palm(s, 'R')), q = Math.hypot(d.y, d.z) / 2; if (q > v) (v = q), (vt = i / K); } if (v > 0.05) out.push({ k: 'lệch thanh', v: r(v), at: vt.toFixed(2) }); }
	if (tip0 > 0.06) out.push({ k: 'đổ người', v: r(tip0), at: tipT.toFixed(2) });
	if (low < -0.035) out.push({ k: 'lún sàn', v: r(low), at: lowT.toFixed(2) });
	if (cut > 0.3) out.push({ k: 'xuyên thân', v: r(cut), at: cutT.toFixed(2) });
	if (air > 0.06 && m.anchor !== 'hands' && (!m.support || m.support === 'none') && !m.props?.length) out.push({ k: 'lơ lửng', v: r(air), at: '' });
	if (m.hold1 === 'both') { const w = Math.max(...F.map((f) => { place(s, f.p, m.anchor, m.y); return palm(s, 'L').distanceTo(palm(s, 'R')); })); if (w > 0.4) out.push({ k: 'rời tay', v: r(w), at: 'hai tay chung một quả tạ mà cách xa nhau' }); }
	if (fast > 6) out.push({ k: 'quá nhanh', v: r(fast), at: fastT.toFixed(2) });
	for (const f of m.frames.flatMap((f) => [{ p: f.p }, ...(f.via ?? []).map((p) => ({ p }))])) for (const sd of ['L', 'R'] as const) { const q = f.p[sd]; if (q.knee < -4 || q.knee > 150 || q.elbow < -4 || q.elbow > 152 || q.hip - 0 < -45 || q.hip > 150) { out.push({ k: 'gập ngược', v: r(q.knee < -4 || q.knee > 150 ? q.knee : q.elbow < -4 || q.elbow > 152 ? q.elbow : q.hip), at: sd }); break; } }
	return out;
}
/** Trọng tâm lệch trước (+) hay sau (−) bàn chân nhiều nhất bao nhiêu mét, và ở lúc nào */
export function leanOf(pl: Play, K = 24): [number, number] {
	const m = pl.motion, T = duration(m); let v = 0, at = 0;
	for (let i = 0; i < K; i++) { place(s, sample(m, (i / K) * T).pose, m.anchor, m.y); const z = [...solePoints(s, 'L').slice(0, 3), ...solePoints(s, 'R').slice(0, 3)].map((q) => q.z), h = heart().z, d = h > Math.max(...z) ? h - Math.max(...z) : Math.min(0, h - Math.min(...z)); if (Math.abs(d) > Math.abs(v)) (v = d), (at = i / K); }
	return [Math.round(v * 100) / 100, Math.round(at * 100) / 100];
}
