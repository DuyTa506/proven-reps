/**
 * In khối cơ của chính bộ cơ trong app lên mặt da: đo từ da xuống cơ và xương ở từng điểm ảnh, bỏ phần dày mỏng chung, còn lại là múi và rãnh.
 * Chạy sau fit-body: node scripts/bake-relief.ts m|f. Ghi static/model/relief-{m,f}.webp: màu là độ nghiêng thêm của pháp tuyến, độ trong là độ sâu rãnh.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Matrix4, Vector3 } from 'three';
import { applyPose, BIND, buildBones, fullPose, JOINTS } from '../src/lib/body/rig.ts';
import { ALONG, Fibres, type Fit } from '../src/lib/body/own/fibres.ts';
import { FLESH } from '../src/lib/body/own/flesh.ts';
import { unpackBody } from '../src/lib/body/body.ts';

const sex = process.argv[2] ?? 'm', S = 1024, FAR = 0.03, file = 'src/lib/body/own/fit.json';
const b = gunzipSync(readFileSync(`static/model/body-${sex}.bin`)), skin = unpackBody(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer).find((p) => p.kind === 0)!.geo;
const rig = buildBones(); applyPose(rig, fullPose(BIND)); const M = rig.bones.map((o, i) => new Matrix4().multiplyMatrices(o.matrixWorld, new Matrix4().makeTranslation(-JOINTS[i].at[0], -JOINTS[i].at[1], -JOINTS[i].at[2])));

// ── Lưới tam giác của cơ và xương bên trái ở tư thế gốc ──
const T: number[] = [], tri = (...p: number[][]) => { for (const q of p) T.push(q[0], q[1], q[2]); };
const fib = new Fibres(FLESH.map((def, sid) => ({ def, sid, side: 'L' as const })), (n) => JOINTS.findIndex((j) => j.name === n), JOINTS.map(() => new Matrix4()), (JSON.parse(readFileSync(file, 'utf8')) as Record<string, Fit>)[sex]);
fib.update(M, null); const D = fib.tex.image.data as Float32Array; let row = 0;
for (const def of FLESH) {
	const R = Math.max(2, def.rows.length), solo = def.rows.length === 1, Q = solo ? 10 : (R - 1) * 5 + 1, o = def.out.split(' '), od = new Vector3(+o[1], +o[2], +o[3]).transformDirection(M[JOINTS.findIndex((j) => j.name === o[0] || j.name === `${o[0]}.L`)]);
	const at = (r: number, i: number) => { const k = ((row + Math.min(R - 1, Math.max(0, r))) * ALONG + Math.min(ALONG - 1, Math.max(0, i))) * 4; return [D[k], D[k + 1], D[k + 2], D[k + 3]]; };
	// Cùng công thức với chương trình dựng cơ trên card đồ hoạ (viewer.ts)
	const pt = (q: number, i: number) => { const v = (q / (Q - 1)) * 2 - 1, x = (0.5 + v / 2) * (R - 1), r = Math.min(Math.floor(x), R - 2), t = x - r, [a, e, c, d] = [-1, 0, 1, 2].map((k) => at(r + k, i)), C = [0, 1, 2, 3].map((k) => 0.5 * (2 * e[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * e[k] + 4 * c[k] - d[k]) * t * t + (3 * e[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)), U = new Vector3(...[0, 1, 2].map((k) => c[k] - a[k] + 2 * (2 * a[k] - 5 * e[k] + 4 * c[k] - d[k]) * t + 3 * (3 * e[k] - a[k] - 3 * c[k] + d[k]) * t * t) as [number, number, number]), n1 = at(r, i + 1), n2 = at(r + 1, i + 1), p1 = at(r, i - 1), p2 = at(r + 1, i - 1), N = U.cross(new Vector3(...[0, 1, 2].map((k) => (n1[k] - p1[k]) * (1 - t) + (n2[k] - p2[k]) * t) as [number, number, number])).normalize(); if (N.dot(od) < 0) N.negate(); const h = (solo ? 1 : 1.45) * C[3] * Math.sqrt(Math.max(0, 1 - Math.abs(v) ** (solo ? 2 : 2.8))); return [C[0] + N.x * h, C[1] + N.y * h, C[2] + N.z * h]; };
	let last: number[][] | null = null; for (let i = 0; i < ALONG; i++) { const now = Array.from({ length: Q }, (_, q) => pt(q, i)); if (last) for (let q = 0; q < Q - 1; q++) { tri(last[q], last[q + 1], now[q]); tri(now[q], last[q + 1], now[q + 1]); } last = now; }
	row += R;
}
{
	const z = gunzipSync(readFileSync('static/model/bones.bin')), n = z.readUInt32LE(0), t = z.readUInt32LE(4), A = new Float32Array(n * 3), v = new Vector3(); for (let k = 0; k < 3; k++) { let q = 0; for (let i = 0; i < n; i++) { q = ((q + z.readInt16LE(8 + (n * k + i) * 2) + 32768) & 65535) - 32768; A[i * 3 + k] = (q + (k === 1 ? 28000 : 0)) / 32000; } }
	const P = Array.from({ length: n }, (_, i) => v.fromArray(A, i * 3).applyMatrix4(M[z.readUInt8(8 + n * 11 + i)]).toArray()), id: number[] = []; for (let i = 0, q = 0; i < t; i++) id.push((q += z.readInt32LE(8 + n * 12 + i * 4)));
	for (let i = 0; i < t; i += 3) if (P[id[i]][0] > -0.02) tri(P[id[i]], P[id[i + 1]], P[id[i + 2]]);
}
const CELL = 0.012, grid = new Map<number, number[]>(), key = (x: number, y: number, z: number) => (x + 200) * 160000 + (y + 100) * 400 + z + 200;
for (let t = 0; t < T.length; t += 9) { const lo = [0, 1, 2].map((k) => Math.floor(Math.min(T[t + k], T[t + 3 + k], T[t + 6 + k]) / CELL)), hi = [0, 1, 2].map((k) => Math.floor(Math.max(T[t + k], T[t + 3 + k], T[t + 6 + k]) / CELL)); for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) { const k = key(x, y, z), g = grid.get(k); if (g) g.push(t); else grid.set(k, [t]); } }
/** Từ một điểm trên da đi thẳng vào trong, bao xa thì gặp cơ hoặc xương */
function depth(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
	const OUT = 0.012, ox = x + nx * OUT, oy = y + ny * OUT, oz = z + nz * OUT; let best = FAR + OUT, seen = -1;
	for (let s = 0; s <= FAR + OUT; s += CELL / 3) {
		if (s > best + CELL) break; const k = key(Math.floor((ox - nx * s) / CELL), Math.floor((oy - ny * s) / CELL), Math.floor((oz - nz * s) / CELL)); if (k === seen) continue; seen = k;
		for (const t of grid.get(k) ?? []) {
			const ax = T[t], ay = T[t + 1], az = T[t + 2], e1x = T[t + 3] - ax, e1y = T[t + 4] - ay, e1z = T[t + 5] - az, e2x = T[t + 6] - ax, e2y = T[t + 7] - ay, e2z = T[t + 8] - az, px = -ny * e2z + nz * e2y, py = -nz * e2x + nx * e2z, pz = -nx * e2y + ny * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
			const tx = ox - ax, ty = oy - ay, tz = oz - az, u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue; const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, w = -(nx * qx + ny * qy + nz * qz) / det; if (w < 0 || u + w > 1) continue; const d = (e2x * qx + e2y * qy + e2z * qz) / det; if (d > 0 && d < best) best = d;
		}
	}
	return best - OUT;
}

// ── Trải da theo ảnh, đo độ sâu ở từng điểm ảnh ──
const n = S * S, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), on = new Uint8Array(n), h = new Float32Array(n), P = skin.attributes.position.array, N = skin.attributes.normal.array, UV = skin.attributes.uv.array, I = skin.index!.array;
for (let t = 0; t < I.length; t += 3) {
	const v = [I[t], I[t + 1], I[t + 2]], X = v.map((i) => UV[i * 2] * S), Y = v.map((i) => (1 - UV[i * 2 + 1]) * S), A = (X[1] - X[0]) * (Y[2] - Y[0]) - (X[2] - X[0]) * (Y[1] - Y[0]); if (Math.abs(A) < 1e-9) continue;
	for (let y = Math.max(0, Math.floor(Math.min(...Y) - 0.5)); y <= Math.min(S - 1, Math.max(...Y)); y++) for (let x = Math.max(0, Math.floor(Math.min(...X) - 0.5)); x <= Math.min(S - 1, Math.max(...X)); x++) {
		const cx = x + 0.5, cy = y + 0.5, a = ((X[1] - cx) * (Y[2] - cy) - (X[2] - cx) * (Y[1] - cy)) / A, c = ((X[2] - cx) * (Y[0] - cy) - (X[0] - cx) * (Y[2] - cy)) / A, d = 1 - a - c; if (a < -0.001 || c < -0.001 || d < -0.001) continue;
		const o = y * S + x; on[o] = 1; for (let k = 0; k < 3; k++) { pos[o * 3 + k] = P[v[0] * 3 + k] * a + P[v[1] * 3 + k] * c + P[v[2] * 3 + k] * d; nor[o * 3 + k] = N[v[0] * 3 + k] * a + N[v[1] * 3 + k] * c + N[v[2] * 3 + k] * d; }
	}
}
const step = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, keep = new Float32Array(n);
for (let o = 0; o < n; o++) if (on[o]) { const k = o * 3, m = pos[k] < 0 ? -1 : 1, x = pos[k] * m, y = pos[k + 1], z = pos[k + 2]; keep[o] = step(1.5, 1.44, y) * step(0.09, 0.14, y) * step(0.46, 0.41, x) * (1 - 0.65 * step(1.36, 1.42, y) * step(0.16, 0.12, x)); if (keep[o] > 0) { const l = Math.hypot(nor[k], nor[k + 1], nor[k + 2]); h[o] = -Math.min(FAR, Math.max(-0.004, depth(x, y, z, (nor[k] * m) / l, nor[k + 1] / l, nor[k + 2] / l))); } }
/** Làm mờ có mặt nạ, hai chiều, ba lượt hộp gần bằng Gauss */
function blur(a: Float32Array, r: number) { let v = a.map((x, i) => (on[i] ? x : 0)), w = Float32Array.from(on); const run = (s: Float32Array, dx: number, dy: number) => { const q = new Float32Array(n); for (let l = 0; l < S; l++) { let c = 0; const p = (i: number) => (i < 0 || i >= S ? 0 : s[l * dy + i * dx]); for (let i = -r; i <= r; i++) c += p(i); for (let i = 0; i < S; i++) { q[l * dy + i * dx] = c; c += p(i + r + 1) - p(i - r); } } return q; }; for (let k = 0; k < 3; k++) { v = run(run(v, 1, S), S, 1); w = run(run(w, 1, S), S, 1); const s = (2 * r + 1) ** 2; for (let i = 0; i < n; i++) { v[i] /= s; w[i] /= s; } } return v.map((x, i) => (on[i] ? x / Math.max(1e-6, w[i]) : 0)); }
// Mỗi điểm ảnh khoảng 1,6 mm ở thân: mờ nhẹ cho mềm như có lớp da, trừ phần mờ rộng để bỏ chỗ dày mỏng chung
const soft = blur(h, 7), fine = blur(h, sex === 'm' ? 4 : 5), wide = blur(h, 26), R = fine.map((x, i) => { const back = pos[i * 3 + 2] < -0.02 ? step(1.12, 1.2, pos[i * 3 + 1]) * 0.8 : 0; return x + (soft[i] - x) * back; }).map((x, i) => Math.max(-0.007, Math.min(0.007, x - wide[i])) * keep[i] * (sex === 'm' ? 1 : 0.6) * (pos[i * 3 + 2] < -0.02 ? 1 - 0.55 * step(1.15, 1.22, pos[i * 3 + 1]) : 1)), rel = blur(R, 1), out = Buffer.alloc(n * 4);
for (let i = 0; i < n; i++) { out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = 128; out[i * 4 + 3] = 255; }
const rx = new Vector3(), ry = new Vector3(), N1 = new Vector3(), a1 = new Vector3(), a2 = new Vector3(), g = new Vector3(), cr = new Vector3(); let most = 0;
for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
	const o = y * S + x; if (!on[o] || !keep[o]) continue; const l = on[o - 1] ? o - 1 : o, r = on[o + 1] ? o + 1 : o, u = on[o - S] ? o - S : o, d = on[o + S] ? o + S : o; if (l === r || u === d) continue;
	const D3 = (v: Vector3, a: number, b: number) => v.set(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]); D3(rx, r, l); D3(ry, d, u); N1.fromArray(nor, o * 3).normalize(); a1.crossVectors(ry, N1); a2.crossVectors(N1, rx); const J = N1.dot(cr.crossVectors(rx, ry)); if (Math.abs(J) < 1e-10) continue;
	g.set(0, 0, 0).addScaledVector(a1, (rel[r] - rel[l]) / J).addScaledVector(a2, (rel[d] - rel[u]) / J).negate(); const L = g.length(); most = Math.max(most, L); g.multiplyScalar(1 / (1 + L * 1.1)); // dốc gắt thì ghìm bớt, mặt da không có mép sắc
	for (let k = 0; k < 3; k++) out[o * 4 + k] = Math.round(128 + g.getComponent(k) * 127); out[o * 4 + 3] = Math.round(255 * Math.max(0.5, Math.min(1, 1 + rel[o] * 65)));
}
writeFileSync(`static/model/relief-${sex}.raw`, out);
execFileSync('python3', ['-c', `from PIL import Image; Image.frombytes('RGBA',(${S},${S}),open('static/model/relief-${sex}.raw','rb').read()).save('static/model/relief-${sex}.webp',quality=86,alpha_quality=70,method=6,exact=True)`]); rmSync(`static/model/relief-${sex}.raw`);
console.log(sex, T.length / 9, 'tam giác, độ dốc lớn nhất', most.toFixed(2), 'tệp', (readFileSync(`static/model/relief-${sex}.webp`).length / 1024).toFixed(0), 'KB');
if (process.argv[3] === '--ma') { const H = createHash('sha256'); for (const s of ['m', 'f']) for (const k of [`body-${s}.bin`, ...['skin', 'hair', 'face', 'relief'].map((q) => `${q}-${s}.webp`)]) H.update(readFileSync(`static/model/${k}`)); writeFileSync(file, readFileSync(file, 'utf8').replace(/"v": "\w*"/, `"v": "${H.digest('hex').slice(0, 10)}"`)); }
