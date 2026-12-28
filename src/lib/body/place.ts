import { Vector3 } from 'three';
import { applyPose, lowest, palm, solePoints, type FullPose, type Skel } from './rig.ts';
import type { Anchor } from './motions.ts';

/** Đặt tư thế rồi dời cả người cho đúng điểm tựa */
export function place(s: Skel, p: FullPose, anchor: Anchor, y: number) {
	const root = s.get('pelvis');
	if (anchor === 'handsfeet') {
		let lo = p.pitch - 22, hi = p.pitch + 22;
		const gap = (pitch: number) => { applyPose(s, { ...p, pitch }); return palm(s, 'L').y - Math.min(...solePoints(s, 'L').slice(0, 3).map((v) => v.y)); };
		for (let i = 0; i < 9; i++) { const mid = (lo + hi) / 2; if (gap(mid) > 0.015) lo = mid; else hi = mid; }
	} else applyPose(s, p);
	const off = new Vector3();
	const L = solePoints(s, 'L'), R = solePoints(s, 'R'), low = Math.min(...[...L, ...R].map((v) => v.y));
	const mid = (a: Vector3, b: Vector3) => a.clone().add(b).multiplyScalar(0.5);
	if (anchor === 'feet') { const c = mid(L[1], R[1]); off.set(-c.x, y - low, 0.1 - c.z); }
	else if (anchor === 'footL') off.set(0.085 - L[1].x, y - Math.min(...L.map((v) => v.y)), 0.1 - L[1].z);
	else if (anchor === 'body') off.set(0, y - lowest(s), p.shift);
	else if (anchor === 'ground') off.set(0, y - low, 0);
	else if (anchor === 'stand') {
		// Bàn chân nào thấp hơn thì giữ yên chỗ đó
		let W = 0; for (const [v, x] of [[L, 0.085], [R, -0.085]] as const) { const w = Math.exp((low - Math.min(...v.map((q) => q.y))) / 0.015); W += w; off.x += (x - v[1].x) * w; off.z += (0.1 - v[1].z) * w; }
		off.set(off.x / W, y - low, off.z / W);
	}
	else if (anchor === 'pelvis') off.set(0, y - root.position.y, p.shift);
	else { const c = mid(palm(s, 'L'), palm(s, 'R')); off.set(-c.x, (anchor === 'hands' ? y : 0.015) - c.y, (anchor === 'hands' ? 0 : 0.62) - c.z); }
	root.position.add(off);
	root.position.y += p.lift;
	root.updateMatrixWorld(true);
}
