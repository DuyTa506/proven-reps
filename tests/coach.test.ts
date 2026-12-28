import { describe, expect, it } from 'vitest';
import { deload, stalls, volumeAdvice } from '../src/lib/data/coach.ts';
import type { Session } from '../src/lib/data/plan.ts';
import { blankProfile, type Profile } from '../src/lib/data/profile.ts';
import { weekStart } from '../src/lib/data/program.ts';

const H = 36e5, DAY = 864e5, WEEK = 7 * DAY, NOW = new Date(2026, 11, 24, 18).getTime();
const SQ = 'Barbell_Full_Squat', PUSH = 'Pushups', CURL = 'Dumbbell_Bicep_Curl', PULL = 'Pullups', SHRUG = 'Barbell_Shrug';
const one = (kg: number, reps = 1) => [{ kg, reps }];
const s = (daysAgo: number, id: string, sets = one(60)): Session => ({ at: NOW - daysAgo * DAY, items: [{ id, sets }] });

describe('bài chững', () => {
	it('nhận ra bài tạ đi ngang, tính số buổi và số ngày, xếp lâu nhất trước', () => {
		const h = [
			s(28, SQ), s(21, SQ, one(57.5)), s(14, SQ, one(57.5)), s(7, SQ, one(57.5)), s(0, SQ, one(57.5)),
			s(21, CURL, one(20)), s(14, CURL, one(18)), s(7, CURL, one(18)), s(0, CURL, one(18))
		];
		const out = stalls(h, NOW);
		expect(out.map((x) => x.id)).toEqual([SQ, CURL]);
		expect(out[0]).toMatchObject({ id: SQ, sessions: 4, days: 28, best: 60, unit: 'kg' });
		expect(out[1]).toMatchObject({ id: CURL, sessions: 3, days: 21, best: 20, unit: 'kg' });
	});
	it('đúng 14 ngày mới tính, thiếu một giờ thì không', () => {
		const ok = [s(20, SQ), s(18, SQ, one(57.5)), s(15, SQ, one(57.5)), s(6, SQ, one(57.5))];
		expect(stalls(ok, NOW)).toMatchObject([{ id: SQ, sessions: 3, days: 14 }]);
		const no = [...ok.slice(0, 3), { at: NOW - (6 + 1 / 24) * DAY, items: [{ id: SQ, sets: one(57.5) }] }];
		expect(stalls(no, NOW)).toEqual([]);
	});
	it('kỷ lục mới đặt lại mốc, còn hơn không quá 0,5 kg thì vẫn tính', () => {
		const base = [s(28, SQ), s(21, SQ, one(59)), s(14, SQ, one(59)), s(7, SQ, one(59)), s(0, SQ, one(59))];
		const up = (kg: number) => base.map((x) => (x.at === NOW - 14 * DAY ? s(14, SQ, one(kg)) : x));
		expect(stalls(up(60.4), NOW)).toMatchObject([{ id: SQ, best: 60, sessions: 4, days: 28 }]);
		expect(stalls(up(60.6), NOW)).toEqual([]);
		expect(stalls([s(28, SQ), s(21, SQ, one(59)), s(14, SQ, one(59)), s(7, SQ, one(59)), s(0, SQ, one(62.5))], NOW)).toEqual([]);
	});
	it('bài tay không tính theo số lần, mỗi lần thêm một cái là mốc mới', () => {
		const h = [28, 21, 14, 7, 0].map((d, i) => s(d, PUSH, [{ kg: 0, reps: [20, 19, 19, 18, 20][i] }]));
		expect(stalls(h, NOW)).toMatchObject([{ id: PUSH, sessions: 4, days: 28, best: 20, unit: 'lần' }]);
		const better = [...h.slice(0, 4), s(0, PUSH, [{ kg: 0, reps: 21 }])];
		expect(stalls(better, NOW)).toEqual([]);
	});
	it('trộn có tạ và tay không thì không so kg với số lần', () => {
		const h = [s(28, PULL, one(10, 5)), ...[21, 14, 7, 0].map((d) => s(d, PULL, [{ kg: 0, reps: 12 }]))];
		expect(stalls(h, NOW)).toEqual([]);
	});
	it('bỏ bài lâu không tập, quá ít buổi trong 70 ngày, bài lạ, giãn cơ và giữ tĩnh', () => {
		const stale = [60, 50, 40, 30, 22].map((d) => s(d, SQ, one(60 - (60 - d) / 10)));
		expect(stalls(stale, NOW)).toEqual([]);
		const few = [s(71, SQ), s(20, SQ, one(57.5)), s(10, SQ, one(57.5)), s(0, SQ, one(57.5))];
		expect(stalls(few, NOW)).toEqual([]);
		const ignored = ['khong-co-bai', '90_90_Hamstring', 'Plank'].flatMap((id) => [28, 21, 14, 7, 0].map((d) => s(d, id, id === 'Plank' ? [{ kg: 0, reps: 20 }] : one(60))));
		expect(stalls(ignored, NOW)).toEqual([]);
	});
	it('chỉ thử tuần nhẹ khi ít nhất hai bài chững và tập đều từ bốn tuần', () => {
		const oneStall = stalls([s(28, SQ), s(21, SQ, one(57.5)), s(14, SQ, one(57.5)), s(7, SQ, one(57.5)), s(0, SQ, one(57.5))], NOW);
		const two = stalls([
			s(28, SQ), s(21, SQ, one(57.5)), s(14, SQ, one(57.5)), s(7, SQ, one(57.5)), s(0, SQ, one(57.5)),
			s(21, CURL, one(20)), s(14, CURL, one(18)), s(7, CURL, one(18)), s(0, CURL, one(18))
		], NOW);
		expect(deload(two, 4)).toBe(true);
		expect(deload(two, 3)).toBe(false);
		expect(deload(oneStall, 10)).toBe(false);
	});
});

describe('tư vấn số hiệp mỗi tuần', () => {
	const W = (n: number) => { let w = weekStart(NOW); for (let i = 0; i < n; i++) w = weekStart(w - WEEK / 2); return w; };
	const inWeek = (w: number, id: string, n: number, day = 0): Session => ({ at: w + day * DAY + 12 * H, items: [{ id, sets: Array.from({ length: n }, () => ({ kg: 0, reps: 10 })) }] });
	it('chưa có dữ liệu thì không nói gì', () => {
		expect(volumeAdvice([], null, NOW)).toEqual([]);
		expect(volumeAdvice([], blankProfile(), NOW)).toEqual([]);
	});
	it('bỏ tuần hiện tại còn dở, kể cả khi tuần đó tập rất nhiều', () => {
		const h = [inWeek(W(2), PUSH, 2), inWeek(W(1), PUSH, 2), inWeek(W(0), PUSH, 30, 1)];
		const out = volumeAdvice(h, null, NOW);
		expect(out.find((x) => x.group === 'chest')).toMatchObject({ avg: 2, kind: 'low', goal: 10 });
		expect(out.find((x) => x.group === 'chest')?.kind).not.toBe('high');
		expect(volumeAdvice([inWeek(W(0), PUSH, 10, 1)], null, NOW)).toEqual([]);
	});
	it('tuần trước buổi đầu không tính, tuần đầu dở dang vẫn tính và chia đúng số tuần', () => {
		const h = [inWeek(W(2), PUSH, 3, 2), inWeek(W(1), PUSH, 3, 2)];
		const chest = volumeAdvice(h, null, NOW).find((x) => x.group === 'chest');
		expect(chest).toMatchObject({ avg: 3, kind: 'low', goal: 10 });
	});
	it('cần ít nhất hai tuần có buổi tập; tuần bỏ trống vẫn là số 0 trong trung bình', () => {
		expect(volumeAdvice([inWeek(W(1), PUSH, 5)], null, NOW)).toEqual([]);
		expect(volumeAdvice([inWeek(W(2), PUSH, 5)], null, NOW)).toEqual([]);
		const skip = [inWeek(W(3), PUSH, 6), inWeek(W(1), PUSH, 6)];
		expect(volumeAdvice(skip, null, NOW).find((x) => x.group === 'chest')).toMatchObject({ avg: 4, kind: 'low' });
	});
	it('cơ chính tính một, cơ phụ tính nửa hiệp; ưu tiên cao trước rồi mới tới thiếu nhiều nhất', () => {
		const h = [inWeek(W(3), PUSH, 4), inWeek(W(2), PUSH, 4), inWeek(W(1), PUSH, 4)];
		const out = volumeAdvice(h, null, NOW);
		expect(out.find((x) => x.group === 'chest')).toMatchObject({ avg: 4, kind: 'low', goal: 10 });
		expect(out.find((x) => x.group === 'shoulders')).toMatchObject({ avg: 2, kind: 'low' });
		expect(out.find((x) => x.group === 'triceps')).toMatchObject({ avg: 2, kind: 'low' });
		const highs = out.filter((x) => x.kind === 'high'), lows = out.filter((x) => x.kind === 'low');
		expect(highs).toEqual([]);
		for (let i = 1; i < lows.length; i++) {
			const gap = (x: typeof lows[number]) => (x.goal - x.avg) / x.goal;
			expect(gap(lows[i - 1])).toBeGreaterThanOrEqual(gap(lows[i]));
		}
		expect(lows.findIndex((x) => x.group === 'chest')).toBeGreaterThan(lows.findIndex((x) => x.group === 'quadriceps'));
	});
	it('quá 20 hiệp mỗi tuần thì báo nhiều, kể cả nhóm phụ, và đứng trước các mục thiếu', () => {
		const h = [W(3), W(2), W(1)].flatMap((w) => [inWeek(w, PUSH, 21), inWeek(w, SHRUG, 21)]);
		const out = volumeAdvice(h, null, NOW);
		expect(out.filter((x) => x.kind === 'high').map((x) => x.group)).toEqual(expect.arrayContaining(['chest', 'traps']));
		expect(out.find((x) => x.group === 'traps')).toMatchObject({ avg: 21, kind: 'high' });
		const firstLow = out.findIndex((x) => x.kind === 'low');
		expect(firstLow).toBeGreaterThan(0);
		expect(out.slice(firstLow).every((x) => x.kind === 'low')).toBe(true);
		const exact = volumeAdvice([W(3), W(2), W(1)].map((w) => inWeek(w, PUSH, 20)), null, NOW);
		expect(exact.some((x) => x.group === 'chest')).toBe(false);
	});
	it('ngưỡng thiếu là dưới 60% mục tiêu, người mới 10 hiệp không bị báo thiếu', () => {
		const beginner = blankProfile(), h10 = [W(3), W(2), W(1)].map((w) => inWeek(w, PUSH, 10));
		expect(volumeAdvice(h10, beginner, NOW).some((x) => x.group === 'chest')).toBe(false);
		const mid: Profile = { ...blankProfile(), exp: 'to2y' };
		const atEdge = volumeAdvice([W(3), W(2), W(1)].map((w) => inWeek(w, PUSH, 6)), mid, NOW);
		expect(atEdge.some((x) => x.group === 'chest')).toBe(false);
		const below = volumeAdvice([W(3), W(2), W(1)].map((w) => inWeek(w, PUSH, 5)), mid, NOW);
		expect(below.find((x) => x.group === 'chest')).toMatchObject({ avg: 5, kind: 'low', goal: 10 });
		const focused: Profile = { ...mid, priority: ['chest'] };
		expect(volumeAdvice([W(3), W(2), W(1)].map((w) => inWeek(w, PUSH, 7)), focused, NOW).find((x) => x.group === 'chest')).toMatchObject({ avg: 7, kind: 'low', goal: 14 });
	});
	it('đã theo đủ kế hoạch app xếp thì không nhắc thiếu, bỏ bớt mới nhắc', () => {
		const plan = [{ day: 0, title: '', items: [{ id: PUSH, sets: 4, reps: 8, rest: 60 }] }], chest = (n: number) => volumeAdvice([W(3), W(2), W(1)].map((w) => inWeek(w, PUSH, n)), null, NOW, plan).some((x) => x.group === 'chest');
		expect(chest(4)).toBe(false); expect(chest(2)).toBe(true);
	});
});
