import * as THREE from 'three';
import { palm, solePoints, worldPoint, type Skel } from './rig.ts';
import type { At, Motion, Prop, Spot } from './motions.ts';

const INK = '#1d2b3a', FILL: Record<string, string> = { ink: INK, steel: '#c9d0bd', paper: '#eef0dc', pad: '#d9c27a', red: '#d5301f' };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1), rad = THREE.MathUtils.degToRad;
const TRUNK: Record<string, [string, number, number, number]> = { pelvis: ['pelvis', 0, 0.93, 0], hips: ['pelvis', 0, 0.96, 0.13], chest: ['thorax', 0, 1.3, 0.12], front: ['thorax', 0, 1.42, 0.13], back: ['thorax', 0, 1.43, -0.115], neck: ['neck2', 0, 1.5, 0], head: ['head', 0, 1.62, 0] };
const LIMB: Record<string, [string, number, number, number]> = { ankle: ['tibia', 0.078, 0.12, 0], knee: ['tibia', 0.079, 0.487, 0.03], hip: ['femur', 0.09, 0.9, 0], elbow: ['ulna', 0.21, 1.089, -0.008], shoulder: ['humerus', 0.2, 1.4, 0] };
const PLURAL: Record<string, string> = { hands: 'hand', feet: 'foot', ankles: 'ankle', knees: 'knee', elbows: 'elbow' };

export function spotOf(s: Skel, n: string, out = V()): THREE.Vector3 {
	if (TRUNK[n]) { const [j, ...p] = TRUNK[n]; return worldPoint(s, j, p, out); }
	if (PLURAL[n]) return out.copy(spotOf(s, PLURAL[n] + 'L')).add(spotOf(s, PLURAL[n] + 'R')).multiplyScalar(0.5);
	const sd = n.at(-1) as 'L' | 'R', k = n.slice(0, -1);
	if (k === 'hand') return out.copy(palm(s, sd));
	if (k === 'foot') { const q = solePoints(s, sd); return out.copy(q[0]).add(q[1]).multiplyScalar(0.5); }
	if (!LIMB[k] || (sd !== 'L' && sd !== 'R')) throw new Error(`Không có chỗ gắn "${n}"`);
	const [j, x, y, z] = LIMB[k];
	return worldPoint(s, `${j}.${sd}`, [sd === 'L' ? x : -x, y, z], out);
}
const boneOf = (n: string) => (TRUNK[n] ? TRUNK[n][0] : ((k, sd) => `${k === 'hand' ? 'hand' : k === 'foot' ? 'foot' : (LIMB[k]?.[0] ?? 'pelvis')}.${sd}`)(PLURAL[n] ?? n.slice(0, -1), PLURAL[n] ? 'L' : n.at(-1)));

type Ctx = { s: Skel; P: THREE.Group; m: Motion; piece: (g: THREE.BufferGeometry, fill?: string) => THREE.Group; at: (frame: number) => void };
/** Dựng dụng cụ khai báo riêng của bài, trả về hàm cập nhật mỗi khung hình */
export function buildProps({ s, P, piece, at }: Ctx, list: Prop[]): () => void {
	const run: (() => void)[] = [], q = new THREE.Quaternion();
	at(0);
	const where = (a: At, still?: boolean, turn?: boolean): (() => THREE.Vector3) => {
		if (typeof a !== 'string' && typeof a[0] === 'number') { const p = V(...(a as [number, number, number])); return () => p.clone(); }
		const n = (typeof a === 'string' ? a : a[0]) as Spot, off = typeof a === 'string' ? V() : V(...(a.slice(1) as [number, number, number]));
		const f = () => { const p = spotOf(s, n); return p.add(turn ? off.clone().applyQuaternion(s.get(boneOf(n)).getWorldQuaternion(q)) : off); };
		if (!still) return f;
		const p = f(); return () => p.clone();
	};
	for (const p of list) {
		const fill = FILL[p.fill ?? (p.t === 'line' ? 'ink' : p.t === 'box' ? 'paper' : p.t === 'ball' ? 'pad' : 'steel')] ?? p.fill;
		if (p.t === 'line') {
			const w = p.w ?? 0.012, g = piece(w < 0.03 ? new THREE.CylinderGeometry(w / 2, w / 2, 1, 8) : new THREE.BoxGeometry(w, 1, w), fill), a = where(p.from, p.still), b = where(p.to, p.still), d = V(); P.add(g);
			const cap = p.cap ? piece(new THREE.BoxGeometry(...p.cap), FILL.steel) : null; if (cap) P.add(cap);
			run.push(() => { const u = a(), v = b(); if (p.past) v.addScaledVector(d.subVectors(v, u).normalize(), p.past); const len = Math.max(d.subVectors(v, u).length(), 1e-3); g.position.copy(u).addScaledVector(d, 0.5); g.quaternion.setFromUnitVectors(UP, d.divideScalar(len)); g.scale.y = len; if (cap) (cap.position.copy(v), cap.quaternion.copy(g.quaternion)); });
			continue;
		}
		if (p.t === 'stack') {
			const [x, z] = p.at, h = p.h ?? 2, put = (w: number, hh: number, dd: number, X: number, Y: number, f?: string) => { const b = piece(new THREE.BoxGeometry(w, hh, dd), f); b.position.set(X, Y, z); P.add(b); };
			for (const i of [-1, 1]) put(0.035, h, 0.035, x + i * 0.14, h / 2);
			put(0.36, 0.05, 0.16, x, h); put(0.36, 0.05, 0.26, x, 0.025);
			for (let i = 0; i < 10; i++) put(0.23, 0.045, 0.14, x, 0.08 + i * 0.05, i === 5 ? FILL.red : FILL.steel);
			continue;
		}
		const geo = p.t === 'box' ? new THREE.BoxGeometry(...p.size) : p.t === 'ball' ? new THREE.SphereGeometry(p.r, 24, 16) : new THREE.CylinderGeometry(p.r, p.r, p.len, 28);
		if (p.t === 'cyl' && p.axis !== 'y') { if (p.axis === 'z') geo.rotateX(Math.PI / 2); else geo.rotateZ(Math.PI / 2); }
		const g = piece(geo, fill), f = where(p.at, p.still, p.turn), r = new THREE.Quaternion(); P.add(g);
		if (p.rot) r.setFromEuler(new THREE.Euler(...(p.rot.map(rad) as [number, number, number])));
		g.quaternion.copy(r);
		const bone = p.turn && !(typeof p.at !== 'string' && typeof p.at[0] === 'number') ? s.get(boneOf((typeof p.at === 'string' ? p.at : p.at[0]) as string)) : null;
		run.push(() => { g.position.copy(f()); if (bone) bone.getWorldQuaternion(g.quaternion).multiply(r); });
	}
	return () => { for (const f of run) f(); };
}
