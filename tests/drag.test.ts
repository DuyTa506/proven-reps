import { describe as group, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { describe, knobsOf, movesBetween, RANGE, reach } from '#lib/body/drag.ts';
import { place } from '#lib/body/place.ts';
import { buildBones, fullPose, JOINTS, worldPoint } from '#lib/body/rig.ts';
import { ACTIONS } from '#lib/data/joints.ts';

const stand = fullPose({ elev: 9, plane: 60, elbow: 8, pron: 60 }), s = buildBones();
const at = (joint: string) => JOINTS.find((j) => j.name === joint)!.at;
const point = (p: typeof stand, j: string) => { place(s, p, 'stand', 0); return worldPoint(s, j, at(j)); };
const pull = (joint: string, d: [number, number, number], both = false, n = 12) => { let p = stand; const a = point(p, joint), b = a.clone().add(new Vector3(...d)); for (let i = 1; i <= n; i++) p = reach(s, p, joint, at(joint), a.clone().lerp(b, i / n), both); return { p, miss: point(p, joint).distanceTo(b) }; };

group('kéo cơ thể', () => {
	it('bàn tay tới đúng chỗ kéo', () => { for (const d of [[0.2, 0.5, 0.2], [0.05, 0.3, 0.35], [0.1, 0.95, 0.1]] as [number, number, number][]) expect(pull('hand.L', d).miss).toBeLessThan(0.02); });
	it('kéo tay trái không đụng tới tay phải và chân', () => { const { p } = pull('hand.L', [0.1, 0.4, 0.3]); expect(p.R).toEqual(stand.R); expect(p.L.knee).toBe(0); });
	it('hai bên cùng làm thì hai tay giống nhau', () => { const { p } = pull('hand.R', [-0.1, 0.4, 0.3], true); expect(p.L).toEqual(p.R); expect(p.R.elev).toBeGreaterThan(20); });
	it('nâng bàn chân thì chân kia đứng yên', () => { const { p, miss } = pull('foot.L', [0, 0.35, 0.2]); expect(miss).toBeLessThan(0.03); expect(point(p, 'foot.R').distanceTo(point(stand, 'foot.R'))).toBeLessThan(0.01); });
	it('kéo hông xuống thì ngồi xổm, bàn chân ở nguyên sàn', () => { const { p } = pull('pelvis', [0, -0.35, 0]); expect(p.L.knee).toBeGreaterThan(70); expect(p.L.knee).toBe(p.R.knee); expect(point(p, 'foot.L').distanceTo(point(stand, 'foot.L'))).toBeLessThan(0.02); });
	it('kéo xa cỡ nào cũng không quá tầm khớp, không ra số lỗi', () => {
		for (const j of JOINTS) for (const d of [[2, 2, 0], [-2, -1, 2], [0, 1, -2]] as [number, number, number][]) { const { p } = pull(j.name, d, false, 3); for (const k in RANGE) { const [lo, hi] = RANGE[k as keyof typeof RANGE]; for (const v of k in p ? [(p as never)[k]] : [(p.L as never)[k], (p.R as never)[k]]) { expect(Number.isFinite(v), `${j.name} ${k}`).toBe(true); expect(v).toBeGreaterThanOrEqual(lo - 1e-6); expect(v).toBeLessThanOrEqual(hi + 1e-6); } } }
	});
	it('khớp nào cũng nắm được', () => { for (const j of JOINTS) expect(knobsOf(j.name, false).length).toBeGreaterThan(0); });
	it('nói đúng cử động vừa làm', () => { const m = movesBetween(stand, pull('hand.L', [0, 0.95, 0.1]).p); expect(m.map((x) => x.id).some((x) => x === 'vai-gap' || x === 'vai-dang')).toBe(true); for (const x of m) expect(ACTIONS.has(x.id), x.id).toBe(true); expect(movesBetween(stand, stand)).toEqual([]); expect(describe(stand)).toEqual([]); });
	it('đủ nhanh để kéo mượt', () => { const t = performance.now(); pull('hand.L', [0.2, 0.5, 0.2], false, 40); expect((performance.now() - t) / 40).toBeLessThan(25); });
});
