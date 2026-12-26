import * as THREE from 'three';
import { palm, type Skel } from './rig.ts';
import { spotOf, buildProps } from './props.ts';
import { buildKit } from './machines.ts';
import type { Motion } from './motions.ts';
import type { Kit } from './kit.ts';

export type Gear = 'barbell' | 'dumbbell' | 'kettlebell' | 'cable' | 'band' | 'ball' | null;
export type GearCtx = { s: Skel; P: THREE.Group; m: Motion; piece: (g: THREE.BufferGeometry, fill?: string) => THREE.Group; at: (frame: number) => void };
const INK = '#1d2b3a';

/** Ghế, xà, tạ cầm tay của mẫu động tác; trả về hàm cập nhật mỗi khung hình */
export function buildBase({ s, P, m, piece, at }: GearCtx, gear: Gear, kit: Kit | null): () => void {
	let update = () => {};
	const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, fill?: string) => { const b = piece(new THREE.BoxGeometry(w, h, d), fill); b.position.set(x, y, z); b.rotation.x = rx; P.add(b); return b; };
	const cyl = (r: number, len: number, fill = INK) => { const b = piece(new THREE.CylinderGeometry(r, r, len, 28), fill); b.children[0].rotation.z = b.children[1].rotation.z = Math.PI / 2; return b; };
	at(0);
	const pel = s.get('pelvis').position.clone();
	const stock = '#d9c27a';
	if (m.support === 'bench') { const prone = m.frames[0].p.pitch > 0; const top = pel.y - (prone ? 0.13 : 0.105); box(0.3, 0.07, 1.2, 0, top - 0.035, pel.z - (prone ? -0.28 : 0.4), 0, stock); for (const z of [-0.85, 0]) box(0.24, top - 0.07, 0.05, 0, (top - 0.07) / 2, pel.z + z + (prone ? 0.7 : 0)); }
	if (m.support === 'incline') { const a = THREE.MathUtils.degToRad(m.frames[0].p.pitch), d = new THREE.Vector3(0, Math.cos(a), Math.sin(a)), b = new THREE.Vector3(0, Math.sin(a), -Math.cos(a)); const c = pel.clone().addScaledVector(d, 0.28).addScaledVector(b, 0.145); box(0.3, 0.92, 0.07, 0, c.y, c.z, a, stock); box(0.3, 0.07, 0.32, 0, pel.y - 0.145, pel.z + 0.06, 0, stock); box(0.2, pel.y - 0.18, 0.06, 0, (pel.y - 0.18) / 2, pel.z); }
	if (m.support === 'seat') { box(0.34, 0.07, 0.34, 0, pel.y - 0.15, pel.z - 0.01, 0, stock); if (pel.y > 0.4) box(0.1, pel.y - 0.185, 0.1, 0, (pel.y - 0.185) / 2, pel.z - 0.01); if (m.id === 'leg_press') { const a = THREE.MathUtils.degToRad(m.frames[0].p.pitch), b = pel.clone().add(new THREE.Vector3(0, Math.cos(a) * 0.3 + Math.sin(a) * 0.14, Math.sin(a) * 0.3 - Math.cos(a) * 0.14)); box(0.36, 0.8, 0.07, 0, b.y, b.z, a, stock); } }
	if (m.support === 'pad') { box(0.36, 0.16, 0.26, 0, pel.y - 0.17, pel.z + 0.1, -0.7, stock); box(0.08, pel.y - 0.22, 0.08, 0, (pel.y - 0.22) / 2, pel.z + 0.1); }
	if (m.support === 'box') box(0.52, m.y, 0.4, 0.05, m.y / 2, 0.1, 0, stock);
	if (m.support === 'roller') { const r = cyl(0.09, 0.6, stock); r.position.set(0, 0.09, pel.z - 0.02); P.add(r); }
	if (m.support === 'bar') { const b = cyl(0.016, 1.5); b.position.set(0, m.y, 0); P.add(b); for (const x of [-0.75, 0.75]) box(0.05, m.y + 0.05, 0.05, x, (m.y + 0.05) / 2, 0); }
	if (m.support === 'dipbars' && !kit?.straps) for (const x of [-1, 1]) { const px = palm(s, x > 0 ? 'L' : 'R').x; box(0.035, 0.035, 0.7, px, m.y, 0, 0, INK); box(0.04, m.y, 0.04, px, m.y / 2, -0.32); box(0.04, m.y, 0.04, px, m.y / 2, 0.32); }

	if (gear === 'barbell' && !['bar', 'dipbars'].includes(m.support)) {
		const bar = new THREE.Group(); const rod = cyl(0.013, 1.7); bar.add(rod);
		for (const x of [-1, 1]) { const a = cyl(0.2, 0.045, '#c9d0bd'), b = cyl(0.045, 0.05); a.position.x = x * 0.7; b.position.x = x * 0.75; bar.add(a, b); }
		P.add(bar);
		update = () => { if (m.backbar || m.bar && m.bar !== 'hands') spotOf(s, m.backbar ? 'back' : m.bar!, bar.position); else { bar.position.copy(palm(s, 'L')).add(palm(s, 'R')).multiplyScalar(0.5); } };
	} else if (gear === 'dumbbell' || gear === 'kettlebell') {
		const mk = () => { const g = new THREE.Group(); if (gear === 'dumbbell') { const r = cyl(0.014, 0.2); g.add(r); for (const x of [-1, 1]) { const a = cyl(0.055, 0.07, '#c9d0bd'); a.position.x = x * 0.1; g.add(a); } } else { const b = piece(new THREE.SphereGeometry(0.095, 20, 14), '#c9d0bd'); b.position.y = -0.14; g.add(b); const h = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 8, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color().setStyle(INK, THREE.LinearSRGBColorSpace) })); h.position.y = -0.035; g.add(h); } P.add(g); return g; };
		const one = m.hold1 === 'both' || m.id === 'kb_swing' && !m.hold1, a = m.hold1 === 'R' ? null : mk(), b = one || m.hold1 === 'L' ? null : mk();
		update = () => { for (const [g, sd] of [[a, 'L'], [b, 'R']] as const) { if (!g) continue; const h = s.get(`hand.${sd}`); h.getWorldQuaternion(g.quaternion); if (one) g.position.copy(palm(s, 'L')).add(palm(s, 'R')).multiplyScalar(0.5); else g.position.copy(palm(s, sd)); } };
	} else if (gear === 'ball') {
		const b = piece(new THREE.SphereGeometry(0.13, 24, 16), stock); P.add(b);
		update = () => { b.position.copy(palm(s, 'L')).add(palm(s, 'R')).multiplyScalar(0.5); };
	}
	return update;
}
/** Mọi dụng cụ của một bài */
export function buildGear(c: GearCtx, gear: Gear, kit: Kit | null): () => void {
	const run = [buildBase(c, gear, kit)];
	if (c.m.props) run.push(buildProps(c, c.m.props));
	if (kit) run.push(buildKit(c, kit));
	return () => { for (const f of run) f(); };
}
