import { describe, expect, it } from 'vitest';
import { nextItem, type Session } from '../src/lib/data/plan.ts';
import { PREFS } from '../src/lib/data/nutrition.ts';
import { oneRep, plates, records, recovery, review, series, streak, warmups, wins } from '../src/lib/data/progress.ts';
import { looksLikeMeal, parseMeal } from '../src/lib/data/quickadd.ts';
import { weekStart } from '../src/lib/data/program.ts';

const SQ = 'Barbell_Full_Squat', H = 36e5, NOW = new Date(2026, 11, 24, 18).getTime();
const s = (ago: number, kg: number, reps: number, n = 3, rir?: number): Session => ({ at: NOW - ago * H, items: [{ id: SQ, sets: Array.from({ length: n }, () => ({ kg, reps, ...(rir === undefined ? {} : { rir }) })) }] });

describe('tiến bộ', () => {
	it('ước 1RM, bỏ hiệp quá dài', () => {
		expect(oneRep({ kg: 100, reps: 1 })).toBe(100);
		expect(oneRep({ kg: 90, reps: 10 })).toBeCloseTo(120);
		expect(oneRep({ kg: 90, reps: 8, rir: 2 })).toBeCloseTo(120);
		expect(oneRep({ kg: 40, reps: 20 })).toBe(0);
	});
	it('kỷ lục chỉ tính khi đã có mốc trước', () => {
		const a = s(200, 60, 8), b = s(10, 65, 8);
		expect(wins(a, [])).toEqual([]);
		expect(wins(b, [a])[0].text).toContain('65 kg');
		expect(wins(s(1, 65, 8), [b, a])).toEqual([]);
		expect(records([b, a]).get(SQ)).toMatchObject({ kg: 65, at: b.at });
		expect(series(SQ, [b, a]).map((x) => x.at)).toEqual([a.at, b.at]);
	});
	it('cơ hồi dần và hết hẳn sau tối đa 72 giờ', () => {
		const early = recovery([s(2, 60, 8)], NOW), late = recovery([s(30, 60, 8)], NOW);
		const of = (r: typeof early) => r.groups.find((g) => g.group === 'quadriceps')!.hours;
		expect(of(early)).toBe(40); expect(of(late)).toBe(12);
		expect(Math.max(...early.loads.map((l) => l.level))).toBeGreaterThan(Math.max(...late.loads.map((l) => l.level)));
		expect(recovery([s(73, 60, 8, 20)], NOW).groups).toEqual([]);
	});
	it('chuỗi tuần và tổng kết tuần', () => {
		const h = [s(24, 60, 8), s(24 + 168, 55, 8), s(24 + 336, 50, 8), s(24 + 168 * 5, 50, 8)];
		expect(streak(h, NOW)).toBe(3);
		expect(streak(h, NOW + 168 * H)).toBe(3);
		expect(streak(h, NOW + 336 * H)).toBe(0);
		const r = review(h, { '2026-12-22': { eaten: [], sleep: 7 }, '2026-12-23': { eaten: [], sleep: 8 } }, weekStart(NOW));
		expect(r).toMatchObject({ sessions: 1, sets: 3, tons: 1440, sleep: 7.5, protein: null }); expect(r.wins.length).toBe(1);
	});
	it('bánh tạ và khởi động', () => {
		expect(plates(100)).toEqual({ each: [25, 15], left: 0 });
		expect(plates(61)).toEqual({ each: [20], left: 1 });
		expect(plates(15)).toBeNull(); expect(plates(20)).toEqual({ each: [], left: 0 });
		expect(warmups(100, 20)).toEqual([{ kg: 40, reps: 8 }, { kg: 60, reps: 5 }, { kg: 80, reps: 2 }]);
		expect(warmups(25, 20)).toEqual([{ kg: 20, reps: 8 }]); expect(warmups(10)).toEqual([]);
	});
	it('chuyển sang bài còn thiếu hiệp', () => {
		const it = (id: string) => ({ id, sets: 1, reps: 8, rest: 60 }), x = [{ kg: 0, reps: 8 }];
		expect(nextItem([it('a'), it('b'), it('c')], { b: x }, 1)).toBe(2);
		expect(nextItem([it('a'), it('b'), it('c')], { b: x, c: x }, 2)).toBe(0);
		expect(nextItem([it('a')], { a: x }, 0)).toBe(-1);
	});
});
describe('ghi bữa bằng một câu', () => {
	const f = (t: string) => parseMeal(t, PREFS).map((l) => [l.dish?.vi ?? null, l.qty]);
	it('hiểu số lượng, đơn vị và gam', () => {
		expect(f('2 bát cơm trắng, 3 quả trứng và 250g ức gà')).toEqual([['Cơm trắng', 2], ['Trứng luộc', 1.5], ['Ức gà luộc', 2]]);
		expect(f('nửa ổ bánh mì thịt với một ly cà phê sữa đá')).toEqual([['Bánh mì thịt', 0.5], ['Cà phê sữa đá', 1]]);
		expect(f('1,5 tô phở gà')).toEqual([['Phở gà', 1.5]]);
		expect(f('2 cơm')).toEqual([['Cơm trắng', 2]]);
	});
	it('món lạ thì nói là chưa có', () => { expect(f('1 sushi, 1 chuối')).toEqual([[null, 1], ['Chuối', 1]]); });
	it('đếm bằng chữ', () => {
		for (const q of ['một bát cơm trắng', 'hai quả trứng luộc', 'thêm 1 bát cơm trắng', 'nửa bát cơm']) expect(looksLikeMeal(q), q).toBe(true);
		for (const q of ['ba chỉ', 'hải sản xào', 'nấm xào', 'ba chỉ kho']) expect(looksLikeMeal(q), q).toBe(false);
		expect(parseMeal('thêm hai bát cơm trắng', PREFS)[0]).toMatchObject({ qty: 2, dish: { vi: expect.stringMatching(/cơm trắng/i) } });
	});
	it('tìm món bình thường không bị hiểu thành cả bữa', () => { for (const q of ['pho bo', 'cơm tấm', 'bún riêu', '2']) expect(looksLikeMeal(q)).toBe(false); });
});
