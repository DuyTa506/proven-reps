import * as THREE from 'three';
import { buildBones, palm, worldPoint, type FullPose } from './rig.ts';
import { duration, sample, type At, type Motion, type Prop, type V3 } from './motions.ts';
import { place } from './place.ts';
import { buildBase, type Gear } from './gear.ts';
import { buildProps } from './props.ts';
import { buildKit } from './machines.ts';
import type { Played } from './moves.ts';

/** Đo dụng cụ (dây, đệm, khung máy, thanh đòn) có đâm xuyên người không, trên cả quãng chuyển động */
const s = buildBones(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type Bit = { part: string; j: string; a: V3; b: V3; r: number };
const two = (part: string, j: string, a: V3, b: V3, r: number): Bit[] => (['L', 'R'] as const).map((sd) => { const f = (p: V3): V3 => [sd === 'L' ? p[0] : -p[0], p[1], p[2]]; return { part, j: `${j}.${sd}`, a: f(a), b: f(b), r }; });
/** Lõi từng đoạn cơ thể, nhỏ hơn da thịt thật nên tì sát vào thì không tính */
const BODY: Bit[] = [
	{ part: 'đầu', j: 'head', a: [0, 1.59, 0], b: [0, 1.66, 0], r: 0.06 }, { part: 'ngực', j: 'thorax', a: [-0.055, 1.34, -0.01], b: [0.055, 1.34, -0.01], r: 0.07 }, { part: 'ngực', j: 'thorax', a: [-0.05, 1.22, -0.005], b: [0.05, 1.22, -0.005], r: 0.07 },
	{ part: 'bụng', j: 'lumbar', a: [-0.05, 1.08, 0], b: [0.05, 1.08, 0], r: 0.065 }, { part: 'hông', j: 'pelvis', a: [-0.07, 0.95, -0.01], b: [0.07, 0.95, -0.01], r: 0.07 },
	...two('đùi', 'femur', [0.095, 0.84, 0], [0.083, 0.55, 0.005], 0.045), ...two('cẳng chân', 'tibia', [0.08, 0.43, -0.01], [0.078, 0.13, -0.01], 0.028), ...two('bàn chân', 'foot', [0.078, 0.045, -0.03], [0.083, 0.035, 0.12], 0.018),
	...two('bắp tay', 'humerus', [0.2, 1.36, 0], [0.21, 1.13, 0], 0.028), ...two('cẳng tay', 'ulna', [0.215, 1.06, 0], [0.235, 0.92, 0.02], 0.02)
];
const known = (j: string) => { try { return !!s.get(j); } catch { return false; } };
if (!known('lumbar')) for (const b of BODY) if (b.j === 'lumbar') b.j = 'pelvis';
export type Clash = { prop: string; part: string; v: number; at: number; share: number };

type Solid = { tag: string; m: THREE.Mesh; box: THREE.Box3; axis: number; ball: boolean };
const inv = new THREE.Matrix4(), q = V(), sc = V();
/** Khoảng cách từ một điểm tới mặt ngoài của khối, âm khi ở trong */
function dist(o: Solid, p: THREE.Vector3): number {
	q.copy(p).applyMatrix4(inv.copy(o.m.matrixWorld).invert()); sc.setFromMatrixScale(o.m.matrixWorld);
	const { min, max } = o.box, c = [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2], k = [sc.x, sc.y, sc.z], h = [max.x - min.x, max.y - min.y, max.z - min.z].map((w, i) => (w / 2) * k[i]), d = [q.x, q.y, q.z].map((v, i) => Math.abs(v - c[i]) * k[i]);
	if (o.ball) return Math.hypot(...d) - h[0];
	if (o.axis >= 0) { const [u, w] = [0, 1, 2].filter((i) => i !== o.axis), r = Math.hypot(d[u], d[w]) - h[u], l = d[o.axis] - h[o.axis]; return Math.min(Math.max(r, l), 0) + Math.hypot(Math.max(r, 0), Math.max(l, 0)); }
	const e = d.map((v, i) => v - h[i]); return Math.min(Math.max(...e), 0) + Math.hypot(...e.map((v) => Math.max(v, 0)));
}
type Rig = { solids: Solid[]; put: () => void };
type Make = (P: THREE.Group, piece: (g: THREE.BufferGeometry) => THREE.Group) => () => void;
function solid(tag: string, make: Make): Rig {
	const P = new THREE.Group(), solids: Solid[] = [], run = make(P, (g) => { const o = new THREE.Group(); o.add(new THREE.Mesh(g), new THREE.Object3D()); return o; });
	P.traverse((x) => {
		const o = x as THREE.Mesh; if (!o.isMesh || o.parent?.name === 'đai' || (o as THREE.InstancedMesh).isInstancedMesh || /Torus|Lathe/.test(o.geometry.type) || (o.geometry as THREE.CylinderGeometry).parameters?.openEnded) return;
		o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox!, w = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z], t = o.geometry.type; let axis = -1;
		if (/Cylinder|Capsule/.test(t)) { const e = [0, 1, 2].map((i) => { const [u, v] = [0, 1, 2].filter((k) => k !== i); return Math.abs(w[u] - w[v]); }); axis = e.indexOf(Math.min(...e)); }
		solids.push({ tag, m: o, box: b, axis, ball: /Sphere|Dodeca/.test(t) });
	});
	return { solids, put: () => { run(); P.updateMatrixWorld(true); } };
}
const gearOf = (pl: Played): Gear => (pl.kit?.bar || pl.motion.bar ? 'barbell' : pl.gear);
const spot = (m: Motion) => (i: number) => place(s, m.frames[i].p, m.anchor, m.y);
const base = (pl: Played) => solid(`mẫu/${pl.motion.support}/${gearOf(pl) ?? ''}`, (P, piece) => buildBase({ s, P, m: pl.motion, piece, at: spot(pl.motion) }, gearOf(pl), pl.kit));
/** Đai quấn quanh người thì ôm lấy người là đúng */
const belt = (p: Prop) => (p.t === 'cyl' && p.axis === 'y' && p.len < 0.16 && p.r > 0.12 && p.r < 0.26 || p.t === 'box' && p.size[1] < 0.16 && p.size[0] > 0.24 && p.size[0] < 0.46 && p.size[2] > 0.18 && p.size[2] < 0.4) && /^(pelvis|hips|chest|back)$/.test(typeof p.at === 'string' ? p.at : String(p.at[0])) && (typeof p.at === 'string' || Math.hypot(+(p.at[1] ?? 0), +(p.at[3] ?? 0)) < 0.08);
const propRig = (m: Motion, p: Prop, tag = '') => solid(tag, (P, piece) => buildProps({ s, P, m, piece, at: spot(m) }, [p]));
const kitRig = (pl: Played) => solid(`kit ${Object.keys(pl.kit!).join('+')}`, (P, piece) => buildKit({ s, P, m: pl.motion, piece, at: spot(pl.motion) }, pl.kit!));
type Dot = { part: string; p: THREE.Vector3; r: number };
/** Các điểm dọc lõi cơ thể ở tư thế hiện tại, bỏ đoạn cổ tay đang cầm nắm */
function dots(): Dot[] {
	const hands = [palm(s, 'L'), palm(s, 'R')], out: Dot[] = [], a = V(), b = V();
	for (const g of BODY) { worldPoint(s, g.j, g.a, a); worldPoint(s, g.j, g.b, b); for (let i = 0; i <= 6; i++) { const p = a.clone().lerp(b, i / 6); if (g.part !== 'cẳng tay' || hands.every((h) => h.distanceTo(p) >= 0.11)) out.push({ part: g.part, p, r: g.r }); } }
	return out;
}
const deep = (list: Solid[], d: Dot[]) => { let v = 0; for (const o of list) for (const x of d) v = Math.max(v, x.r - dist(o, x.p)); return v; };
const total = (list: Solid[], d: Dot[]) => list.reduce((n, o) => n + Math.max(0, deep([o], d) - 0.004), 0);
const SLIGHT = 0.012;
export function clashes(pl: Played, K = 16): Clash[] {
	const m = pl.motion, rigs = [base(pl), ...(m.props ?? []).flatMap((p, i) => (belt(p) ? [] : [propRig(m, p, `props[${i}] ${p.t}`)])), ...(pl.kit ? [kitRig(pl)] : [])];
	const T = duration(m), best = new Map<string, Clash & { n: number }>();
	for (let f = 0; f < K; f++) {
		place(s, sample(m, (f / K) * T).pose, m.anchor, m.y); for (const r of rigs) r.put();
		const d = dots(), seen = new Set<string>();
		for (const o of rigs.flatMap((r) => r.solids)) for (const x of d) {
			const v = x.r - dist(o, x.p); if (v < SLIGHT) continue;
			const id = `${o.tag}|${x.part}`, old = best.get(id);
			if (!old) best.set(id, { prop: o.tag, part: x.part, v, at: f / K, share: 0, n: 1 }); else { if (v > old.v) (old.v = v), (old.at = f / K); if (!seen.has(id)) old.n++; }
			seen.add(id);
		}
	}
	return [...best.values()].map(({ n, ...x }) => ({ ...x, v: Math.round(x.v * 1000) / 1000, share: Math.round((n / K) * 100) / 100 })).sort((x, y) => y.v - x.v);
}

const ARM = ['elev', 'plane', 'elbow', 'arot', 'pron', 'wrist'], LIM: Record<string, [number, number]> = { elev: [-60, 180], plane: [-60, 180], elbow: [0, 150], arot: [-100, 100], pron: [-10, 180], wrist: [-70, 70] };
type Arm = Record<string, number>;
/** Tạ đang cầm cắt vào người thì đưa tay ra vừa đủ. Trả về hàm sửa một tư thế, `null` nếu bài không cầm tạ bằng tay */
export function handClear(pl: Played): ((p: FullPose) => ('L' | 'R')[]) | null {
	const m = pl.motion, g = gearOf(pl); if (!g || !['barbell', 'dumbbell', 'kettlebell', 'ball'].includes(g) || m.backbar || (m.bar && m.bar !== 'hands') || m.anchor.startsWith('hands') || ['bar', 'dipbars'].includes(m.support)) return null;
	const joint = g === 'barbell' || g === 'ball' || m.hold1 === 'both', bare = solid('', (P, piece) => buildBase({ s, P, m: { ...m, support: 'none' }, piece, at: spot(m) }, g, pl.kit));
	return (p) => {
		const see = () => { place(s, p, m.anchor, m.y); bare.put(); return deep(bare.solids, dots()); };
		if (see() < SLIGHT) return [];
		const even = ARM.every((k) => Math.abs((p.L as unknown as Arm)[k] - (p.R as unknown as Arm)[k]) < 1.5) && !p.side && !p.twist;
		// Bài hai tay giống nhau thì sửa cả hai như nhau
		const at = [palm(s, 'L'), palm(s, 'R')], gap = at[0].clone().sub(at[1]), arms = joint || even ? [[p.L, p.R]] : [[p.L], [p.R]], was = structuredClone([p.L, p.R]);
		const cost = () => { see(); return 3 * total(bare.solids, dots()) + 0.35 * (palm(s, 'L').distanceTo(at[0]) + palm(s, 'R').distanceTo(at[1])) + (joint ? 1.5 * palm(s, 'L').sub(palm(s, 'R')).distanceTo(gap) : 0) + ARM.reduce((n, k) => n + (Math.abs((p.L as unknown as Arm)[k] - (was[0] as unknown as Arm)[k]) + Math.abs((p.R as unknown as Arm)[k] - (was[1] as unknown as Arm)[k])) * 1e-4, 0); };
		// Tạ hai tay hai quả: thử dang tay ra ngoài trước, giống người thật đứng xách tạ
		if (!joint) for (const [i, o] of ([p.L, p.R] as unknown as Arm[]).entries()) {
			const mine = () => { see(); return total(bare.solids, dots().filter((d) => (i ? d.p.x < 0 : d.p.x > 0) || p.yaw)); };
			if (Math.abs(o.elev) > 35 || mine() <= 0) continue;
			const v = [o.elev, o.plane], r = Math.PI / 180, x = o.elev * Math.cos(o.plane * r), y = Math.max(0, o.elev * Math.sin(o.plane * r)); let ok = false;
			for (let k = 2; k <= 22 && !ok; k += 2) { const e = Math.hypot(x, y + k), a = Math.atan2(y + k, x) / r; o.elev = e; o.plane = a; ok = mine() <= 0; }
			if (!ok) [o.elev, o.plane] = v;
		}
		let c = cost();
		// Đưa cả cánh tay ra ngoài hoặc ra trước
		const swing = (o: Arm, ahead: number, out: number) => { const r = Math.PI / 180, x = o.elev * Math.cos(o.plane * r) + ahead, y = o.elev * Math.sin(o.plane * r) + out; o.elev = Math.hypot(x, y); o.plane = Math.atan2(y, x) / r; if (o.plane < -60) (o.elev = -o.elev), (o.plane += 180); if (o.plane > 180) o.plane -= 360; };
		for (let step = 14; step > 0.3; step *= 0.6) for (let again = 0; again < 3; again++) {
			const old = c;
			for (const set of arms as unknown as Arm[][]) if (Math.abs(set[0].elev) < 70) for (const [x, y] of [[0, step], [0, -step], [step, 0], [-step, 0]]) { const v = set.map((o) => [o.elev, o.plane]); for (const o of set) swing(o, x, y); const e = cost(); if (e < c) c = e; else set.forEach((o, i) => ([o.elev, o.plane] = v[i])); }
			for (const set of arms as unknown as Arm[][]) for (const k of ARM) for (const d of [step, -step]) { const v = set.map((o) => o[k]); for (const o of set) o[k] = Math.min(LIM[k][1], Math.max(LIM[k][0], o[k] + d)); const e = cost(); if (e < c) c = e; else set.forEach((o, i) => (o[k] = v[i])); }
			if (old - c < 1e-4) break;
		}
		const sides = (['L', 'R'] as const).filter((sd, i) => ARM.some((k) => (p[sd] as unknown as Arm)[k] !== (was[i] as unknown as Arm)[k]));
		for (const sd of sides) for (const k of ARM) (p[sd] as unknown as Arm)[k] = Math.round((p[sd] as unknown as Arm)[k] * 10) / 10;
		return sides;
	};
}

const nudge = (a: At, d: V3): At => (typeof a === 'string' ? [a, ...d] : typeof a[0] === 'number' ? [a[0] + d[0], (a[1] as number) + d[1], (a[2] as number) + d[2]] : [a[0], (a[1] as number) + d[0], (a[2] as number) + d[1], (a[3] as number) + d[2]]).map((v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)) as At;
const DIRS: V3[] = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) { const l = Math.hypot(x, y, z); DIRS.push([x / l, y / l, z / l]); }
/** Đệm, bóng, ghế, dây cắt vào người thì dịch hoặc thu nhỏ vừa đủ. Trả về danh sách dụng cụ mới nếu có sửa */
export function settle(pl: Played, K = 14): Prop[] | null {
	const m = pl.motion; if (!m.props?.length) return null;
	const T = duration(m), poses = Array.from({ length: K }, (_, f) => sample(m, (f / K) * T).pose);
	const flesh = poses.map((p) => { place(s, p, m.anchor, m.y); return dots(); });
	const test = (p: Prop, stop = 9): number => { const r = propRig(m, p); let v = 0; for (let f = 0; f < K && v < stop; f++) { place(s, poses[f], m.anchor, m.y); r.put(); v = Math.max(v, deep(r.solids, flesh[f])); } return v; };
	let changed = false;
	const out = m.props.map((p): Prop => {
		if (p.t === 'stack' || belt(p)) return p;
		const v0 = test(p); if (v0 < SLIGHT) return p;
		const far = p.t === 'line' ? [0.04, 0.08, 0.13, 0.19, 0.26] : [0.02, 0.035, 0.05, 0.07, 0.09, 0.12], tries: { q: Prop; c: number }[] = [];
		for (const d of far) {
			if (p.t === 'line') { for (const e of ['from', 'to'] as const) { const spotty = typeof p[e] === 'string' || typeof p[e][0] === 'string'; for (const u of DIRS) if (!spotty || d <= 0.08) tries.push({ q: { ...p, [e]: nudge(p[e], u.map((k) => k * d) as V3) }, c: d * (spotty ? 1.6 : 1) }); } continue; }
			for (const u of DIRS) tries.push({ q: { ...p, at: nudge(p.at, u.map((k) => k * d) as V3) }, c: d * (u[1] ? 1.1 : 1) });
			if (p.t === 'box') for (const ax of [0, 1, 2]) for (const side of [-1, 1]) { const size = [...p.size] as V3; if (size[ax] < d + 0.04) continue; size[ax] = Math.round((size[ax] - d) * 1000) / 1000; const mv: V3 = [0, 0, 0]; mv[ax] = (side * d) / 2; tries.push({ q: { ...p, size, at: nudge(p.at, mv) }, c: d * 0.95 }); }
			else if (p.r > d * 2) tries.push({ q: { ...p, r: Math.round((p.r - d) * 1000) / 1000 }, c: d * 1.5 });
		}
		tries.sort((a, b) => a.c - b.c);
		let best: Prop = p, bv = v0;
		for (const { q } of tries) { const v = test(q, bv); if (v < bv - 0.004) (best = q), (bv = v); if (bv < SLIGHT) break; }
		if (best !== p) changed = true;
		return best;
	});
	return changed ? out : null;
}

/** Dây kéo cắt qua người thì đổi hướng ròng rọc vừa đủ; trả về hướng kéo mới */
export function settleCable(pl: Played, K = 12): V3 | null {
	const m = pl.motion; if (pl.kit?.line !== 'hands' || !m.cable) return null;
	const T = duration(m), poses = Array.from({ length: K }, (_, f) => sample(m, (f / K) * T).pose), flesh = poses.map((p) => { place(s, p, m.anchor, m.y); return dots(); });
	const test = (cable: V3, stop: number) => { const r = kitRig({ ...pl, motion: { ...m, cable }, kit: { line: 'hands', band: pl.kit!.band, rope: pl.kit!.rope } }); let v = 0; for (let f = 0; f < K && v < stop; f++) { place(s, poses[f], m.anchor, m.y); r.put(); v = Math.max(v, deep(r.solids, flesh[f])); } return v; };
	const d0 = V(...m.cable).normalize(); let best: V3 | null = null, bv = test(m.cable, 9); if (bv < SLIGHT) return null;
	const side = Math.abs(d0.x) > 0.5, tries: { d: THREE.Vector3; c: number }[] = [];
	for (const u of DIRS) for (const k of [0.12, 0.22, 0.35, 0.5]) { if (!side && u[0]) continue; const d = d0.clone().add(V(...u).multiplyScalar(k)).normalize(); if (side === Math.abs(d.x) > 0.5) tries.push({ d, c: d.angleTo(d0) }); }
	for (const { d } of tries.sort((a, b) => a.c - b.c)) { const q = d.toArray().map((x) => Math.round(x * 1000) / 1000) as V3, v = test(q, bv); if (v < bv - 0.004) (best = q), (bv = v); if (bv < SLIGHT) break; }
	return best;
}
