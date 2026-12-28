/**
 * Thân người ngoài (da, tóc, mắt, đồ tập) cho hình Proven Reps, nắn từ dữ liệu CC0 của MakeHuman theo đúng khung 35 khớp trong src/lib/body/rig.ts.
 * Chạy: node scripts/build-body.ts <thư mục dữ liệu MakeHuman>. Ghi static/model/body-m.bin và body-f.bin (đã nén gzip).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Matrix4, Vector3 } from 'three';
import { applyPose, BIND, buildBones, fullPose, HEAD, headFit, NECK, JOINT_INDEX, JOINTS, type Pose } from '../src/lib/body/rig.ts';

type V3 = [number, number, number];
const dir = process.argv[2], text = (f: string) => readFileSync(`${dir}/${f}`, 'utf8');
type Obj = { v: V3[]; t: [number, number][]; f: Map<string, [number, number][][]> };
function obj(name: string): Obj {
	const o: Obj = { v: [], t: [], f: new Map() }; let g = '';
	for (const l of text(name).split('\n')) { const a = l.trim().split(/\s+/); if (a[0] === 'v') o.v.push([+a[1], +a[2], +a[3]]); else if (a[0] === 'vt') o.t.push([+a[1], +a[2]]); else if (a[0] === 'g') g = a[1]; else if (a[0] === 'f') { if (!o.f.has(g)) o.f.set(g, []); o.f.get(g)!.push(a.slice(1).map((x) => { const [i, j] = x.split('/'); return [+i - 1, +j - 1]; })); } }
	return o;
}
const base = obj('base.obj'), rig = JSON.parse(text('default.mhskel')) as { joints: Record<string, number[]>; bones: Record<string, { head: string; tail: string }> }, weights = (JSON.parse(text('default_weights.mhw')) as { weights: Record<string, [number, number][]> }).weights;
const add = (v: V3[], f: string, k: number) => { if (k) for (const l of text(f + '.target').split('\n')) { if (!l.trim() || l[0] === '#') continue; const [i, x, y, z] = l.trim().split(/\s+/).map(Number); v[i][0] += x * k; v[i][1] += y * k; v[i][2] += z * k; } };

// ── Khớp của MakeHuman thuộc khớp nào của mình ──
const jointOf = (b: string): string => {
	const s = b.endsWith('.R') ? '.R' : '.L', n = b.replace(/\.[LR]$/, '');
	if (/^(root|pelvis|spine05)/.test(n)) return 'pelvis'; if (n === 'spine04') return 'lum1'; if (n === 'spine03') return 'lum2'; if (/^(spine0|breast)/.test(n)) return 'thorax'; if (n === 'neck01') return 'neck1'; if (/^neck/.test(n)) return 'neck2';
	const m: [RegExp, string][] = [[/^clavicle/, 'clavicle'], [/^shoulder/, 'scapula'], [/^upperarm/, 'humerus'], [/^lowerarm01/, 'ulna'], [/^lowerarm02/, 'radius'], [/^(wrist|metacarpal|finger1-1)/, 'hand'], [/^finger1/, 'thumb'], [/^finger\d-1/, 'finger1'], [/^finger/, 'finger2'], [/^upperleg/, 'femur'], [/^lowerleg/, 'tibia'], [/^foot/, 'foot'], [/^toe/, 'toes']];
	const r = m.find(([k]) => k.test(n)); return r ? r[1] + s : 'head';
};

// ── Đích: điểm mốc của khung mình ở tư thế gốc ──
const skel = buildBones();
const world = (p: Pose) => { applyPose(skel, fullPose(p)); return (j: string, a: V3): Vector3 => { const i = JOINT_INDEX.get(j)!, o = JOINTS[i].at; return new Vector3(a[0] - o[0], a[1] - o[1], a[2] - o[2]).applyMatrix4(skel.bones[i].matrixWorld); }; };
/** Ngón trỏ tới út: x, z, chiều dài, độ cao gốc, giống scripts/build-figure.ts */
const FING: [number, number, number, number][] = [[0.0235, 0.002, 0.0755, 0.755], [0.0075, 0.003, 0.084, 0.752], [-0.0085, 0.001, 0.078, 0.756], [-0.0235, -0.003, 0.061, 0.762]];
const finger = (i: number): V3[] => { const [x, z, len, top] = FING[i], X = 0.262 + x, Z = 0.025 + z, a = top - len * 0.5, b = a - len * 0.29; return [[X, top, Z], [X + 0.001, a, Z + 0.004], [X + 0.001, b, Z + 0.0065], [X + 0.002, top - len, Z + 0.0095]]; };
const THUMB: V3[] = [[0.277, 0.816, 0.028], [0.2915, 0.786, 0.037], [0.3008, 0.7545, 0.0435], [0.304, 0.73, 0.046]];
type Seg = { o: Vector3; q: Vector3; B: [Vector3, Vector3, Vector3] };
const seg = (a: Vector3, b: Vector3, side: Vector3): Seg => { const u = b.clone().sub(a).normalize(), s = side.clone().addScaledVector(u, -side.dot(u)).normalize(); return { o: a, q: b, B: [u, s, u.clone().cross(s)] }; };
/** Nắn đoạn nguồn thành đoạn đích: co giãn riêng theo chiều dài, bề ngang giữ tỉ lệ k */
const fit = (a: Seg, b: Seg, k = 1, ks = k) => { const l = b.o.distanceTo(b.q) / a.o.distanceTo(a.q), s = [l, ks, k]; return (p: Vector3) => { const d = p.clone().sub(a.o), r = b.o.clone(); a.B.forEach((u, i) => r.addScaledVector(b.B[i], d.dot(u) * s[i])); return r; }; };

type Part = { kind: number; pos: number[]; nor: number[]; uv: number[]; ji: number[]; jw: number[]; idx: number[] };
function build(sex: 'male' | 'female', hair: string, brow: string, lash: string) {
	const v = base.v.map((p) => [...p] as V3);
	add(v, `caucasian-${sex}-young`, 1 - AGE[sex]); add(v, `caucasian-${sex}-old`, AGE[sex]); for (const [f, k] of Object.entries(FACE[sex])) add(v, f, k); 
	// Dáng: pha cơ bắp vừa hay nhiều với cân nặng thường hay gọn, rồi kéo về tỉ lệ cân đối
	const { muscle, lean, ideal } = SHAPE[sex]; for (const [m, a] of [['average', 1 - muscle], ['max', muscle]] as const) for (const [w, c] of [['average', 1 - lean], ['min', lean]] as const) if (a * c) { add(v, `universal-${sex}-young-${m}muscle-${w}weight`, a * c); add(v, `${sex}-young-${m}muscle-${w}weight-idealproportions`, a * c * ideal); }
	const N = 13380, ys = v.slice(0, N).map((p) => p[1]), lo = Math.min(...ys), g = 1.722 / (Math.max(...ys) - lo), src = v.map((p) => new Vector3(p[0] * g, (p[1] - lo) * g, p[2] * g));
	const J = (n: string) => { const i = rig.joints[n], c = new Vector3(); for (const k of i) c.add(src[k]); return c.divideScalar(i.length); }, H = (b: string) => J(`${b}____head`), T = (b: string) => J(`${b}____tail`);
	const at = world(BIND), Z = new Vector3(0, 0, 1);
	const map = new Map<string, (p: Vector3) => Vector3>();
	// Thân: nắn theo độ cao, giữ nguyên bề ngang
	const levels: [number, number, number][] = [[0, 0, 0], [H('upperleg01.L').y, 0.9, -H('upperleg01.L').z * HIP.up + HIP.z], [H('spine03').y, 1.066, TRUNK[sex][0]], [H('spine02').y, 1.123, TRUNK[sex][1]], [H('upperarm01.L').y, 1.401, TRUNK[sex][2]], [H('head').y, 1.556 + NECK, TRUNK[sex][3]], [1.722, 1.728, TRUNK[sex][3]]];
	const plain = (p: Vector3) => { let i = 0; while (i < levels.length - 2 && p.y > levels[i + 1][0]) i++; const a = levels[i], b = levels[i + 1], t = (p.y - a[0]) / (b[0] - a[0]), e = Math.min(1, Math.max(0, t)); return new Vector3(p.x, a[1] + (b[1] - a[1]) * t, p.z + a[2] + (b[2] - a[2]) * e); };
	// Thân: mỗi độ cao kéo lưng về sát gai sống, ngực về sát xương ức, sườn về sát xương sườn
	const TK = /^(root|pelvis|spine|breast)/, tw = src.map(() => 0); for (const b in weights) if (TK.test(b)) for (const [i, w] of weights[b]) tw[i] += w;
	const widest: number[] = [], body0 = src.slice(0, N).map(plain), slab = LEVEL.map((y) => { const q = body0.filter((p, i) => Math.abs(p.y - y) < 0.016 && tw[i] > 0.7), c = q.filter((p) => Math.abs(p.x) < 0.02), B = BONE(y), back = Math.min(...c.map((p) => p.z)), front = Math.max(...c.map((p) => p.z)), wide = Math.max(...q.map((p) => p.x)), to = B.back - 0.005, k = B.front === null ? 1 : (B.front + 0.009 - to) / (front - back); widest.push(wide); return [back, to, k, y < 0.98 ? 1 : Math.max(1, (B.wide + (sex === 'male' ? 0.011 : 0.004)) / wide)]; });
	// Eo không thắt gấp ngay trên mào chậu, khỏi thành ngấn mỡ ở cạp quần
	if (sex === 'male') for (let r = 0; r < 40; r++) for (let i = 1; i < 6; i++) { const at = (n: number) => widest[n] * slab[n][3], need = (at(i - 1) + at(i + 1)) / 2 - 0.0025; if (at(i) < need) slab[i][3] = need / widest[i]; }
	for (let i = 0; i < slab.length; i++) if (BONE(LEVEL[i]).front === null) { const n = slab.find((_, j) => j > i && BONE(LEVEL[j]).front !== null)!; slab[i][2] = 1 + (n[2] - 1) * Math.max(0, 1 - (LEVEL[slab.indexOf(n)] - LEVEL[i]) / 0.25); }
	console.log(sex, 'thân', slab.map((a, i) => `${LEVEL[i]}:${((a[1] - a[0]) * 1000).toFixed(0)}/${a[2].toFixed(2)}/${a[3].toFixed(2)}`).join(' '));
	const trunk = (p0: Vector3) => { const p = plain(p0), f = Math.min(LEVEL.length - 1.001, Math.max(0, (p.y - LEVEL[0]) / (LEVEL[1] - LEVEL[0]))), i = f | 0, t = f - i, g = [0, 1, 2, 3].map((k) => slab[i][k] * (1 - t) + slab[i + 1][k] * t), off = Math.max(0, p.y - 1.4) / 0.09, e = Math.max(0, 1 - off); let z = p.z + (g[1] + (p.z - g[0]) * g[2] - p.z) * e; if (sex === 'female' && p.y > 1.12 && p.y < 1.42) { const lim = 0.112; if (z > lim) z = lim + (z - lim) * 0.55; } return new Vector3(p.x * (1 + (g[3] - 1) * e), p.y, z); };
	// Đầu: khớp cằm và chiều sâu với hộp sọ của mình
	const inHead = (b: string) => jointOf(b) === 'head', hw = src.map(() => 0); for (const b in weights) if (inHead(b)) for (const [i, w] of weights[b]) hw[i] += w;
	const face = src.slice(0, N).map(trunk).filter((p, i) => hw[i] > 0.95 && Math.abs(p.x) < 0.012), chin = Math.min(...face.filter((p) => p.z > SKULL.chinZ).map((p) => p.y)), back = Math.min(...face.map((p) => p.z)), brow0 = Math.max(...face.filter((p) => p.y > 1.625 && p.y < 1.66).map((p) => p.z)), ky = (1.728 - SKULL.chin) / (1.728 - chin), kz = (SKULL.brow - SKULL.back) / (brow0 - back);
	console.log(sex, 'cằm', chin.toFixed(3), 'gáy', back.toFixed(3), 'trán', brow0.toFixed(3), 'co', ky.toFixed(2), kz.toFixed(2));
	const skull = (p: Vector3) => { const q = trunk(p); const r = new Vector3(q.x * SKULL.wide, 1.728 + (q.y - 1.728) * ky, SKULL.back + (q.z - back) * kz); return new Vector3(...headFit([r.x, r.y, r.z])); }; for (const b in rig.bones) if (inHead(b)) map.set(b, skull);
	for (const s of ['L', 'R'] as const) {
		const m = s === 'L' ? 1 : -1, w = (j: string, a: V3) => at(`${j}.${s}`, [a[0] * m, a[1], a[2]]), h = (b: string) => H(`${b}.${s}`), t = (b: string) => T(`${b}.${s}`), set = (re: RegExp, f: (p: Vector3) => Vector3) => { for (const b in rig.bones) if (b.endsWith(`.${s}`) && re.test(b)) map.set(b, f); };
		const sh = w('humerus', [0.173, 1.394, -0.006]), el = w('ulna', [0.21, 1.089, -0.008]), wr = w('hand', [0.255, 0.842, 0.015]);
		set(/^clavicle/, trunk); set(/^shoulder/, (p) => trunk(p).add(sh.clone().sub(trunk(h('upperarm01'))).multiplyScalar(0.7)));
		// Hướng ngang ở cánh tay lấy theo mặt phẳng gập khuỷu, để bắp tay không bị xoắn
		const n1 = h('lowerarm01').clone().sub(h('upperarm01')).cross(h('wrist').clone().sub(h('lowerarm01'))), n2 = el.clone().sub(sh).cross(wr.clone().sub(el));
		set(/^upperarm/, fit(seg(h('upperarm01'), h('lowerarm01'), n1), seg(sh, el, n2), ARM[sex]));
		const k1 = h('finger2-1').clone().sub(h('finger5-1')), F = [0, 1, 2, 3].map((i) => finger(i)), k2 = w('hand', F[0][0]).clone().sub(w('hand', F[3][0]));
		set(/^lowerarm01/, fit(seg(h('lowerarm01'), h('wrist'), n1), seg(el, wr, n2), ARM[sex])); set(/^lowerarm02/, fit(seg(h('lowerarm01'), h('wrist'), k1), seg(el, wr, k2), ARM[sex]));
		const mid = (f: (i: number) => Vector3) => [0, 1, 2, 3].reduce((c, i) => c.add(f(i)), new Vector3()).divideScalar(4), palm = fit(seg(h('wrist'), mid((i) => h(`finger${i + 2}-1`)), k1), seg(wr, mid((i) => w('hand', F[i][0])), k2), 1.05);
		set(/^(wrist|metacarpal)/, palm);
		for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { const j = k ? 'finger2' : 'finger1'; set(new RegExp(`^finger${i + 2}-${k + 1}`), fit(seg(h(`finger${i + 2}-${k + 1}`), t(`finger${i + 2}-${k + 1}`), k1), seg(w(j, F[i][k]), w(j, F[i][k + 1]), k2), 0.94)); }
		for (let k = 0; k < 3; k++) { const j = k ? 'thumb' : 'hand'; set(new RegExp(`^finger1-${k + 1}`), fit(seg(h(`finger1-${k + 1}`), t(`finger1-${k + 1}`), k1), seg(w(j, THUMB[k]), w(j, THUMB[k + 1]), k2), 0.96)); }
		const hp = w('femur', [0.09, 0.9, 0]), kn = w('tibia', [0.079, 0.487, -0.008]), an = w('foot', [0.075, 0.08, -0.024]), ball = w('foot', [0.083, 0.02, 0.114]);
		set(/^upperleg/, fit(seg(h('upperleg01'), h('lowerleg01'), Z), seg(hp.clone().add(new Vector3(0.012 * m, 0, HIP.z)), kn.clone().add(new Vector3(0, 0, -0.004)), Z), LEG[sex])); set(/^lowerleg/, fit(seg(h('lowerleg01'), h('foot'), Z), seg(kn.clone().add(new Vector3(0, 0, -0.004)), an.clone().add(new Vector3(0, 0, 0.004)), Z), LEG[sex]));
		const up = new Vector3(0, 1, 0), toes = [1, 2, 3, 4, 5].reduce((c, i) => c.add(h(`toe${i}-1`)), new Vector3()).divideScalar(5), foot = fit(seg(h('foot'), toes, up), seg(an, ball, up), 1), sole = (p: Vector3) => { const q = foot(p); if (q.y < 0.045) q.y -= 0.007 * Math.min(1, Math.max(0, (0.03 - q.z) / 0.05)); return q; }; set(/^foot/, sole); const tips = [1, 2, 3].reduce((c, i) => c.add(t(`toe${i}-${i === 1 ? 2 : 3}`)), new Vector3()).divideScalar(3), ta = foot(toes), tb = w('foot', [0.075, 0.012, 0.196]); set(/^toe/, fit(seg(toes, tips, up), seg(ta, tb, up), 1.03));
	}
	// Mỗi điểm: trộn các phép nắn theo đúng trọng số khớp gốc, rồi gộp trọng số về khớp của mình
	const W: Map<string, number>[] = src.map(() => new Map()); for (const b in weights) for (const [i, w] of weights[b]) W[i].set(b, (W[i].get(b) ?? 0) + w);
	const out = src.map((p, i) => { const r = new Vector3(); let s = 0; for (const [b, w] of W[i]) { r.addScaledVector((map.get(b) ?? trunk)(p), w); s += w; } return s ? r.divideScalar(s) : trunk(p); });
	const J4 = W.map((m) => { const q = new Map<number, number>(); for (const [b, w] of m) { const j = JOINT_INDEX.get(jointOf(b))!; q.set(j, (q.get(j) ?? 0) + w); } return q; });
	// Da sau vai trượt theo xương bả vai, để góc dưới xương bả không chọc ra khi giơ tay
	for (const s of ['L', 'R'] as const) { const j = JOINT_INDEX.get(`scapula.${s}`)!, m = s === 'L' ? 1 : -1, tx = JOINT_INDEX.get('thorax')!, bump = (x: number, a: number, b: number, e: number) => Math.min(1, Math.max(0, (x - a) / e), Math.max(0, (b - x) / e)); out.forEach((p, i) => { const x = p.x * m, w = J4[i].get(tx) ?? 0; if (i >= N && !w) return; const k = 0.7 * bump(x, 0.03, 0.4, 0.06) * bump(p.y, 1.17, 1.6, 0.07) * bump(-p.z, -0.02, 1, 0.06); if (k > 0 && w > 0) { J4[i].set(tx, w * (1 - k)); J4[i].set(j, (J4[i].get(j) ?? 0) + w * k); } }); }
	const parts: Part[] = [];
	const emit = (kind: number, faces: [number, number][][], P: Vector3[], uv: [number, number][], w: Map<number, number>[], tile?: V3) => {
		// Pháp tuyến tính trên lưới chưa tách theo UV để không lộ đường may
		const N = P.map(() => new Vector3()), a = new Vector3(), b = new Vector3(); for (const f of faces) for (let k = 1; k < f.length - 1; k++) { a.subVectors(P[f[k][0]], P[f[0][0]]); b.subVectors(P[f[k + 1][0]], P[f[0][0]]); a.cross(b); for (const i of [0, k, k + 1]) N[f[i][0]].add(a); }
		const p: Part = { kind, pos: [], nor: [], uv: [], ji: [], jw: [], idx: [] }, seen = new Map<string, number>();
		const id = ([i, t]: [number, number]) => { const key = `${i}/${t}`; let n = seen.get(key); if (n !== undefined) return n; n = p.pos.length / 3; seen.set(key, n); p.pos.push(...P[i].toArray()); p.nor.push(...N[i].normalize().toArray()); const [u, v0] = uv[t] ?? [0, 0]; p.uv.push(...(tile ? [tile[0] + u * tile[2], v0] : [u, v0]));
			const o = [...w[i]].sort((x, y) => y[1] - x[1]).slice(0, 4), s = o.reduce((c, x) => c + x[1], 0) || 1; let left = 255; for (let k = 0; k < 4; k++) { const q = k < o.length ? (k === o.length - 1 ? left : Math.min(left, Math.round((o[k][1] / s) * 255))) : 0; left -= q; p.ji.push(o[k]?.[0] ?? 0); p.jw.push(q); } return n; };
		for (const f of faces) for (let k = 1; k < f.length - 1; k++) p.idx.push(id(f[0]), id(f[k]), id(f[k + 1]));
		parts.push(p);
	};
	emit(0, base.f.get('body')!, out, base.t, J4);
	// Đồ tập: lấy từ lớp áo bó có sẵn, cắt theo vùng
	const tights = base.f.get('helper-tights')!, mid = (f: [number, number][]) => f.reduce((c, [i]) => c.add(out[i]), new Vector3()).divideScalar(f.length), inArm = (f: [number, number][]) => f.some(([i]) => [...W[i]].some(([b, w]) => w > 0.35 && /^(upperarm|lowerarm|wrist|finger)/.test(b)));
	const cloth = tights.filter((f) => { const c = mid(f); if (c.y < 1.1 ? inArm(f) || f.some(([i]) => Math.abs(out[i].x) > 0.2) : f.some(([i]) => [...W[i]].some(([b, w]) => w > 0.62 && /^(upperarm|lowerarm|wrist|meta|finger)/.test(b)))) return false; return (c.y < WAIST[sex] + 0.03 && c.y > HEM[sex] - 0.1) || (sex === 'female' && c.y > 1.12 && c.y < 1.5); });
	// Cạp quần ôm sát da: kéo điểm vải ở eo về cách mặt da 3 mm
	{
		const nb = out.map(() => new Vector3()), a = new Vector3(), b = new Vector3(); for (const f of base.f.get('body')!) for (let k = 1; k < f.length - 1; k++) { a.subVectors(out[f[k][0]], out[f[0][0]]); b.subVectors(out[f[k + 1][0]], out[f[0][0]]); a.cross(b); for (const i of [0, k, k + 1]) nb[f[i][0]].add(a); }
		const near = [...new Set(base.f.get('body')!.flat().map(([i]) => i))].filter((i) => out[i].y > 0.88 && out[i].y < 1.14 && Math.abs(out[i].x) < 0.22 && [...J4[i]].reduce((c, [j, w]) => c + (/^(pelvis|lum|thorax|femur)/.test(JOINTS[j].name) ? w : 0), 0) > 0.7);
		for (const i of new Set(cloth.flat().map(([i]) => i))) { const p = out[i], w = Math.min(1, Math.max(0, (p.y - WAIST[sex] + 0.055) / 0.035)); if (!w || p.y > 1.1) continue; let j = -1, d = 1; for (const q of near) { const e = out[q].distanceTo(p); if (e < d) { d = e; j = q; } } const n = nb[j].normalize(); p.addScaledVector(n, (0.003 - a.subVectors(p, out[j]).dot(n)) * w); J4[i] = new Map(w > 0.5 ? J4[j] : J4[i]); }
	}
	emit(1, cloth, out, base.t, J4);
	// Vật đi kèm (mắt, mày, mi, tóc): mỗi điểm bám ba điểm của thân, theo tệp .mhclo
	const wear = (kind: number, name: string, tile?: V3, keep: (p: Vector3) => boolean = () => true) => {
		const o = obj(`${name}.obj`), L = text(`${name}.mhclo`).split('\n').filter((l) => l.trim() && !l.startsWith('material')), sc = ['x', 'y', 'z'].map((a, k) => { const m = L.find((l) => l.startsWith(`${a}_scale`))!.split(/\s+/); return Math.abs(v[+m[1]][k] - v[+m[2]][k]) / +m[3]; }), at0 = L.findIndex((l) => l.startsWith('verts')) + 1, P: Vector3[] = [], w: Map<number, number>[] = [];
		for (let i = 0; i < o.v.length; i++) {
			const q = L[at0 + i].trim().split(/\s+/).map(Number), one = q.length < 6, r = one ? [q[0]] : q.slice(0, 3), k = one ? [1] : q.slice(3, 6), p = new Vector3(), m = new Map<number, number>();
			r.forEach((b, n) => { p.addScaledVector(out[b], k[n]); for (const [j, x] of J4[b]) m.set(j, (m.get(j) ?? 0) + x * Math.max(0, k[n])); }); if (!one) p.add(new Vector3(q[6] * sc[0], q[7] * sc[1], q[8] * sc[2]).multiplyScalar(g * HEAD));
			P.push(p); w.push(kind === 3 ? hang(p, m) : new Map([[JOINT_INDEX.get('head')!, 1]]));
		}
		emit(kind, [...o.f.values()].flat().filter((f) => f.every(([i]) => keep(P[i]))), P, o.t, w, tile);
	};
	const head = JOINT_INDEX.get('head')!, hang = (_: Vector3, __: Map<number, number>) => new Map([[head, 1]]);
	wear(2, 'high-poly', [0, 0, 1 / 3]); wear(4, brow, [1 / 3, 0, 1 / 3]); wear(4, lash, [2 / 3, 0, 1 / 3]); wear(3, hair);
	const trunkOnly = out.slice(0, N).filter((_, i) => [...J4[i]].some(([j, w]) => w > 0.6 && ['pelvis', 'lum1', 'lum2', 'thorax'].includes(JOINTS[j].name)));
	console.log(sex, 'đáy bàn chân', Math.min(...out.slice(0, N).map((p) => p.y)).toFixed(4), 'đỉnh', Math.max(...out.slice(0, N).map((p) => p.y)).toFixed(3));
	for (const y of [0.95, 1.05, 1.15, 1.25, 1.35]) { const q = trunkOnly.filter((p) => Math.abs(p.y - y) < 0.012); console.log(`  y ${y}: rộng ${Math.max(...q.map((p) => p.x)).toFixed(3)} trước ${Math.max(...q.map((p) => p.z)).toFixed(3)} sau ${Math.min(...q.map((p) => p.z)).toFixed(3)}`); }
	const hd = out.slice(0, N).filter((p, i) => p.y > 1.64 && p.y < 1.66 && (J4[i].get(head) ?? 0) > 0.9); console.log('  sọ', Math.max(...hd.map((p) => p.x)).toFixed(3), Math.min(...hd.map((p) => p.z)).toFixed(3), Math.max(...hd.map((p) => p.z)).toFixed(3));
	// ── Ghi ──
	const chunks: Buffer[] = [], head0 = Buffer.alloc(4); head0.writeUInt32LE(parts.length); chunks.push(head0);
	for (const p of parts) {
		const n = p.pos.length / 3, T = p.idx.length, b = Buffer.alloc(12 + n * 21 + T * 4); b.writeUInt32LE(p.kind, 0); b.writeUInt32LE(n, 4); b.writeUInt32LE(T, 8); let o = 12;
		const i16 = (a: number[], w: number, k: number, f: (x: number) => number) => { let last = 0; for (let i = 0; i < n; i++) { const q = Math.round(f(a[i * w + k])); b.writeInt16LE(((q - last + 32768) & 65535) - 32768, o); o += 2; last = q; } };
		for (let k = 0; k < 3; k++) i16(p.pos, 3, k, (x) => (x - (k === 1 ? 0.9 : 0)) * 32000); for (let k = 0; k < 2; k++) i16(p.uv, 2, k, (x) => Math.min(1, Math.max(0, x)) * 65535 - 32768);
		for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) b.writeInt8(Math.round(p.nor[i * 3 + k] * 127), o++); for (const a of [p.ji, p.jw]) for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) b.writeUInt8(a[i * 4 + k], o++);
		for (let i = 0, last = 0; i < T; i++) { b.writeInt32LE(p.idx[i] - last, o); o += 4; last = p.idx[i]; } chunks.push(b); console.log(`  phần ${p.kind}: ${n} đỉnh, ${T / 3} tam giác`);
	}
	const z = gzipSync(Buffer.concat(chunks), { level: 9 }); writeFileSync(`static/model/body-${sex[0]}.bin`, z); console.log(`  ${(z.length / 1024).toFixed(0)} KB`);
}
/** Dời thân theo trục trước sau ở eo, lưng dưới, ngực, đầu, để da ôm cân quanh lồng ngực và sọ */
/** Mốc hộp sọ của mình, đã cộng bề dày da */
const SKULL = { chin: 1.497, chinZ: 0.045, back: -0.109, brow: 0.0965, wide: 1.03 };
const LEVEL = Array.from({ length: 11 }, (_, i) => 0.9 + i * 0.05);
/** Xương của mình ở mỗi độ cao: sau, trước (chỉ nơi có xương ức), rộng */
const bones = (() => { const b = gunzipSync(readFileSync('static/model/bones.bin')), n = b.readUInt32LE(0), P = [0, 1, 2].map((k) => { const a = new Float32Array(n); let q = 0; for (let i = 0; i < n; i++) { q = ((q + b.readInt16LE(8 + (n * k + i) * 2) + 32768) & 65535) - 32768; a[i] = (q + (k === 1 ? 28000 : 0)) / 32000; } return a; }), out: Vector3[] = []; for (let i = 0; i < n; i++) if (['pelvis', 'lum1', 'lum2', 'thorax'].includes(JOINTS[b.readUInt8(8 + n * 11 + i)].name)) out.push(new Vector3(P[0][i], P[1][i], P[2][i])); return out; })();
function BONE(y: number) { const q = bones.filter((p) => Math.abs(p.y - y) < 0.016), c = q.filter((p) => Math.abs(p.x) < 0.02); return { back: Math.min(...c.map((p) => p.z)), front: y > 1.19 ? Math.max(...c.map((p) => p.z)) : null, wide: Math.max(...q.map((p) => p.x)) }; }
/** Nét mặt: tự phối từ các núm chỉnh có sẵn, không theo mặt người thật nào */
const pair = (n: string, k: number) => ({ [`l-${n}`]: k, [`r-${n}`]: k });
const FACE = {
	male: { 'head-square': 0.35, 'head-rectangular': 0.2, 'head-fat-decr': 0.3, 'chin-width-incr': 0.4, 'chin-prominent-incr': 0.35, 'chin-bones-incr': 0.4, 'nose-scale-horiz-decr': 0.25, 'nose-volume-decr': 0.25, 'mouth-angles-up': 0.45, 'mouth-scale-horiz-incr': 0.2, 'eyebrows-trans-down': 0.2, 'neck-scale-horiz-incr': 0.6, 'neck-scale-depth-incr': 0.4, ...pair('cheek-bones-incr', 0.5), ...pair('cheek-volume-decr', 0.4) },
	female: { 'head-oval': 0.45, 'head-fat-decr': 0.25, 'chin-triangle': 0.35, 'chin-width-decr': 0.3, 'nose-scale-horiz-decr': 0.45, 'nose-width3-decr': 0.3, 'nose-volume-decr': 0.4, 'nose-point-up': 0.25, 'mouth-angles-up': 0.55, 'mouth-upperlip-volume-incr': 0.45, 'mouth-lowerlip-volume-incr': 0.4, 'eyebrows-angle-down': 0.35, 'eyebrows-trans-up': 0.3, ...pair('cheek-bones-incr', 0.45), ...pair('cheek-volume-decr', 0.2), ...pair('eye-scale-incr', 0.35), ...pair('eye-corner2-up', 0.3) }
} as Record<'male' | 'female', Record<string, number>>;
const SHAPE = { male: { muscle: 1, lean: 0.45, ideal: 0.7 }, female: { muscle: 0.6, lean: 0.4, ideal: 0.7 } } as const;
const AGE = { male: 0.14, female: 0.0 } as const, TRUNK = { male: [-0.03, -0.022, -0.032, -0.046], female: [-0.05, -0.045, -0.045, -0.045] } as const, HIP = { up: 1, z: -0.036 } as const, ARM = { male: 1, female: 1 } as const, LEG = { male: 1.05, female: 1.04 } as const, WAIST = { male: 1.0, female: 1.045 } as const, HEM = { male: 0.7, female: 0.76 } as const;

// Chọn tư thế gốc gần dáng đứng của MakeHuman nhất: in ra để chép vào rig.ts
if (process.argv[3] === '--bind') {
	const v = base.v.map((p) => [...p] as V3); add(v, 'asian-male-young', 1); add(v, 'universal-male-young-averagemuscle-averageweight', 1);
	const J = (n: string) => { const c = new Vector3(); for (const k of rig.joints[n]) c.add(new Vector3(...v[k])); return c.divideScalar(rig.joints[n].length); }, H = (b: string) => J(`${b}.L____head`), d = (a: Vector3, b: Vector3) => b.clone().sub(a).normalize();
	const want: [Vector3, number][] = [[d(H('upperarm01'), H('lowerarm01')), 1], [d(H('lowerarm01'), H('wrist')), 1], [d(H('wrist'), H('finger3-1')), 0.6], [d(H('finger5-1'), H('finger2-1')), 0.6], [d(H('finger3-1'), J('finger3-3.L____tail')), 0.4], [d(H('upperleg01'), H('lowerleg01')), 1], [d(H('lowerleg01'), H('foot')), 1], [d(H('foot'), H('toe3-1')), 0.3]];
	let best: Record<string, number> = { elev: 41, plane: 90, arot: 0, elbow: 35, pron: 60, wrist: 0, grip: 0.1, habd: 7, hrot: 0, hip: 0, knee: 0 };
	const cost = (p: Record<string, number>) => { const w = world({ ...p, flat: 0 }), W = (j: string, a: V3) => w(`${j}.L`, a), s = W('humerus', [0.173, 1.394, -0.006]), e = W('ulna', [0.21, 1.089, -0.008]), h = W('hand', [0.255, 0.842, 0.015]), f = finger(1), k = W('tibia', [0.079, 0.487, -0.008]), an = W('foot', [0.075, 0.08, -0.01]); const got = [d(s, e), d(e, h), d(h, W('hand', f[0])), d(W('hand', finger(3)[0]), W('hand', finger(0)[0])), d(W('hand', f[0]), W('finger2', f[3])), d(W('femur', [0.09, 0.9, 0]), k), d(k, an), d(an, W('foot', [0.085, 0.018, 0.114]))]; return got.reduce((c, g, i) => c + g.distanceToSquared(want[i][0]) * want[i][1], 0) + (p.hip ** 2 + p.knee ** 2) * 1e-5; };
	let c = cost(best); for (let st = 16; st > 0.2; st /= 2) for (let it = 0; it < 12; it++) for (const k in best) for (const s of [st, -st]) { const q = { ...best, [k]: best[k] + (k === 'grip' ? s / 80 : s) }, e = cost(q); if (e < c) { c = e; best = q; } }
	console.log('BIND', JSON.stringify(best), c.toFixed(4)); process.exit();
}
build('male', 'short02', 'eyebrow001', 'eyelashes01'); build('female', 'ponytail01', 'eyebrow001', 'eyelashes02');
