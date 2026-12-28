/** Kéo một điểm trên cơ thể tới chỗ mới: tìm góc khớp gần với tư thế hiện tại nhất, trong tầm vận động bình thường */
import { Vector3 } from 'three';
import { place } from './place.ts';
import { JOINT_INDEX, JOINTS, worldPoint, type FullPose, type Skel } from './rig.ts';

type V3 = [number, number, number];
type Side = 'L' | 'R';
type Limb = FullPose['L'];
type TrunkKey = Exclude<keyof FullPose, Side>;
/** Tầm vận động chủ động của người lớn, làm tròn (độ) */
export const RANGE = {
	flex: [-25, 80], side: [-30, 30], twist: [-35, 35], nflex: [-46, 48], nside: [-35, 35], ntwist: [-66, 66],
	elev: [-45, 178], plane: [-30, 120], arot: [-60, 70], elbow: [0, 145], shrug: [-5, 25], prot: [-24, 22], wrist: [-70, 75],
	hip: [-20, 120], habd: [-20, 45], hrot: [-40, 45], knee: [0, 135], ankle: [-42, 24]
} as const satisfies Partial<Record<TrunkKey | keyof Limb, readonly [number, number]>>;
export type Angle = keyof typeof RANGE;
/** Một góc được phép đổi khi kéo; `w` nhỏ thì khớp đó chỉ góp sức khi cần */
type Knob = { get: (p: FullPose) => number; set: (p: FullPose, v: number) => void; lo: number; hi: number; w: number };

const TRUNK = ['flex', 'side', 'twist', 'nflex', 'nside', 'ntwist'];
const knob = (k: Angle, w: number, sides: Side[]): Knob => {
	const [lo, hi] = RANGE[k];
	if (TRUNK.includes(k)) return { lo, hi, w, get: (p) => p[k as TrunkKey], set: (p, v) => { p[k as TrunkKey] = v; } };
	const key = k as keyof Limb;
	return { lo, hi, w, get: (p) => p[sides[0]][key], set: (p, v) => { for (const s of sides) p[s][key] = v; } };
};
/** Ngồi xổm xuống: hông, gối và thân cùng gập, bàn chân vẫn phẳng trên sàn */
const SQUAT: Knob = { lo: 0, hi: 1, w: 1, get: (p) => Math.min(1, p.L.knee / 118), set: (p, v) => { p.pitch = 32 * v; for (const s of ['L', 'R'] as const) { p[s].hip = 112 * v; p[s].knee = 118 * v; p[s].flat = 1; } } };

/** Kéo ở khớp nào thì những góc nào đổi */
export function knobsOf(joint: string, both: boolean): Knob[] {
	const [n, sd] = joint.split('.') as [string, Side | undefined], sides: Side[] = !sd ? ['L', 'R'] : both ? ['L', 'R'].sort((a) => (a === sd ? -1 : 1)) as Side[] : [sd];
	const K = (...a: [Angle, number][]) => a.filter(([k]) => !both || !['side', 'twist'].includes(k)).map(([k, w]) => knob(k, w, sides));
	switch (n) {
		case 'pelvis': return [SQUAT];
		case 'lum1': case 'lum2': case 'thorax': return K(['flex', 1], ['side', 1], ['twist', 0.6]);
		case 'neck1': case 'neck2': case 'head': return K(['nflex', 1], ['nside', 1], ['ntwist', 1], ['flex', 0.01], ['side', 0.01]);
		case 'clavicle': case 'scapula': return K(['shrug', 1], ['prot', 1]);
		case 'humerus': case 'ulna': return K(['elev', 1], ['plane', 1]);
		case 'radius': case 'hand': case 'finger1': case 'finger2': case 'thumb': return K(['elev', 1], ['plane', 1], ['arot', 0.7], ['elbow', 1.3], ['flex', 0.004], ['side', 0.004], ['twist', 0.006]);
		case 'femur': case 'patella': return K(['hip', 1], ['habd', 1]);
		case 'tibia': case 'foot': return K(['hip', 1], ['habd', 0.8], ['hrot', 0.35], ['knee', 1.2]);
		default: return K(['hip', 0.25], ['knee', 0.25], ['habd', 0.2], ['ankle', 1.5]);
	}
}

const clone = (p: FullPose): FullPose => ({ ...p, L: { ...p.L }, R: { ...p.R } });
/** Tay kéo ra sau chỉ đi được khi cánh tay ở gần mặt phẳng trước sau; dang ngang mà âm là xuyên vào thân */
const tidy = (p: FullPose) => { for (const s of ['L', 'R'] as const) p[s].elev = Math.max(p[s].elev, -45 * Math.max(0, Math.cos((p[s].plane * Math.PI) / 180)) ** 2 + 2); return p; };

/** Đưa đích ra khỏi thân mình để tay không xuyên qua bụng, ngực */
function outside(s: Skel, t: Vector3) {
	for (const [j, c, r] of [['thorax', [0, 1.26, -0.01], [0.185, 0.25, 0.15]], ['lum2', [0, 1.05, -0.005], [0.18, 0.2, 0.145]]] as [string, V3, V3][]) {
		const m = s.bones[JOINT_INDEX.get(j)!].matrixWorld, o = JOINTS[JOINT_INDEX.get(j)!].at, q = t.clone().applyMatrix4(m.clone().invert()).add(new Vector3(...o)).sub(new Vector3(...c)), d = Math.hypot(q.x / r[0], q.y / r[1], q.z / r[2]);
		if (d < 1 && d > 1e-4) t.copy(q.divideScalar(d).add(new Vector3(...c)).sub(new Vector3(...o)).applyMatrix4(m));
	}
	return t;
}

/** `at`: điểm nắm theo toạ độ tư thế gốc, gắn vào `joint`. Trả về tư thế mới. */
export function reach(s: Skel, from: FullPose, joint: string, at: V3, target: Vector3, both = false, rounds = 10): FullPose {
	const K = knobsOf(joint, both), arm = /^(radius|hand|finger|thumb)/.test(joint); let p = clone(from);
	const see = (q: FullPose) => { place(s, q, 'stand', 0); return worldPoint(s, joint, at); };
	if (joint === 'pelvis') {
		// Chỉ có một đường đi nên dò thẳng mức ngồi có độ cao khớp với tay kéo
		let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const v = (lo + hi) / 2; SQUAT.set(p, v); if (see(p).y > target.y) lo = v; else hi = v; }
		SQUAT.set(p, lo < 0.01 ? 0 : (lo + hi) / 2); place(s, p, 'stand', 0); return p;
	}
	let now = see(p); const goal = arm ? outside(s, target.clone()) : target;
	let best = now.distanceTo(goal);
	for (let it = 0; it < rounds && best > 0.002; it++) {
		const e = goal.clone().sub(now); if (e.length() > 0.12) e.setLength(0.12);
		const J = K.map((k) => { const v = k.get(p), h = k.hi === 1 ? 0.01 : 1, d = v + h > k.hi ? -h : h, q = clone(p); k.set(q, v + d); return see(q).sub(now).divideScalar(d).multiplyScalar(k.hi === 1 ? 1 / 60 : 1); });
		// (J W Jᵀ + λ) x = e, rồi góc đổi = W Jᵀ x
		const A = [0, 1, 2].map((a) => [0, 1, 2].map((b) => J.reduce((c, v, i) => c + K[i].w * v.getComponent(a) * v.getComponent(b), a === b ? 4e-6 : 0)));
		const det = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), D = det(A), x = [0, 1, 2].map((c) => det(A.map((r, i) => r.map((v, j) => (j === c ? e.getComponent(i) : v)))) / D);
		const step = J.map((v, i) => K[i].w * (v.x * x[0] + v.y * x[1] + v.z * x[2])), big = Math.max(1, ...step.map((v) => Math.abs(v) / 18));
		let ok = false;
		for (let k = 1; k > 0.1; k /= 2) {
			const q = clone(p); K.forEach((n, i) => n.set(q, Math.min(n.hi, Math.max(n.lo, n.get(p) + (step[i] / big) * k * (n.hi === 1 ? 1 / 60 : 1))))); tidy(q);
			const w = see(q), d = w.distanceTo(goal); if (d < best - 1e-5) { p = q; now = w; best = d; ok = true; break; }
		}
		if (!ok) break;
	}
	place(s, p, 'stand', 0);
	return p;
}

/** Cử động nào trong danh sách khớp ứng với góc vừa đổi */
const MOVES: [Angle, string, string][] = [['elbow', 'khuyu-gap', 'khuyu-duoi'], ['arot', 'vai-xoay-trong', 'vai-xoay-ngoai'], ['shrug', 'ba-nang', ''], ['prot', 'ba-dang', 'ba-khep'], ['hip', 'hong-gap', 'hong-duoi'], ['habd', 'hong-dang', 'hong-khep'], ['hrot', 'hong-xoay', ''], ['knee', 'goi-gap', 'goi-duoi'], ['ankle', 'chan-gap', 'chan-nhon'], ['flex', 'song-gap', 'song-duoi'], ['nflex', 'co-gap', 'co-ngua']];
/** Các cử động đã làm từ `a` tới `b`, lớn nhất đứng trước */
export function movesBetween(a: FullPose, b: FullPose): { id: string; deg: number }[] {
	const out = new Map<string, number>(), add = (id: string, d: number) => { if (id && d >= 5) out.set(id, Math.max(out.get(id) ?? 0, Math.round(d))); };
	for (const [k, up, down] of MOVES) for (const s of ['L', 'R'] as const) { const d = TRUNK.includes(k) ? b[k as TrunkKey] - a[k as TrunkKey] : b[s][k as keyof Limb] - a[s][k as keyof Limb]; add(d > 0 ? up : down, Math.abs(d)); }
	add('song-nghieng', Math.abs(b.side - a.side)); add('song-xoay', Math.abs(b.twist - a.twist)); add('co-xoay', Math.abs(b.ntwist - a.ntwist));
	for (const s of ['L', 'R'] as const) {
		const x = a[s], y = b[s], d = y.elev - x.elev, front = y.plane < 45;
		if (y.elev < 0 || x.elev < 0) add(d > 0 ? 'vai-gap' : 'vai-duoi', Math.abs(d)); else if (d > 0) add(front ? 'vai-gap' : 'vai-dang', d); else add('vai-khep', -d);
		if (Math.min(x.elev, y.elev) > 50 && y.plane < x.plane) add('vai-ngang', x.plane - y.plane);
	}
	return [...out].map(([id, deg]) => ({ id, deg })).sort((x, y) => y.deg - x.deg);
}
const SAY: [Angle, string, string][] = [['elev', 'Vai nâng', 'Vai đưa ra sau'], ['elbow', 'Khuỷu gập', ''], ['hip', 'Hông gập', 'Hông duỗi ra sau'], ['habd', 'Đùi dạng', 'Đùi khép'], ['knee', 'Gối gập', ''], ['ankle', 'Mũi chân kéo lên', 'Nhón gót'], ['flex', 'Lưng cúi', 'Lưng ưỡn'], ['side', 'Thân nghiêng trái', 'Thân nghiêng phải'], ['twist', 'Thân xoay trái', 'Thân xoay phải'], ['nflex', 'Cổ cúi', 'Cổ ngửa'], ['ntwist', 'Đầu quay trái', 'Đầu quay phải']];
/** Đọc góc các khớp đang lệch khỏi dáng đứng */
export function describe(p: FullPose): { vi: string; deg: number }[] {
	const out: { vi: string; deg: number }[] = [];
	for (const [k, up, down] of SAY) {
		if (TRUNK.includes(k)) { const v = Math.round(p[k as TrunkKey]); if (Math.abs(v) >= 4) out.push({ vi: v > 0 ? up : down, deg: Math.abs(v) }); continue; }
		const L = Math.round(p.L[k as keyof Limb]), R = Math.round(p.R[k as keyof Limb]), min = k === 'elev' || k === 'elbow' ? 12 : 4, say = (v: number, tail: string) => { const t = v > 0 ? up : down; if (t && Math.abs(v) >= min) out.push({ vi: t + tail, deg: Math.abs(v) }); };
		if (Math.abs(L - R) < 2) say(L, ' hai bên'); else { say(L, ' trái'); say(R, ' phải'); }
	}
	return out;
}
