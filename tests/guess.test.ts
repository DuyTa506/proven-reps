import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { DISH } from '../src/lib/data/foods.ts';
import { fromPhoto, guess, LABELS, type Bank } from '../src/lib/data/guess.ts';
const bank = JSON.parse(fs.readFileSync('static/ai/vectors.json', 'utf8')) as Bank;
const unit = (v: number[]) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
describe('nhận món từ ảnh', () => {
	it('mọi nhãn của model đều có trong bảng dinh dưỡng', () => { expect(bank.names).toHaveLength(102); for (const n of bank.names) expect(DISH.has(LABELS[n]), n).toBe(true); for (const v of bank.vec) expect(Math.hypot(...v)).toBeCloseTo(1, 1); });
	const toy: Bank = { names: ['pho', 'banh-xeo', 'com-tam'], vec: [[1, 0, 0], [0.6, 0.8, 0], [0, 0, 1]] };
	it('chắc thì lấy đúng món, phân vân thì lấy trung bình, lạ thì nói không biết', () => {
		const a = guess([1, 0, 0], toy); expect(a.kind).toBe('sure'); if (a.kind !== 'none') { expect(a.hits[0].dish.id).toBe('pho_bo_tai'); expect(a.n).toEqual(a.hits[0].dish.n); }
		const b = guess(unit([1.6, 0.8, 0]), toy); expect(b.kind).toBe('maybe'); if (b.kind !== 'none') { const k = [DISH.get('pho_bo_tai')!.n[0], DISH.get('banh_xeo')!.n[0]]; expect(b.n[0]).toBeCloseTo((k[0] + k[1]) / 2, 0); }
		expect(guess([0.1, 0.1, 0.1], toy).kind).toBe('none'); expect(guess([NaN, 0, 0], toy).kind).toBe('none');
	});
	it('cỡ phần nhân đúng', () => { const d = DISH.get('pho_bo_tai')!; expect(fromPhoto(d, d.n, 'trua', 1.3).n[0]).toBeCloseTo(d.n[0] * 1.3, 0); const two = fromPhoto(d, d.n, 'trua', 0.75 * 2); expect(two.qty).toBe(1.5); expect(two.n[1]).toBeCloseTo(d.n[1] * 1.5, 0); });
});
