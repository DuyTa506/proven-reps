import * as THREE from 'three';
import { palm, solePoints, worldPoint, type Skel } from './rig.ts';
import type { Motion } from './motions.ts';
import type { Kit } from './kit.ts';

const INK = '#1d2b3a', STEEL = '#c9d0bd', PAPER = '#eef0dc', PAD = '#d9c27a', RED = '#d5301f';
const UP = new THREE.Vector3(0, 1, 0), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Dây kéo của các bài mà mẫu động tác không khai hướng; hướng tính từ tay hoặc cổ chân ra ròng rọc */
const PULL: Record<string, [number, number, number]> = {
	hip_abduction: [-1, 0, 0], hip_adduction: [1, 0, 0], glute_kickback: [0, 0, 1], leg_curl: [0, 0, -1], leg_extension: [0, 0, -1],
	bench_press: [0, -0.3, -1], incline_press: [0, -0.4, -1], pullover: [0, 0.1, -1], bent_row: [0, -0.5, 1], squat: [0, -1, 0], deadlift: [0, -1, 0.1], rdl: [0, -0.7, -1], crunch: [0, 0.4, -1]
};

type Ctx = { s: Skel; P: THREE.Group; m: Motion; piece: (g: THREE.BufferGeometry, fill?: string) => THREE.Group; at: (frame: number) => void };

/** Dựng máy quanh hình người, trả về hàm cập nhật chạy mỗi khung hình */
export function buildKit({ s, P, m, piece, at }: Ctx, k: Kit): () => void {
	const run: (() => void)[] = [];
	const put = (g: THREE.Group, x: number, y: number, z: number, to: THREE.Object3D = P) => { g.position.set(x, y, z); to.add(g); return g; };
	const box = (w: number, h: number, d: number, x: number, y: number, z: number, fill = PAPER, to?: THREE.Object3D) => put(piece(new THREE.BoxGeometry(w, h, d), fill), x, y, z, to);
	/** Hình trụ nằm ngang theo trục trái phải */
	const cyl = (r: number, len: number, fill = INK, to: THREE.Object3D = P) => { const b = piece(new THREE.CylinderGeometry(r, r, len, 28).rotateZ(Math.PI / 2), fill); to.add(b); return b; };
	/** Thanh nối hai điểm, dài ngắn theo khoảng cách */
	const link = (w: number, fill = INK) => {
		const g = piece(w < 0.02 ? new THREE.CylinderGeometry(w / 2, w / 2, 1, 8) : new THREE.BoxGeometry(w, 1, w), fill), d = V(); P.add(g);
		return (a: THREE.Vector3, b: THREE.Vector3) => { d.subVectors(b, a); const len = Math.max(d.length(), 1e-3); g.position.copy(a).addScaledVector(d, 0.5); g.quaternion.setFromUnitVectors(UP, d.divideScalar(len)); g.scale.y = len; };
	};
	const beam = (a: THREE.Vector3, b: THREE.Vector3, w = 0.05, fill = PAPER) => link(w, fill)(a, b);
	const hands = () => [palm(s, 'L'), palm(s, 'R')] as const, mid = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().add(b).multiplyScalar(0.5);
	const joint = (n: string) => s.get(n).getWorldPosition(V());
	const ankle = (sd: 'L' | 'R', z: number) => worldPoint(s, `tibia.${sd}`, [sd === 'L' ? 0.08 : -0.08, 0.13, z]);
	/** Đo một điểm ở tư thế đầu và cuối */
	const ends = <T,>(f: () => T): [T, T] => { at(1); const b = f(); at(0); return [f(), b]; };
	/** Chồng tạ của máy: phần trên nhấc lên theo quãng kéo */
	const stack = (x: number, z: number, lift: () => number, h = 1.9) => {
		for (const i of [-1, 1]) box(0.03, h, 0.03, x + i * 0.13, h / 2, z);
		box(0.34, 0.05, 0.16, x, h, z); box(0.34, 0.05, 0.24, x, 0.025, z);
		for (let i = 0; i < 5; i++) box(0.22, 0.045, 0.13, x, 0.08 + i * 0.05, z, STEEL);
		const top = new THREE.Group(); P.add(top);
		for (let i = 0; i < 4; i++) box(0.22, 0.045, 0.13, x, 0.33 + i * 0.05, z, i ? STEEL : RED, top);
		const wire = link(0.008), a = V(x, 0, z), b = V(x, h, z);
		run.push(() => { top.position.y = THREE.MathUtils.clamp(lift(), 0, h - 0.7); a.y = 0.5 + top.position.y; wire(a, b); });
	};

	if (k.line) {
		const foot = k.line === 'ankle', dir = V(...(foot ? PULL[m.id] : (m.cable ?? PULL[m.id] ?? [0, -1, 0.3]))).normalize();
		const [[a0, b0], [a1, b1]] = ends(() => (foot ? ([ankle('L', 0), ankle('R', 0)] as const) : hands()));
		const both = !foot && Math.abs(dir.x) > 0.5 && Math.max(a0.distanceTo(b0), a1.distanceTo(b1)) > 0.3, one = foot && m.id.startsWith('hip') || m.id === 'glute_kickback';
		// Hai tay giữ khoảng cách không đổi thì cầm chung một thanh, ngược lại mỗi tay một tay cầm
		const joined = !both && !foot && !k.rope && (m.id === 'pulldown' && !k.band || Math.abs(a0.distanceTo(b0) - a1.distanceTo(b1)) < 0.18);
		const from = one ? a0 : mid(a0, b0), flat = V(dir.x, 0, dir.z), reach = both ? 1.15 : foot ? 0.8 : 0.95;
		if (flat.length() < 0.05) flat.set(0, 0, 1);
		flat.normalize();
		const fore = foot && Math.abs(dir.x) > 0.5 ? 0.42 : 0, src = (sx: number) => { const p = from.clone().add(V(dir.x * sx, dir.y, dir.z).multiplyScalar(reach)); p.z += fore; p.y = THREE.MathUtils.clamp(foot ? 0.12 : p.y, 0.06, 2.3); return p; };
		const pts = both ? [src(1), src(-1)] : [src(1)];
		pts.forEach((p, i) => {
			if (k.band) { if (p.y > 0.2) { const h = Math.max(1.6, p.y + 0.15); box(0.06, h, 0.06, p.x, h / 2, p.z); box(0.3, 0.04, 0.3, p.x, 0.02, p.z); } else if (dir.y > -0.9) box(0.12, 0.08, 0.12, p.x, 0.04, p.z, PAD); return; }
			const f = both ? V(i ? -1 : 1, 0, 0) : flat, pel = joint('pelvis'), far = Math.max(0.17, (m.id === 'glute_kickback' ? 1.25 : 0.8) - V().subVectors(p, pel).setY(0).dot(f)), c = p.clone().addScaledVector(f, far), h = Math.max(1.9, p.y + 0.08);
			const rest = p.distanceTo(both && i ? b0 : from);
			stack(c.x, c.z, () => { const [a, b] = foot ? [ankle('L', 0), ankle('R', 0)] : hands(); return Math.abs(p.distanceTo(both ? (i ? b : a) : one ? a : mid(a, b)) - rest); }, h);
			beam(V(c.x, p.y, c.z), p, 0.045); const w = cyl(0.05, 0.03, STEEL); w.position.copy(p); if (both) w.rotation.y = Math.PI / 2;
		});
		const w = k.band ? 0.016 : 0.009, col = k.band ? RED : INK, l1 = link(w, col), l2 = joined || one ? null : link(w, col), neck = k.rope ? link(w, col) : null;
		const grip = foot ? null : joined ? link(0.019) : null, g1 = !foot && !joined ? cyl(0.016, 0.11) : null, g2 = g1 && cyl(0.016, 0.11), cuff = foot ? [cyl(0.055, 0.05, INK), one ? null : cyl(0.055, 0.05, INK)] : [];
		for (const c of cuff) if (c) c.name = 'đai';
		run.push(() => {
			const [a, b] = foot ? [ankle('L', 0), ankle('R', 0)] : hands(), p = pts[0], q = pts[1] ?? p;
			if (joined) { const c = mid(a, b), d = V().subVectors(a, b).normalize().multiplyScalar(0.07); l1(p, c); grip!(a.add(d), b.sub(d)); }
			else if (neck) { const c = mid(a, b).lerp(p, 0.16); neck(p, c); l1(c, a); l2!(c, b); }
			// Dây móc vào mặt ngoài vòng cổ chân, vòng trước chân kia chứ không xuyên qua
			else if (foot) { const edge = (v: THREE.Vector3, to: THREE.Vector3) => v.clone().addScaledVector(V().subVectors(to, v).normalize(), 0.05); l1(p, edge(a, p)); l2?.(q, edge(b, q)); }
			else { l1(p, a); l2?.(q, b); }
			g1?.position.copy(a); g2?.position.copy(b); cuff[0]?.position.copy(a); cuff[1]?.position.copy(b);
		});
	}
	if (k.lever) {
		const [[a0, , h0], [a1, , h1]] = ends(() => [...hands(), joint('head')] as const), y = (a0.y + a1.y) / 2, top = k.lever === 'top', back = k.lever === 'back';
		const z = top ? h0.z - 0.12 : back ? Math.min(a0.z, a1.z, h0.z, h1.z) - 0.34 : Math.max(a0.z, a1.z) + 0.5, chest = back && /^(bench|incline)_press$/.test(m.id), py = top ? Math.max(h0.y, a0.y, a1.y) + 0.34 : chest ? Math.max(h0.y, h1.y) + 0.1 : Math.max(0.4, y);
		const post = top ? z - 0.42 : z, X = chest ? 0.46 : /shrug|deadlift/.test(m.id) ? 0.36 : Math.min(Math.abs(a0.x), 0.42);
		for (const i of [-1, 1]) { beam(V(i * 0.16, 0, post), V(i * 0.16, py + 0.06, post), 0.055); if (top) beam(V(i * 0.16, py, post), V(i * 0.16, py, z), 0.045); }
		box(0.6, 0.05, 0.08, 0, 0.025, post); if (!top) { const sh = cyl(0.022, X * 2 + 0.1); sh.position.set(0, py, z); }
		const arms = [1, -1].map((i) => ({ i, arm: link(0.04, STEEL), grip: cyl(0.02, 0.15), disc: top ? null : cyl(0.14, 0.05, STEEL) })), o = V(), a = V();
		run.push(() => { const h = hands(); for (const x of arms) { a.copy(h[x.i > 0 ? 0 : 1]); o.set(top ? x.i * 0.16 : x.i * X, py, z); x.arm(o, a); x.grip.position.copy(a); x.disc?.position.copy(o).lerp(a, 0.55).add(V(x.i * 0.06)); } });
	}
	if (k.sled) {
		const pose = () => { const L = solePoints(s, 'L'), R = solePoints(s, 'R'), heel = mid(L[0], R[0]), ball = mid(L[1], R[1]), t = V().subVectors(ball, heel).normalize(), n = V().crossVectors(t, V(1)).normalize(), shin = mid(L[3], R[3]); if (n.dot(V().subVectors(shin, ball)) > 0) n.negate(); return { c: mid(heel, ball).addScaledVector(n, 0.035), t, n }; };
		const [p0, p1] = ends(pose), way = V().subVectors(p1.c, p0.c), far = way.length() > 0.1, sled = new THREE.Group(); P.add(sled);
		box(0.56, 0.42, 0.04, 0, 0, 0, STEEL, sled); if (far) for (const i of [-1, 1]) { const d = cyl(0.17, 0.05, STEEL, sled), e = cyl(0.025, 0.16, INK, sled); d.position.set(i * 0.4, -0.05, 0.05); e.position.set(i * 0.36, -0.05, 0.05); }
		if (far) { way.normalize(); for (const i of [-1, 1]) { const a = p0.c.clone().addScaledVector(p0.t, -0.24).addScaledVector(way, -0.12).setX(i * 0.2), b = p1.c.clone().addScaledVector(p0.t, -0.24).addScaledVector(way, 0.3).setX(i * 0.2); beam(a, b, 0.045); beam(V(a.x, 0, a.z), a, 0.045); beam(V(b.x, 0, b.z), b, 0.045); } }
		else { const e = p0.c.clone().addScaledVector(p0.n, 0.08); beam(V(0, 0, e.z), e, 0.06); }
		const M = new THREE.Matrix4();
		run.push(() => { const q = pose(); sled.position.copy(q.c); sled.quaternion.setFromRotationMatrix(M.makeBasis(V(1), V().crossVectors(q.n, V(1)).normalize(), q.n)); });
	}
	if (k.shin) {
		const z = k.shin === 'front' ? 0.075 : -0.075, [[l0, r0], [l1, r1]] = ends(() => [ankle('L', z), ankle('R', z)] as const), goL = l0.distanceTo(l1), goR = r0.distanceTo(r1);
		// Tập một chân thì đệm chỉ đặt ở chân đang gập duỗi
		const only = goL > goR * 2 + 0.03 ? 'L' : goR > goL * 2 + 0.03 ? 'R' : null, at0 = () => (only ? ankle(only, z) : mid(ankle('L', z), ankle('R', z)));
		const sx = only === 'R' ? -1 : 1, pad = cyl(0.05, only ? 0.15 : 0.36, PAD), arm = link(0.04, STEEL), axle = cyl(0.025, 0.12), kn = joint(`tibia.${only ?? 'L'}`), X = 0.25 * sx, o = V(X, kn.y, kn.z), rest = at0(), rod = only ? link(0.03, STEEL) : null;
		beam(V(X + 0.05 * sx, 0, kn.z), V(X + 0.05 * sx, kn.y + 0.05, kn.z)); box(0.08, 0.05, 0.4, X + 0.05 * sx, 0.025, kn.z); axle.position.copy(o);
		const hub = cyl(0.12, 0.03, STEEL); hub.position.set(X + 0.1 * sx, kn.y, kn.z);
		const back = k.shin === 'front' ? -0.75 : 1.15; stack(X + 0.12 * sx, kn.z + back, () => rest.distanceTo(at0()) * 0.6, 1.3); beam(V(X + 0.05 * sx, 0.03, kn.z), V(X + 0.12 * sx, 0.03, kn.z + back), 0.05);
		run.push(() => { const c = at0(), e = V(X, c.y, c.z); pad.position.copy(c); arm(o, e); rod?.(e, c); });
	}
	if (k.shoulders) {
		const at0 = () => [worldPoint(s, 'thorax', [0.13, 1.49, -0.01]), worldPoint(s, 'thorax', [-0.13, 1.49, -0.01])] as const;
		const [[a0], [a1]] = ends(at0), z = Math.min(a0.z, a1.z) - 0.62, y = Math.min(1.5, Math.max(a0.y, a1.y)), pads = [1, -1].map((i) => ({ i, pad: box(0.11, 0.07, 0.2, 0, 0, 0, PAD), arm: link(0.045, STEEL), disc: cyl(0.16, 0.05, STEEL) }));
		for (const i of [-1, 1]) beam(V(i * 0.2, 0, z), V(i * 0.2, y + 0.1, z), 0.055); box(0.6, 0.05, 0.1, 0, 0.025, z); const sh = cyl(0.022, 0.5); sh.position.set(0, y, z);
		run.push(() => { const p = at0(); for (const x of pads) { const c = p[x.i > 0 ? 0 : 1]; x.pad.position.copy(c).y += 0.035; const e = V(x.i * 0.2, c.y + 0.07, c.z - 0.06), o = V(x.i * 0.2, y, z); x.arm(o, e); x.disc.position.copy(o).lerp(e, 0.4).add(V(x.i * 0.08)); } });
	}
	if (k.knees) {
		const c = () => mid(joint('tibia.L'), joint('tibia.R')), k0 = c(), pad = cyl(0.06, 0.4, PAD), arm = link(0.045, STEEL), z = k0.z + 0.42, disc = cyl(0.15, 0.06, STEEL);
		beam(V(0, 0, z), V(0, k0.y + 0.1, z), 0.055); box(0.4, 0.05, 0.12, 0, 0.025, z);
		run.push(() => { const p = c().add(V(0, 0.115, -0.06)); pad.position.copy(p); arm(V(0, k0.y + 0.08, z), p); disc.position.copy(p).lerp(V(0, k0.y + 0.08, z), 0.6).add(V(0, 0.1)); });
	}
	if (k.belt) {
		const belt = piece(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 28, 1, true), INK), l = link(0.014), pl = joint('pelvis'); P.add(belt); belt.scale.z = 0.75;
		box(0.1, 0.05, 0.12, 0, 0.025, pl.z + 0.12, STEEL);
		run.push(() => { const p = joint('pelvis'); belt.position.copy(p).y += 0.05; l(V(0, p.y, p.z + 0.12), V(0, 0.05, pl.z + 0.12)); });
	}
	const grip = () => (m.backbar ? worldPoint(s, 'thorax', [0, 1.43, -0.115]) : mid(...hands()));
	if (k.smith) {
		const [p0, p1] = ends(grip), z = (p0.z + p1.z) / 2, d = Math.abs(p0.z - p1.z), h = Math.max(1.95, p0.y + 0.2, p1.y + 0.2);
		for (const i of [-1, 1]) { beam(V(i * 0.58, 0, z), V(i * 0.58, h, z), 0.035, STEEL); box(0.06, 0.05, 0.8, i * 0.58, 0.025, z); }
		box(1.22, 0.05, 0.05, 0, h, z);
		const cars = [-1, 1].map((i) => ({ i, g: box(0.07, 0.1, 0.09 + d, i * 0.58, 0, z, INK) }));
		run.push(() => { const y = grip().y; for (const c of cars) c.g.position.y = y; });
	}
	if (k.trap) {
		const g = new THREE.Group(); P.add(g); const c = [[-0.45, 0], [-0.24, 0.34], [0.24, 0.34], [0.45, 0], [0.24, -0.34], [-0.24, -0.34]];
		c.forEach(([x, z], i) => { const [x2, z2] = c[(i + 1) % 6], r = piece(new THREE.CylinderGeometry(0.013, 0.013, Math.hypot(x2 - x, z2 - z), 8), INK); r.quaternion.setFromUnitVectors(UP, V(x2 - x, 0, z2 - z).normalize()); r.position.set((x + x2) / 2, 0, (z + z2) / 2); g.add(r); });
		run.push(() => g.position.copy(grip()));
	}
	if (k.chains) {
		const step = 0.042, geo = new THREE.TorusGeometry(0.02, 0.006, 6, 12).scale(1, 1.45, 1), xs = k.chains === 'bar' ? [0.6, -0.6] : [0, 1], M = new THREE.Matrix4(), T = new THREE.Matrix4();
		const cs = xs.map((x) => { const c = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color().setStyle(INK, THREE.LinearSRGBColorSpace) }), 56); for (let i = 0; i < 56; i++) c.setMatrixAt(i, M.makeRotationY((i % 2) * Math.PI / 2 + 0.4).premultiply(T.makeTranslation(0, -i * step, 0))); c.frustumCulled = false; P.add(c); return { x, c }; });
		// Phần xích chạm sàn nằm cuộn lại: càng hạ thấp càng nhẹ
		const pile = xs.map(() => { const g = new THREE.Group(); for (const [x, z, r] of [[0, 0, 0.3], [0.05, 0.03, 1.2], [-0.04, 0.05, 2.1], [0.02, -0.05, 2.8]]) { const t = new THREE.Mesh(geo, cs[0].c.material); t.position.set(x, 0.01, z); t.rotation.set(Math.PI / 2, 0, r); g.add(t); } P.add(g); return g; });
		run.push(() => { const h = hands(), g = grip(); cs.forEach(({ x, c }, i) => { if (k.chains === 'bar') c.position.set(x, g.y, g.z); else c.position.copy(h[i]); c.count = Math.min(56, Math.max(0, Math.floor(c.position.y / step))); pile[i].position.set(c.position.x, 0, c.position.z); }); });
	}
	if (k.thigh) {
		// Ngồi máy: hai đệm tì vào hai gối, cần xoay đặt trước gối. Đứng: một đệm tì vào đùi trái
		const lat = k.thigh === 'outer' ? 0.105 : -0.105, sit = joint('tibia.L').z - joint('femur.L').z > 0.25;
		for (const sd of sit ? (['L', 'R'] as const) : (['L'] as const)) {
			const sx = sd === 'L' ? 1 : -1, hip = joint(`femur.${sd}`), o = V(sit ? sx * 0.1 : hip.x, hip.y - (sit ? 0.16 : 0), sit ? joint(`tibia.${sd}`).z + 0.3 : hip.z + 0.36), pad = piece(sit ? new THREE.BoxGeometry(0.05, 0.16, 0.2) : new THREE.CylinderGeometry(0.05, 0.05, 0.24, 24).rotateX(Math.PI / 2), PAD), arm = link(0.04, STEEL), arm2 = link(0.03, INK);
			P.add(pad);
			if (!sit) { const hub = piece(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 28).rotateX(Math.PI / 2), STEEL); P.add(hub); hub.position.copy(o); const bar = cyl(0.016, 0.6); bar.position.set(0, hip.y + 0.12, o.z + 0.06); }
			beam(V(o.x, 0, o.z + 0.06), V(o.x, o.y + 0.04, o.z + 0.06), 0.06); if (sx > 0) box(0.5, 0.05, 0.1, sit ? 0 : o.x, 0.025, o.z + 0.06);
			run.push(() => { const kn = joint(`tibia.${sd}`), h = joint(`femur.${sd}`), d = V().subVectors(kn, h).normalize(), n = V(sx).addScaledVector(d, -d.x * sx).normalize(), c = h.lerp(kn, sit ? 0.9 : 0.8).addScaledVector(n, lat); pad.position.copy(c); if (sit) pad.rotation.y = Math.atan2(d.x, d.z); const e = sit ? V(c.x + n.x * lat * 0.4, o.y, c.z + 0.12) : V(c.x, c.y, o.z); arm(o, e); arm2(e, c); });
		}
	}
	if (k.held === 'tire') {
		// Mép gần nằm trong tay, mép xa tì xuống sàn
		const t = piece(new THREE.LatheGeometry([[0.22, -0.11], [0.45, -0.11], [0.45, 0.11], [0.22, 0.11], [0.22, -0.11]].map(([x, y]) => new THREE.Vector2(x, y)), 32), STEEL), z = palm(s, 'L').z + 0.88, M = new THREE.Matrix4(); P.add(t);
		run.push(() => { const g = grip(), d = V(0, 0.11 - g.y, z - g.z).normalize(); t.position.copy(g).addScaledVector(d, 0.45); t.quaternion.setFromRotationMatrix(M.makeBasis(V(1), V().crossVectors(d, V(1)).normalize(), d)); });
	} else if (k.held) {
		const g = k.held === 'stone' ? piece(new THREE.DodecahedronGeometry(0.2), STEEL) : k.held === 'log' ? piece(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 24).rotateZ(Math.PI / 2), PAD) : k.held === 'disc' ? piece(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 28).rotateX(Math.PI / 2), STEEL) : piece(new THREE.CapsuleGeometry(0.13, 0.4, 2, 8).rotateZ(Math.PI / 2), PAD);
		// Vật to nằm trước ngực chứ không đè lên đầu
		const off = k.held === 'disc' ? V() : V(0, -0.1, 0.17);
		P.add(g); run.push(() => g.position.copy(grip()).add(off));
	}
	if (k.treadmill) {
		const c = joint('pelvis'); for (const i of [-1, 1]) { box(0.07, 0.07, 1.5, i * 0.33, 0.035, c.z); beam(V(i * 0.33, 0, c.z + 0.66), V(i * 0.33, 1.12, c.z + 0.6), 0.05); beam(V(i * 0.33, 0.98, c.z + 0.6), V(i * 0.33, 0.98, c.z + 0.22), 0.035, INK); }
		box(0.72, 0.24, 0.05, 0, 1.18, c.z + 0.6, STEEL); box(0.6, 0.01, 1.4, 0, -0.004, c.z, STEEL);
	}
	if (k.bike) {
		const feet = () => [solePoints(s, 'L')[1], solePoints(s, 'R')[1]] as const, n = m.frames.length, sum = V(); for (let i = 0; i < n; i++) { at(i); const [a, b] = feet(); sum.add(a).add(b); } at(0);
		const c = sum.divideScalar(n * 2).setX(0), pel = joint('pelvis'), h = mid(...hands()), w = cyl(0.23, 0.05, STEEL), hub = cyl(0.09, 0.03, STEEL); w.position.set(0, Math.max(0.27, c.y), c.z + 0.42); hub.position.copy(c);
		beam(V(0, pel.y - 0.17, pel.z), c, 0.05); beam(c, w.position, 0.05); beam(w.position, V(0, h.y, h.z), 0.05); beam(V(0, 0.03, pel.z), V(0, 0.03, c.z + 0.55), 0.06); const hb = cyl(0.014, Math.abs(palm(s, 'L').x) * 2 + 0.14); hb.position.copy(h);
		const cr = [link(0.028), link(0.028)], pd = [box(0.1, 0.02, 0.09, 0, 0, 0, INK), box(0.1, 0.02, 0.09, 0, 0, 0, INK)];
		run.push(() => feet().forEach((f, i) => { pd[i].position.copy(f).y -= 0.012; cr[i](V(f.x * 0.5, c.y, c.z), V(f.x * 0.5, f.y - 0.012, f.z)); }));
	}
	if (k.prowler) {
		const h = mid(...hands()), z = Math.max(h.z, 0.3) + 0.1; for (const i of [-1, 1]) { box(0.06, 0.06, 0.95, i * 0.26, 0.03, z + 0.35); beam(V(i * 0.26, 0.05, z), V(i * 0.26, 1.05, z), 0.045, STEEL); } box(0.56, 0.05, 0.3, 0, 0.09, z + 0.45); beam(V(0, 0.1, z + 0.45), V(0, 0.5, z + 0.45), 0.04, INK);
		for (let i = 0; i < 3; i++) put(piece(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 28), STEEL), 0, 0.15 + i * 0.055, z + 0.45);
	}
	if (k.straps) {
		const h = hands(), y = Math.max(2.1, h[0].y + 0.9), z = mid(...h).z, l = [link(0.018, PAD), link(0.018, PAD)], g = [cyl(0.018, 0.13), cyl(0.018, 0.13)]; const b = cyl(0.02, 1.2); b.position.set(0, y, z); for (const i of [-1, 1]) box(0.05, y, 0.05, i * 0.6, y / 2, z);
		run.push(() => hands().forEach((p, i) => { l[i](V(i ? -0.12 : 0.12, y, z), p); g[i].position.copy(p); }));
	}
	if (k.climb) { const h = mid(...hands()); beam(V(h.x, 0, h.z), V(h.x, h.y + 0.6, h.z), 0.04, PAD); }
	if (k.ropes) { const l = [link(0.035, PAD), link(0.035, PAD)]; box(0.14, 0.12, 0.14, 0, 0.06, 1.35); run.push(() => hands().forEach((p, i) => l[i](V(i ? -0.04 : 0.04, 0.06, 1.35), p))); }
	if (k.rower) {
		const f = mid(solePoints(s, 'L')[1], solePoints(s, 'R')[1]), pel = joint('pelvis'), z = f.z + 0.42, w = cyl(0.24, 0.09, STEEL), l = link(0.009), g = link(0.019), y = Math.max(0.2, f.y); w.position.set(0, y + 0.12, z);
		beam(V(0, Math.max(0.05, pel.y - 0.21), Math.min(pel.z, 0) - 1), V(0, Math.max(0.05, pel.y - 0.21), z), 0.06); for (const q of [Math.min(pel.z, 0) - 0.95, z]) { box(0.4, 0.05, 0.06, 0, 0.025, q); beam(V(0, 0, q), V(0, Math.max(0.05, pel.y - 0.21), q), 0.05); }
		run.push(() => { const [a, b] = hands(); l(V(0, y + 0.18, z - 0.2), mid(a, b)); g(a.add(V(0.05)), b.add(V(-0.05))); });
	}
	if (k.squeeze) { const b = piece(new THREE.SphereGeometry(0.1, 20, 14), PAD); P.add(b); run.push(() => b.position.copy(mid(joint('tibia.L'), joint('tibia.R'))).add(V(0, 0.04, 0))); }
	at(0);
	return () => { for (const f of run) f(); };
}
