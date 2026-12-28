import { DataTexture, FloatType, NearestFilter, RGBAFormat, BufferAttribute, BufferGeometry, type Matrix4 } from 'three';
import { headFit } from '../rig.ts';
import { BLOCK, FLESH, type Belly } from './flesh.ts';

const MID = new Set(['pelvis', 'lum1', 'lum2', 'thorax', 'neck1', 'neck2', 'head']);
/** Số mẫu dọc theo mỗi đường thớ */
export const ALONG = 20;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
type Row = { p: Float32Array; o: Float32Array; j: Uint8Array };
type Bundle = { def: Belly; sid: number; row: number; rows: Row[]; out: [number, number, number, number]; rest: number; prof: Float32Array; k: number; sx: number; wrap: { j: number; c: number[]; r: number[] }[]; at: number };

/**
 * Các đường thớ cơ: mỗi khung hình tính lại đường đi từ các điểm bám, rồi gửi xuống card đồ hoạ bằng một ảnh số thực.
 * Card đồ hoạ tự dựng bề mặt quanh các đường này, nên máy yếu vẫn chạy được.
 */
/** Chỉnh cho vừa thân nam hay nữ: mỗi bó một dãy [bề dày %, rồi dx dy dz của từng điểm bám theo 0,1 mm], bên trái */
export type Fit = number[][];
export class Fibres {
	readonly geo = new BufferGeometry();
	readonly tex: DataTexture;
	private data: Float32Array;
	private list: Bundle[] = [];
	/** `list`: từng bó kèm mã cấu trúc và bên; `joint`: tên khớp ra số thứ tự */
	constructor(list: { def: Belly; sid: number; side: 'L' | 'R' }[], joint: (n: string) => number, rest: Matrix4[], fit: Fit = []) {
		let rows = 0;
		for (const { def, sid, side } of list) {
			const sx = side === 'L' ? 1 : -1, J = (n: string) => { const i = joint(MID.has(n) ? n : `${n}.${side}`); if (i < 0) throw new Error(`Không có khớp ${n}`); return i; };
			const R = def.rows.map((r): Row => { const q = r.split(',').map((x) => x.trim().split(' ')); return { j: Uint8Array.from(q, (x) => J(x[0])), o: Float32Array.from(q.flatMap((x) => { const p: [number, number, number] = [+x[1] * sx, +x[2], +x[3]]; return x[0] === 'head' ? headFit(p) : p; })), p: new Float32Array(q.length * 3) }; });
			const o = def.out.split(' '), prof = new Float32Array(ALONG), [t0, t1] = def.ten;
			for (let i = 0; i < ALONG; i++) { const f = i / (ALONG - 1), b = smooth(-0.02, Math.max(0.12, t0 + 0.18), f) * smooth(-0.02, Math.max(0.12, t1 + 0.18), 1 - f); prof[i] = i === 0 || i === ALONG - 1 ? 0.03 : 0.12 + 0.88 * (t0 >= 1 ? 1 : b); }
			this.list.push({ def, sid, row: rows, rows: R, out: [J(o[0]), +o[1] * sx, +o[2], +o[3]], rest: 0, prof, at: 0, k: 1, sx, wrap: (def.wrap ?? []).map((w) => { const [n, c, r] = BLOCK[w]; return { j: J(n), c: [c[0] * sx, c[1], c[2]], r: [...r] }; }) });
			rows += Math.max(2, R.length);
		}
		this.data = new Float32Array(rows * ALONG * 4);
		this.tex = new DataTexture(this.data, ALONG, rows, RGBAFormat, FloatType);
		this.tex.minFilter = this.tex.magFilter = NearestFilter;
		this.origin = rest; this.refit(fit);
		this.mesh();
		this.update(rest, null);
	}
	private mesh() {
		const A: number[] = [], B: number[] = [], C: number[] = [], S: number[] = [], idx: number[] = [], D = this.data;
		for (const b of this.list) {
			const R = Math.max(2, b.rows.length), solo = b.rows.length === 1, M = solo ? 14 : Math.max(16, R * 5 + (R & 1)), base = S.length, [t0, t1] = b.def.ten, mid = (ALONG >> 1) - 1, at = (r: number, i: number) => ((b.row + r) * ALONG + i) * 4;
			// Chiều pháp tuyến: so tích có hướng của (ngang × dọc) với hướng ngoài đã khai báo
			const a = at(0, mid), c = at(R - 1, mid), e = at(R >> 1, mid + 1), f = at(R >> 1, mid - 1), u = [0, 1, 2].map((k) => D[c + k] - D[a + k]), s = [0, 1, 2].map((k) => D[e + k] - D[f + k]);
			const o = b.out, flip = (u[1] * s[2] - u[2] * s[1]) * o[1] + (u[2] * s[0] - u[0] * s[2]) * o[2] + (u[0] * s[1] - u[1] * s[0]) * o[3] < 0 ? -1 : 1, width = Math.hypot(...u);
			for (let i = 0; i < ALONG; i++) {
				const g = i / (ALONG - 1), ten = Math.max(t0 > 0 ? 1 - smooth(t0 * 0.6, t0 + 0.08, g) : 0, t1 > 0 ? 1 - smooth(t1 * 0.6, t1 + 0.08, 1 - g) : 0) * (b.def.l === 3 ? 0.5 : 1);
				for (let q = 0; q < M; q++) {
					const th = (q / M) * Math.PI * 2, v = -Math.cos(th), top = Math.sin(th) >= -1e-6, pw = solo ? 2 : 2.8, k = Math.abs(v) ** pw, edge = Math.sqrt(Math.max(0, 1 - k)), slope = -pw * Math.abs(v) ** (pw - 1) * Math.sign(v);
					A.push(b.row, 0.5 + v / 2, i, R); B.push((top ? 1 : -1) * (solo ? 1 : top ? 1.45 : 0.3), edge, slope, flip);
					C.push((top ? v / 2 : 1 - v / 2) * width, g * b.rest, ten); S.push(b.sid);
				}
			}
			for (let i = 0; i < ALONG - 1; i++) for (let q = 0; q < M; q++) { const p = base + i * M + q, n = base + i * M + ((q + 1) % M); idx.push(p, p + M, n, n, p + M, n + M); }
		}
		const g = this.geo, n = S.length;
		g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
		g.setAttribute('aA', new BufferAttribute(new Float32Array(A), 4)); g.setAttribute('aB', new BufferAttribute(new Float32Array(B), 4)); g.setAttribute('aInk', new BufferAttribute(new Float32Array(C), 3)); g.setAttribute('_sid', new BufferAttribute(new Float32Array(S), 1));
		g.setIndex(idx);
	}
	private origin: Matrix4[];
	/** Đổi sang thân nam hay nữ */
	refit(fit: Fit) {
		for (const b of this.list) { const f = fit[FLESH.indexOf(b.def)] ?? [100]; let at = 1; b.k = f[0] / 100; for (const r of b.rows) for (let i = 0; i < r.p.length; i += 3, at += 3) { r.p[i] = r.o[i] + (f[at] ?? 0) / 1e4 * b.sx; r.p[i + 1] = r.o[i + 1] + (f[at + 1] ?? 0) / 1e4; r.p[i + 2] = r.o[i + 2] + (f[at + 2] ?? 0) / 1e4; } b.rest = 0; }
		this.update(this.origin, null); for (const b of this.list) b.rest = b.at;
	}
	private pts = new Float32Array(16 * 3); private line = new Float32Array(ALONG * 3); private old = new Float32Array(ALONG * 3); private len = new Float32Array(ALONG);
	/** Đường đi của một thớ: qua các điểm bám, tránh vật cản, chia đều theo độ dài. Trả về độ dài. */
	private trace(r: Row, b: Bundle, M: readonly Matrix4[]) {
		const { pts, line, old, len } = this, n = r.j.length;
		for (let i = 0; i < n; i++) { const e = M[r.j[i]].elements, x = r.p[i * 3], y = r.p[i * 3 + 1], z = r.p[i * 3 + 2]; pts[i * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; pts[i * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pts[i * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
		for (let i = 0; i < ALONG; i++) {
			const x = Math.min(n - 1 - 1e-5, (i / (ALONG - 1)) * (n - 1)), s = x | 0, t = x - s, t2 = t * t, t3 = t2 * t, a = Math.max(0, s - 1) * 3, p = s * 3, c = p + 3, d = Math.min(n - 1, s + 2) * 3;
			for (let k = 0; k < 3; k++) line[i * 3 + k] = 0.5 * (2 * pts[p + k] + (pts[c + k] - pts[a + k]) * t + (2 * pts[a + k] - 5 * pts[p + k] + 4 * pts[c + k] - pts[d + k]) * t2 + (3 * pts[p + k] - pts[a + k] - 3 * pts[c + k] + pts[d + k]) * t3);
		}
		for (const w of b.wrap) {
			const e = M[w.j].elements;
			for (let it = 0; it < 5; it++) {
				let hit = false;
				for (let i = 1; i < ALONG - 1; i++) {
					const o = i * 3, x = line[o] - e[12], y = line[o + 1] - e[13], z = line[o + 2] - e[14];
					// Ma trận khớp chỉ gồm xoay và dời nên nghịch đảo là chuyển vị
					const u = (e[0] * x + e[1] * y + e[2] * z - w.c[0]) / w.r[0], v = (e[4] * x + e[5] * y + e[6] * z - w.c[1]) / w.r[1], q = (e[8] * x + e[9] * y + e[10] * z - w.c[2]) / w.r[2], m = Math.sqrt(u * u + v * v + q * q);
					if (m >= 1 || m < 1e-4) continue;
					hit = true;
					const X = (u / m) * w.r[0] + w.c[0], Y = (v / m) * w.r[1] + w.c[1], Z = (q / m) * w.r[2] + w.c[2];
					line[o] = e[0] * X + e[4] * Y + e[8] * Z + e[12]; line[o + 1] = e[1] * X + e[5] * Y + e[9] * Z + e[13]; line[o + 2] = e[2] * X + e[6] * Y + e[10] * Z + e[14];
				}
				if (!hit) break;
				if (it < 4) for (let i = 3; i < (ALONG - 1) * 3; i++) line[i] = line[i] * 0.5 + (line[i - 3] + line[i + 3]) * 0.25;
			}
		}
		old.set(line); len[0] = 0;
		for (let i = 1; i < ALONG; i++) { const o = i * 3; len[i] = len[i - 1] + Math.sqrt((old[o] - old[o - 3]) ** 2 + (old[o + 1] - old[o - 2]) ** 2 + (old[o + 2] - old[o - 1]) ** 2); }
		const L = len[ALONG - 1];
		for (let i = 1, k = 0; i < ALONG - 1; i++) { const s = (L * i) / (ALONG - 1); while (k < ALONG - 2 && len[k + 1] < s) k++; const f = (s - len[k]) / Math.max(1e-9, len[k + 1] - len[k]); for (let c = 0; c < 3; c++) line[i * 3 + c] = old[k * 3 + c] + (old[k * 3 + 3 + c] - old[k * 3 + c]) * f; }
		return L;
	}
	/** `act` là mức gắng sức theo mã cấu trúc */
	update(M: readonly Matrix4[], act: Float32Array | null) {
		const D = this.data, { line } = this;
		for (const b of this.list) {
			const R = b.rows.length; let L = 0;
			for (let r = 0; r < R; r++) { L += this.trace(b.rows[r], b, M) / R; for (let i = 0; i < ALONG; i++) { const o = ((b.row + r) * ALONG + i) * 4; D[o] = line[i * 3]; D[o + 1] = line[i * 3 + 1]; D[o + 2] = line[i * 3 + 2]; } }
			b.at = L;
			// Ngắn lại thì phồng lên để giữ thể tích
			const swell = b.rest && b.def.ten[0] < 1 ? 1 + (Math.min(1.6, Math.max(0.68, b.rest / L)) - 1) * 0.5 + (act ? act[b.sid] * 0.09 : 0) : 1, t = b.def.t * b.k * swell;
			if (R > 1) { for (let r = 0; r < R; r++) for (let i = 0; i < ALONG; i++) D[((b.row + r) * ALONG + i) * 4 + 3] = t * b.prof[i]; continue; }
			const e = M[b.out[0]].elements, [, x, y, z] = b.out, ox = e[0] * x + e[4] * y + e[8] * z, oy = e[1] * x + e[5] * y + e[9] * z, oz = e[2] * x + e[6] * y + e[10] * z, w = b.def.w! * (0.5 + 0.5 * b.k) * swell;
			let sx = 0, sy = 0, sz = 0;
			for (let i = 0; i < ALONG; i++) {
				const h = Math.min(ALONG - 1, i + 1) * 3, l = Math.max(0, i - 1) * 3, tx = line[h] - line[l], ty = line[h + 1] - line[l + 1], tz = line[h + 2] - line[l + 2], tl = Math.sqrt(tx * tx + ty * ty + tz * tz) * Math.hypot(ox, oy, oz) || 1;
				let ax = (oy * tz - oz * ty) / tl, ay = (oz * tx - ox * tz) / tl, az = (ox * ty - oy * tx) / tl;
				// Thớ gần song song với hướng ngoài thì giữ mặt phẳng của mẫu trước để không bị xoắn
				if (i) { const k = 0.55; ax = ax * (1 - k) + sx * k; ay = ay * (1 - k) + sy * k; az = az * (1 - k) + sz * k; }
				const dt = (ax * tx + ay * ty + az * tz) / (tx * tx + ty * ty + tz * tz || 1); ax -= dt * tx; ay -= dt * ty; az -= dt * tz;
				const al = Math.sqrt(ax * ax + ay * ay + az * az) || 1; sx = ax / al; sy = ay / al; sz = az / al;
				const q = Math.max(0.0016, w * b.prof[i]), o = (b.row * ALONG + i) * 4, p = o + ALONG * 4, cx = line[i * 3], cy = line[i * 3 + 1], cz = line[i * 3 + 2];
				D[o] = cx - sx * q; D[o + 1] = cy - sy * q; D[o + 2] = cz - sz * q; D[p] = cx + sx * q; D[p + 1] = cy + sy * q; D[p + 2] = cz + sz * q;
				D[o + 3] = D[p + 3] = t * b.prof[i];
			}
		}
		this.tex.needsUpdate = true;
	}
	dispose() { this.geo.dispose(); this.tex.dispose(); }
}
