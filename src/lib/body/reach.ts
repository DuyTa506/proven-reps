import { Vector3 } from 'three';
import { buildBones, type ArmPose, type FullPose, type LegPose } from './rig.ts';
import type { At, Spot } from './motions.ts';
import { join, playMove, type Goal, type Limb, type Move } from './moves.ts';
import { place } from './place.ts';
import { spotOf } from './props.ts';
import type { Exercise } from '#lib/data/exercises.ts';

const RANGE: Record<string, [number, number]> = { elev: [-60, 180], plane: [-60, 170], elbow: [0, 150], arot: [-90, 90], hip: [-30, 135], habd: [-30, 80], knee: [0, 145] };
const s = buildBones();

/** Giải `reach` thành góc khớp. Trả về động tác đã có góc và khoảng còn thiếu (mét) của từng tay chân không với tới. */
export function solveMove(e: Exercise, v: Move): { move: Move; miss: string[] } {
	const miss: string[] = [], has = (g?: Goal) => !!g?.reach;
	if (!has(v.all) && !has(v.a) && !has(v.b) && !v.frames?.some((f) => has(f[0]))) return { move: v, miss };
	const { motion } = playMove(e, v), shared = v.all?.reach;
	const solve = (goal: Goal | undefined, p: FullPose, name: string): Goal => {
		const reach = { ...shared, ...goal?.reach }, out: Goal = { ...goal, l: { ...goal?.l }, r: { ...goal?.r } };
		delete out.reach;
		const order = (['footL', 'footR', 'handL', 'handR'] as Limb[]).filter((k) => reach[k]);
		for (const limb of order) {
			const at = reach[limb] as At, sd = limb.at(-1) as 'L' | 'R', keys = limb.startsWith('hand') ? ['elev', 'plane', 'elbow', 'arot'] : ['hip', 'habd', 'knee'];
			const o = p[sd] as unknown as Record<string, number>, first = keys.map((k) => o[k]), target = new Vector3(), tip = new Vector3();
			const gap = () => {
				place(s, p, motion.anchor, motion.y);
				if (typeof at === 'string') spotOf(s, at, target); else if (typeof at[0] === 'number') target.set(...(at as [number, number, number])); else spotOf(s, at[0] as Spot, target).add(new Vector3(...(at.slice(1) as [number, number, number])));
				return spotOf(s, limb, tip).distanceTo(target);
			};
			const cost = () => gap() + keys.reduce((n, k, i) => n + Math.abs(o[k] - first[i]) * 4e-5, 0);
			// Thử vài tư thế đầu để khỏi kẹt ở chỗ khuỷu gập ngược
			let best = Infinity, keep = first;
			for (const bump of [0, 35, -35]) {
				keys.forEach((k, i) => (o[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], first[i] + (i === 2 ? Math.abs(bump) : bump)))));
				let c = cost();
				for (let step = 24; step > 0.3; step *= 0.6) for (let again = 0; again < 4; again++) {
					const was = c;
					for (const k of keys) for (const d of [step, -step]) { const old = o[k]; o[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], old + d)); const n = cost(); if (n < c) c = n; else o[k] = old; }
					if (was - c < 1e-4) break;
				}
				if (c < best) { best = c; keep = keys.map((k) => o[k]); }
			}
			keys.forEach((k, i) => (o[k] = Math.round(keep[i] * 10) / 10));
			const d = gap(); if (d > 0.03) miss.push(`${name} ${limb} còn cách ${Math.round(d * 100)} cm`);
			Object.assign(sd === 'L' ? out.l! : out.r!, Object.fromEntries(keys.map((k) => [k, o[k]])) as Partial<ArmPose & LegPose>);
		}
		return out;
	};
	const clean = v.all && { ...v.all }; if (clean) delete clean.reach;
	if (v.frames) return { move: { ...v, all: clean, frames: v.frames.map(([g, d, f], i) => [solve(g, motion.frames[i].p, `khung ${i}`), d, f]) }, miss };
	return { move: { ...v, all: clean, a: solve(v.a, motion.frames[0].p, 'đầu'), b: solve(v.b, motion.frames[1].p, 'cuối') }, miss };
}
export { join };
