import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FLESH } from '../src/lib/body/own/flesh.ts';
import { JOINT_INDEX } from '../src/lib/body/rig.ts';
import { HEADS } from '../src/lib/data/heads.ts';
import { loads, MUSCLE, MUSCLES } from '../src/lib/data/muscles.ts';

const rows = (en: string) => FLESH.find((f) => f.en === en)!.rows.map((r) => r.split(',').map((p) => p.trim().split(' ')));
const pt = (q: string[]) => new Vector3(+q[1], +q[2], +q[3]);

describe('giải phẫu', () => {
	it('mỗi bó thớ có khớp thật, toạ độ hợp lệ, không quá 16 điểm và có tên trong danh mục', () => {
		for (const f of FLESH) {
			expect(MUSCLE.has(f.id), f.id).toBe(true);
			for (const r of f.rows) {
				const q = r.split(',').map((p) => p.trim().split(' '));
				expect(q.length, r).toBeGreaterThan(1); expect(q.length, r).toBeLessThanOrEqual(16);
				for (const p of q) { expect(JOINT_INDEX.has(p[0]) || JOINT_INDEX.has(`${p[0]}.L`), p[0]).toBe(true); expect(p.length).toBe(4); expect(p.slice(1).every((n) => Number.isFinite(+n)), r).toBe(true); }
			}
		}
	});
	it('dây chằng gối nối đúng hai xương và dài cỡ thật', () => {
		// Dài thật của người lớn: chéo trước 22–41 mm, chéo sau 27–40 mm, bên trong khoảng 90–100 mm, bên ngoài khoảng 45–60 mm
		for (const [en, lo, hi] of [['Anterior cruciate ligament (ACL)', 22, 45], ['Posterior cruciate ligament (PCL)', 25, 45], ['Medial collateral ligament (MCL)', 70, 105], ['Lateral collateral ligament (LCL)', 40, 65]] as const) {
			const [q] = rows(en), len = q.slice(1).reduce((n, p, i) => n + pt(p).distanceTo(pt(q[i])), 0) * 1000;
			expect(q[0][0], en).toBe('femur'); expect(q.at(-1)![0], en).toBe('tibia');
			expect(len, en).toBeGreaterThan(lo); expect(len, en).toBeLessThan(hi);
		}
		// Chéo trước đi từ lồi cầu ngoài phía sau xuống phía trước trong; chéo sau thì ngược lại
		const a = rows('Anterior cruciate ligament (ACL)')[0].map(pt), p = rows('Posterior cruciate ligament (PCL)')[0].map(pt);
		expect(a[0].x).toBeGreaterThan(a[2].x); expect(a[0].z).toBeLessThan(a[2].z);
		expect(p[0].x).toBeLessThan(p[2].x); expect(p[0].z).toBeGreaterThan(p[2].z);
	});
	it('gân và dây chằng không bao giờ được tính là cơ đang tập', () => {
		const ties = MUSCLES.filter((m) => m.tie);
		expect(ties.length).toBe(4);
		for (const t of ties) expect(t.group).toBe(null);
		expect(loads(['calves', 'quadriceps', 'shoulders'], ['neck']).some((l) => l.muscle.tie)).toBe(false);
	});
	it('mã từng phần không trùng nhau và không trùng mã cơ', () => {
		expect(new Set(HEADS.map((h) => h.id)).size).toBe(HEADS.length);
		for (const h of HEADS) expect(MUSCLE.has(h.id), h.id).toBe(false);
	});
});
