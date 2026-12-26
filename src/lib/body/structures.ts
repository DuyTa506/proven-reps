import { FLESH, type Belly } from './own/flesh.ts';
import { BONES } from './own/skeleton.ts';
import { JOINT_INDEX } from './rig.ts';

/** Một phần bấm được trên hình. id là mã cơ hoặc mã xương; l lớp (0 xương, 1 cơ sâu, 2 cơ nông, 3 dây chằng và sụn); c tâm, r bán kính, j khớp chính */
export type Structure = { id: string; vi: string; en: string; l: 0 | 1 | 2 | 3; s: 'L' | 'R' | 'M'; c: [number, number, number]; r: number; j: number; def?: Belly };

const muscle = (def: Belly, s: 'L' | 'R'): Structure => {
	const p = def.rows.flatMap((r) => r.split(',').map((x) => x.trim().split(' '))), sx = s === 'L' ? 1 : -1, v = p.map((x) => [+x[1] * sx, +x[2], +x[3]]);
	const lo = [0, 1, 2].map((k) => Math.min(...v.map((q) => q[k]))), hi = [0, 1, 2].map((k) => Math.max(...v.map((q) => q[k])));
	const c = lo.map((a, k) => (a + hi[k]) / 2) as [number, number, number], name = p[p.length >> 1][0];
	return { id: def.id, vi: def.vi ?? '', en: def.en ?? '', l: def.l, s, c, r: Math.hypot(...hi.map((h, k) => h - lo[k])) / 2, j: JOINT_INDEX.get(name) ?? JOINT_INDEX.get(`${name}.${s}`)!, def };
};
const bone = ([id, vi, en]: (typeof BONES)[number], s: 'L' | 'R' | 'M'): Structure => ({ id, vi, en, l: 0, s, c: [0, 1, 0], r: 0.1, j: 0 });

/** Thứ tự: cơ trái, cơ phải, xương giữa và trái theo danh mục, rồi xương phải */
export const STRUCTURES: Structure[] = [...FLESH.map((d) => muscle(d, 'L')), ...FLESH.map((d) => muscle(d, 'R')), ...BONES.map((b) => bone(b, b[3] ? 'M' : 'L')), ...BONES.filter((b) => !b[3]).map((b) => bone(b, 'R'))];
export const BONE_AT = FLESH.length * 2;
/** Mã cấu trúc của xương thứ i trong danh mục, ở bên phải (xương giữa thân thì chung một mã) */
const right = new Map(BONES.map((b, i) => [i, i]));
{ let k = BONE_AT + BONES.length; BONES.forEach((b, i) => right.set(i, b[3] ? BONE_AT + i : k++)); }
export const boneSid = (i: number, side: 'L' | 'R') => (side === 'R' ? right.get(i)! : BONE_AT + i);
