import { expect, test } from 'vitest';
import { EXERCISES, BY_ID } from '#lib/data/exercises.ts';
import { motionOf } from '#lib/body/moves.ts';
import { sample, duration } from '#lib/body/motions.ts';
import { anglesOf, stepAt, stepsOf } from '#lib/body/steps.ts';

test('mọi bài có mốc hợp lệ, tăng dần, tên không trùng', () => {
	for (const e of EXERCISES) {
		const s = stepsOf(motionOf(e));
		expect(s.length, e.id).toBeLessThanOrEqual(8);
		expect(new Set(s.map((x) => x.vi)).size, e.id).toBe(s.length);
		s.forEach((x, i) => { expect(x.at, e.id).toBeGreaterThanOrEqual(i ? s[i - 1].at + 0.001 : 0); expect(x.at).toBeLessThan(1); expect(stepAt(s, x.at), e.id).toBe(i); });
	}
});
test('squat: mốc phát lực nằm giữa đường đi lên', () => {
	const m = motionOf(BY_ID.get('Barbell_Full_Squat')!), s = stepsOf(m), k = (i: number) => sample(m, s[i].at * duration(m)).pose.L.knee;
	expect(s.map((x) => x.vi)).toEqual(['Bắt đầu', 'Phát lực', 'Hết biên độ', 'Hạ về']);
	expect(k(0)).toBeGreaterThan(k(1)); expect(k(1)).toBeGreaterThan(k(2)); expect(k(3)).toBeGreaterThan(k(2));
});
test('nằm ngửa thì gọi góc theo phía chân, phía đầu', () => {
	expect(anglesOf(motionOf(BY_ID.get('Barbell_Bench_Press_-_Medium_Grip')!)).map((a) => a.vi)).toEqual(['Phía chân', 'Bên', 'Phía đầu', 'Trên']);
});
