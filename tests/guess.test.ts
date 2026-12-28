import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { FOODS, KINS } from '../src/lib/data/cook.ts';
import { DISH } from '../src/lib/data/foods.ts';
import { fromPhoto, guess, KNOWN, LABELS, UNKNOWN, type Bank } from '../src/lib/data/guess.ts';
const bank = JSON.parse(fs.readFileSync('static/ai/vectors.json', 'utf8')) as Bank;
const unit = (v: number[]) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
describe('nhận món từ ảnh', () => {
	it('mọi nhãn của model đều có trong bảng dinh dưỡng', () => { const names = new Set(bank.names); expect(names.delete(UNKNOWN)).toBe(true); expect([...names].sort()).toEqual(Object.keys(LABELS).sort()); expect(KNOWN).toHaveLength(119); for (const n of names) expect(DISH.has(LABELS[n]), n).toBe(true); for (const v of bank.vec) expect(Math.hypot(...v)).toBeCloseTo(1, 1); });
	const toy: Bank = { names: ['pho', 'banh-xeo', 'com-tam'], vec: [[1, 0, 0], [0.6, 0.8, 0], [0, 0, 1]] };
	it('chắc thì lấy đúng món, phân vân thì lấy trung bình, lạ thì nói không biết', () => {
		const a = guess([1, 0, 0], toy); expect(a.kind).toBe('sure'); if (a.kind !== 'none') { expect(a.hits[0].dish.id).toBe('pho_bo_tai'); expect(a.n).toEqual(a.hits[0].dish.n); }
		const b = guess(unit([1.6, 0.8, 0]), toy); expect(b.kind).toBe('maybe'); if (b.kind !== 'none') { const k = [DISH.get('pho_bo_tai')!.n[0], DISH.get('banh_xeo')!.n[0]]; expect(b.n[0]).toBeCloseTo((k[0] + k[1]) / 2, 0); }
		expect(guess([0.1, 0.1, 0.1], toy).kind).toBe('none'); expect(guess([NaN, 0, 0], toy).kind).toBe('none');
	});
	it('cỡ phần nhân đúng', () => { const d = DISH.get('pho_bo_tai')!; expect(fromPhoto(d, d.n, 'trua', 1.3).n[0]).toBeCloseTo(d.n[0] * 1.3, 0); const two = fromPhoto(d, d.n, 'trua', 0.75 * 2); expect(two.qty).toBe(1.5); expect(two.n[1]).toBeCloseTo(d.n[1] * 1.5, 0); });
	it('mọi nhãn và cách nấu đều có món thật, không món nào nằm ở hai nhóm', () => {
		for (const [k, id] of Object.entries(LABELS)) expect(DISH.has(id), k).toBe(true);
		const ids = FOODS.flatMap((f) => f.ways.map((w) => w.dish?.id)); expect(ids.every(Boolean)).toBe(true); expect(new Set(ids).size).toBe(ids.length);
	});
	it('phân vân giữa các cách nấu trứng thì vẫn chắc là trứng; đồ lạ thì nói không biết', () => {
		const eggs: Bank = { names: ['trung_luoc', 'trung_op_la', 'pho', 'khong_biet'], vec: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]] };
		const g = guess(unit([1.05, 1, 0, 0]), eggs, { scale: 14, floor: 0.5, sure: 0.7 });
		expect(g.kind).toBe('sure'); if (g.kind !== 'none') { expect(g.food?.id).toBe('trung'); expect(g.hits[0].dish.id).toBe('trung_luoc'); }
		expect(guess([0, 0, 0, 1], eggs).kind).toBe('none');
	});
	it('một món có nhiều vector mẫu thì lấy mẫu giống nhất, không cộng dồn', () => {
		const many: Bank = { names: ['pho', 'banh-xeo', 'banh-xeo', 'banh-xeo'], vec: [[1, 0], [0, 1], [0, 1], [0, 1]] };
		const g = guess(unit([1, 1]), many, { scale: 14, floor: 0.5, sure: 0.7 }); expect(g.kind).toBe('maybe'); if (g.kind !== 'none') expect(g.hits[0].p).toBeCloseTo(0.5, 2);
	});
	it('chắc là bún nước nhưng chưa rõ bún gì thì vẫn gọi tên món giống nhất và đưa cả họ để chọn', () => {
		const soup: Bank = { names: ['bun-rieu', 'bun-bo-hue', 'com-tam'], vec: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] }, g = guess(unit([1.05, 1, 0]), soup, { scale: 14, floor: 0.5, sure: 0.7 });
		expect(g.kind).toBe('maybe'); if (g.kind === 'none') return;
		expect(g.kin?.id).toBe('bun-nuoc'); expect(g.kinHits!.map((d) => d.id)).toEqual(['bun_rieu_cua', 'bun_bo_hue']); expect(g.hits[0].dish.id).toBe('bun_rieu_cua'); expect(g.n).toEqual(g.hits[0].dish.n);
		const far = guess(unit([1, 0, 1]), soup, { scale: 14, floor: 0.5, sure: 0.7 }); if (far.kind !== 'none') expect(far.kin).toBeUndefined();
	});
	it('các họ món nhìn giống nhau: món có thật, model nhận được, không trùng họ', () => {
		const known = new Set(Object.values(LABELS)), ids = KINS.flatMap((k) => k.dishes.map((d) => d?.id)); expect(ids.filter((i) => !known.has(i))).toEqual([]); expect(new Set(ids).size).toBe(ids.length);
	});
});
