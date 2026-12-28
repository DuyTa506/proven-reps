/** Đo cơ và xương so với thân ngoài: chỗ nào nhô ra khỏi da, theo từng cơ và từng tư thế. Chạy: node scripts/fit-body.ts [m|f] */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { Matrix4, Vector3 } from 'three';
import { existsSync, writeFileSync } from 'node:fs';
import { applyPose, BIND, buildBones, fullPose, headFit, JOINTS, type Pose } from '../src/lib/body/rig.ts';
import { ALONG, Fibres, type Fit } from '../src/lib/body/own/fibres.ts';
import { FLESH } from '../src/lib/body/own/flesh.ts';
import { unpackBody } from '../src/lib/body/body.ts';

const sex = process.argv[2] ?? 'm', buf = gunzipSync(readFileSync(`static/model/body-${sex}.bin`)), skin = unpackBody(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) as ArrayBuffer).find((p) => p.kind === 0)!.geo;
const P = skin.attributes.position, N = skin.attributes.normal, aJ = skin.attributes.aJ, aW = skin.attributes.aW, inv = buildBones(), rest = inv.bones.map((b) => b.matrixWorld.clone().invert());
applyPose(inv, fullPose({})); const mats = (p: Pose) => { const s = buildBones(); applyPose(s, fullPose(p)); return s.bones.map((b, i) => new Matrix4().multiplyMatrices(b.matrixWorld, new Matrix4().makeTranslation(-JOINTS[i].at[0], -JOINTS[i].at[1], -JOINTS[i].at[2]))); };
void rest; const bind = mats(BIND).map((m) => m.invert()), left = FLESH.map((def, sid) => ({ def, sid, side: 'L' as const })), file = 'src/lib/body/own/fit.json', { v: _, ...all }: Record<string, Fit> = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}, make = (f?: Fit) => new Fibres(left, (n) => JOINTS.findIndex((j) => j.name === n), JOINTS.map(() => new Matrix4()), f), solve = process.argv[3] === '--ghi';
const top = Array.from({ length: P.count }, (_, i) => { let b = 0; for (let k = 1; k < 4; k++) if (aW.getComponent(i, k) > aW.getComponent(i, b)) b = k; return aJ.getComponent(i, b); });
/** Chỉ so với da của chính vùng đó: khớp của cơ cùng khớp liền kề, bỏ bên phải */
const near = (js: Iterable<number>) => { const r = new Set(js); for (const j of [...r]) JOINTS.forEach((o, i) => { if (!o.name.endsWith('.R') && (o.parent === JOINTS[j].name || JOINTS[j].parent === o.name)) r.add(i); }); return r; };
const DEEP = 0.032, GAP = 0.0035;
/** Da ở một tư thế, kèm hàm tìm điểm da gần nhất */
function shell(M: Matrix4[]) {
	const K = M.map((m, i) => new Matrix4().multiplyMatrices(m, bind[i])), V: Vector3[] = [], W: Vector3[] = [], a = new Vector3();
	for (let i = 0; i < P.count; i++) { const v = new Vector3(), n = new Vector3(); for (let k = 0; k < 4; k++) { const w = aW.getComponent(i, k); if (!w) continue; const m = K[aJ.getComponent(i, k)]; v.addScaledVector(a.fromBufferAttribute(P, i).applyMatrix4(m), w); n.addScaledVector(a.fromBufferAttribute(N, i).transformDirection(m), w); } V.push(v); W.push(n.normalize()); }
	const cell = 0.03, grid = new Map<string, number[]>(); V.forEach((v, i) => { const k = `${Math.floor(v.x / cell)},${Math.floor(v.y / cell)},${Math.floor(v.z / cell)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push(i); });
	return (q: Vector3, js: Set<number>) => { let b = -1, d = 1; const X = Math.floor(q.x / cell), Y = Math.floor(q.y / cell), Z = Math.floor(q.z / cell); for (let r = 1; r < 4 && b < 0; r++) for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) for (const i of grid.get(`${X + x},${Y + y},${Z + z}`) ?? []) { if (!js.has(top[i])) continue; const e = V[i].distanceTo(q); if (e < d) { d = e; b = i; } } return b < 0 ? null : { e: a.subVectors(q, V[b]).dot(W[b]), n: W[b] }; };
}
const jid = (n: string) => JOINTS.findIndex((j) => j.name === n || j.name === `${n}.L`), pointsOf = (def: (typeof FLESH)[number]) => def.rows.map((r) => r.split(',').map((x) => { const [n, ...p] = x.trim().split(' '); return { j: jid(n), p: new Vector3(...(n === 'head' ? headFit([+p[0], +p[1], +p[2]]) : [+p[0], +p[1], +p[2]])) }; })), areas = FLESH.map((def) => near(pointsOf(def).flat().map((x) => x.j)));
/** Các điểm trên mặt ngoài của từng cơ */
function* surface(D: Float32Array, M: Matrix4[]) {
	let row = 0;
	for (const { def, sid } of left) {
		const R = Math.max(2, def.rows.length), solo = def.rows.length === 1, pt = (r: number, i: number) => new Vector3().fromArray(D, ((row + r) * ALONG + i) * 4), o = def.out.split(' '), od = new Vector3(+o[1], +o[2], +o[3]).transformDirection(M[jid(o[0])]);
		for (let i = 2; i < ALONG - 2; i++) for (let r = 0; r < R; r++) { const u = pt(Math.min(R - 1, r + 1), i).sub(pt(Math.max(0, r - 1), i)), n = u.cross(pt(r, i + 1).sub(pt(r, i - 1))).normalize(); if (n.dot(od) < 0) n.negate(); const t = D[((row + r) * ALONG + i) * 4 + 3], c = solo ? pt(0, i).add(pt(1, i)).multiplyScalar(0.5) : pt(r, i); yield { sid, r, f: i / (ALONG - 1), q: c.addScaledVector(n, solo ? t : r === 0 || r === R - 1 ? 0 : t * 1.45) }; }
		row += R;
	}
}
if (solve) {
	const M = mats(BIND), skinAt = shell(M), fit: Fit = left.map(({ def }) => [100, ...pointsOf(def).flat().flatMap(() => [0, 0, 0])]), turn = M.map((m) => m.clone().invert());
	for (let it = 0; it < 7; it++) {
		const f = make(fit); f.update(M, null); const S = [...surface(f.tex.image.data as Float32Array, M)].map((s) => ({ ...s, e: skinAt(s.q, areas[s.sid])?.e ?? -1 })); f.dispose();
		const bad = S.filter((s) => s.e > -GAP); console.log('vòng', it, 'số điểm nhô', S.filter((s) => s.e > 0).length, 'tệ nhất', Math.round(Math.max(...bad.map((s) => s.e)) * 1000), 'mm');
		left.forEach(({ def, sid }) => {
			const mine = S.filter((s) => s.sid === sid && s.e > -DEEP), over = mine.map((s) => Math.max(0, s.e + GAP)); if (over.length) { const m = over.sort((a, b) => b - a)[Math.floor(over.length * 0.2)]; if (m > 0.002 && def.l !== 3) fit[sid][0] = Math.max(58, Math.round(fit[sid][0] * (1 - Math.min(0.14, m * 7)))); }
			let at = 1; for (const { j, p } of pointsOf(def).flat()) {
				const q = p.clone().add(new Vector3(fit[sid][at], fit[sid][at + 1], fit[sid][at + 2]).divideScalar(1e4)).applyMatrix4(M[j]), s = skinAt(q, areas[sid]);
				if (s) { let E = s.e; for (const b of bad) { const d = b.q.distanceTo(q); if (d < 0.034) E = Math.max(E, b.e - Math.max(0, d - 0.022) * 1.5); } if (E > -GAP && s.e > -DEEP) { const to = -DEEP + ((s.e + DEEP) * (DEEP - GAP)) / (E + DEEP), v = s.n.clone().multiplyScalar((to - s.e) * 0.6 * 1e4).transformDirection(turn[j]).multiplyScalar(Math.abs(to - s.e) * 0.6 * 1e4); for (let k = 0; k < 3; k++) fit[sid][at + k] = Math.round(fit[sid][at + k] + v.getComponent(k)); } }
				at += 3;
			}
		});
	}
	all[sex] = fit; const h = createHash('sha256'); for (const s of ['m', 'f']) for (const n of [`body-${s}.bin`, `skin-${s}.webp`, `hair-${s}.webp`, `face-${s}.webp`]) h.update(readFileSync(`static/model/${n}`));
	writeFileSync(file, `{\n"v": "${h.digest('hex').slice(0, 10)}",\n${Object.entries(all).map(([k, v]) => `"${k}": [\n${v.map((r) => JSON.stringify(r)).join(',\n')}\n]`).join(',\n')}\n}\n`);
}
const fib = make(all[sex]);
const poses: Record<string, Pose> = { goc: BIND, dung: {}, giang: { elev: 90, plane: 90 }, treo: { elev: 172, plane: 60 }, ngoi: { hip: 90, knee: 100 }, gap: { elbow: 120 } }, worst = new Map<number, Record<string, number>>();
for (const [name, p] of Object.entries(poses)) {
	const M = mats(p), skinAt = shell(M);
	if (name === 'goc') { const b = gunzipSync(readFileSync('static/model/bones.bin')), n = b.readUInt32LE(0), A = new Float32Array(n * 3), by = new Map<number, [number, string]>(); for (let k = 0; k < 3; k++) { let q = 0; for (let i = 0; i < n; i++) { q = ((q + b.readInt16LE(8 + (n * k + i) * 2) + 32768) & 65535) - 32768; A[i * 3 + k] = (q + (k === 1 ? 28000 : 0)) / 32000; } }
		for (let i = 0; i < n; i += 5) { const id = b.readUInt8(8 + n * 10 + i), j = b.readUInt8(8 + n * 11 + i), q = new Vector3().fromArray(A, i * 3), at = q.toArray().map((x) => x.toFixed(3)), e = JOINTS[j].name.endsWith('.R') ? 0 : (skinAt(q.applyMatrix4(M[j]), near([j]))?.e ?? 0); if (e > (by.get(id)?.[0] ?? 0.001)) by.set(id, [e, `${JOINTS[j].name} ${at}`]); }
		console.log('xương nhô (mm):', [...by.values()].sort((x, y) => y[0] - x[0]).slice(0, 24).map(([e, k]) => `${Math.round(e * 1000)} ${k}`).join(' | ')); }
	fib.update(M, null);
	for (const s of surface(fib.tex.image.data as Float32Array, M)) { const w = worst.get(s.sid) ?? {}, e = Math.round((skinAt(s.q, areas[s.sid])?.e ?? -1) * 1000); w[name] = Math.max(w[name] ?? -99, e); worst.set(s.sid, w); }
}
console.log('mm nhô ra:', Object.keys(poses).join(' ')); for (const [k, w] of [...worst].filter(([, w]) => Math.max(...Object.values(w)) > 4).sort((a, b) => Math.max(...Object.values(b[1])) - Math.max(...Object.values(a[1])))) console.log(Object.values(w).map((x) => String(x).padStart(4)).join(''), k, FLESH[k].vi ?? FLESH[k].id, all[sex]?.[k][0] ?? '');
