import { describe, expect, it } from 'vitest';
import { DISHES, eat, findDishes, proteinIdeas } from '../src/lib/data/foods.ts';
import { advice, dayKey, eatenSum, PREFS, targets, weightNow, type Days } from '../src/lib/data/nutrition.ts';
import { blankProfile, type GoalId, type HealthId, type Profile } from '../src/lib/data/profile.ts';
import { bedtime, lighten, readiness } from '../src/lib/data/recovery.ts';
import { parseBackup } from '../src/lib/data/store.ts';

const NOW = new Date(2026, 11, 26, 12).getTime();
const who = (x: Partial<Profile> = {}): Profile => ({ ...blankProfile(), sex: 'm', born: 1996, cm: 170, kg: 70, goal: 'muscle', days: [0, 2, 4], minutes: 60, ...x });
const full = (p: Profile, d: Days = {}, pref = PREFS) => { const t = targets(p, d, pref, NOW); if ('missing' in t) throw new Error(t.missing); return t; };
const weeks = (a: number, b: number): Days => { const d: Days = {}; for (let i = 0; i < 14; i++) d[dayKey(NOW, i)] = { eaten: [], kg: i < 7 ? b : a }; return d; };

describe('mục tiêu ăn', () => {
	it('không bao giờ dưới mức sàn, với mọi thể trạng và mục tiêu', () => {
		for (const sex of ['m', 'f'] as const) for (const born of [1946, 1976, 2006]) for (const cm of [145, 165, 190]) for (const kg of [38, 60, 90, 150]) for (const goal of ['fat', 'muscle', 'strong', 'health', 'move'] as GoalId[]) {
			const t = full(who({ sex, born, cm, kg, goal }), {}, { ...PREFS, adjust: -400 });
			expect(t.kcal + 25).toBeGreaterThanOrEqual(Math.max(t.bmr, sex === 'm' ? 1500 : 1200));
			expect(t.p).toBeGreaterThan(35); expect(t.p).toBeLessThan(260); expect(t.c).toBeGreaterThan(0); expect(t.f[0]).toBeLessThan(t.f[1]);
		}
	});
	it('không cắt calo khi thiếu cân hoặc đang bệnh; không đặt mức khi có thai hay dưới 18', () => {
		const thin = full(who({ kg: 48, goal: 'fat' })); expect(thin.kcal).toBeGreaterThanOrEqual(thin.tdee - 50);
		const ill = full(who({ goal: 'fat', health: ['chronic'] })); expect(ill.kcal).toBeGreaterThanOrEqual(ill.tdee - 50); expect(ill.p).toBeLessThanOrEqual(75);
		for (const h of ['pregnant', 'postpartum'] as HealthId[]) expect(targets(who({ sex: 'f', health: [h] }), {}, PREFS, NOW)).toMatchObject({ missing: 'doctor' });
		expect(targets(who({ born: 2010 }), {}, PREFS, NOW)).toEqual({ missing: 'minor' }); expect(targets(who({ cm: null }), {}, PREFS, NOW)).toEqual({ missing: 'body' });
	});
	it('chỉnh theo cân nặng thật, không chỉnh liên tục', () => {
		const p = who({ goal: 'fat', kg: 80 });
		expect(advice(p, weeks(80, 80), PREFS, NOW)?.change).toBe(-100); expect(advice(p, weeks(80, 78.5), PREFS, NOW)?.change).toBe(150); expect(advice(p, weeks(80, 79.6), PREFS, NOW)?.change).toBe(0);
		expect(advice(p, weeks(80, 80), { ...PREFS, adjustedAt: NOW - 5 * 864e5 }, NOW)).toBeNull(); expect(advice(p, {}, PREFS, NOW)).toBeNull();
		expect(weightNow(p, weeks(80, 78), NOW)).toBeCloseTo(78);
	});
	it('đang tăng cân mà đã chạm sàn thì không khen là giảm hợp lý', () => {
		const p = who({ goal: 'fat', sex: 'f', born: 1966, cm: 150, kg: 48, job: 'sit', days: [0], minutes: 15 }), low = { ...PREFS, adjust: -400 };
		const up = advice(p, weeks(48, 48.3), low, NOW)!;
		expect(up.change).toBe(0); expect(up.text).toContain('đang tăng'); expect(up.text).toContain('sàn an toàn'); expect(up.text).not.toContain('hợp lý');
	});
	it('mục tiêu phụ chỉ tính khi mục tiêu chính không đụng tới cân nặng', () => {
		const base = who({ goal: 'health', kg: 80 });
		expect(full({ ...base, goal2: 'fat' }).kcal).toBe(full({ ...base, goal: 'fat' }).kcal);
		expect(full({ ...base, goal2: 'fat' }).notes.join()).toContain('mục tiêu phụ');
		expect(full(who({ goal: 'muscle', goal2: 'fat' })).kcal).toBe(full(who({ goal: 'muscle' })).kcal);
	});
});
describe('món ăn', () => {
	it('số liệu khớp với đạm, bột, béo và nằm trong khoảng hợp lý', () => {
		expect(DISHES.length).toBe(205);
		for (const d of DISHES) {
			const [k, p, c, f] = d.n, calc = p * 4 + c * 4 + f * 9 + (d.id === 'bia' ? 90 : 0); // bia: phần còn lại là cồn, 7 kcal mỗi gam
			expect(Math.abs(k - calc), d.id).toBeLessThan(Math.max(25, k * 0.12)); expect(k, d.id).toBeGreaterThan(20); expect(k, d.id).toBeLessThan(1000);
			for (let i = 0; i < d.options.length; i++) expect(eat(d, 'trua', 1, [i]).n.every((x) => x >= 0), d.id).toBe(true);
		}
	});
	it('ăn chay và dị ứng không lọt món cấm; gõ không dấu vẫn ra', () => {
		const meat = /bò|gà|heo|cá |tôm|sườn|trứng|thịt|chả/i;
		for (const d of findDishes('', { ...PREFS, veg: true })) if (d.id !== 'banh_bo') expect(d.vi).not.toMatch(meat); // bánh bò: tên có "bò" nhưng là bánh bột gạo
		expect(findDishes('', { ...PREFS, avoid: ['tom_cua'] }).some((d) => /tôm|cua/i.test(d.vi))).toBe(false); expect(findDishes('', { ...PREFS, avoid: ['trung'] }).some((d) => /trứng/i.test(d.vi))).toBe(false);
		expect(findDishes('pho bo', PREFS)[0].id).toBe('pho_bo_tai');
		for (const d of proteinIdeas(40, 500, { ...PREFS, veg: true })) { expect(d.veg).toBe(true); expect(d.n[0]).toBeLessThanOrEqual(500); }
		expect(proteinIdeas(3, 500, PREFS)).toEqual([]);
	});
	it('cộng đúng khẩu phần', () => { const d = DISHES[0]; expect(eatenSum({ eaten: [eat(d, 'sang', 2), eat(d, 'toi', 0.5)] })[0]).toBeCloseTo(d.n[0] * 2.5, 0); });
});
describe('hồi phục', () => {
	const day = (x: object, n = 1): Days => Object.fromEntries([...Array(n)].map((_, i) => [dayKey(NOW, i), { eaten: [], ...x }]));
	it('một đêm kém không sao, nhiều dấu hiệu thì giảm', () => {
		expect(readiness({}, NOW).level).toBe('unknown'); expect(readiness(day({ sleep: 5.5 }), NOW).level).toBe('ok'); expect(readiness(day({ sleep: 5 }, 3), NOW).level).toBe('light');
		expect(readiness(day({ sleep: 5, sore: 3, energy: 0 }, 3), NOW).level).toBe('rest'); expect(readiness(day({ sleep: 8, sore: 0, energy: 3 }, 3), NOW).level).toBe('ok');
		expect(lighten([{ id: 'x', sets: 3, reps: 8, rest: 90 }, { id: 'y', sets: 1, reps: 8, rest: 90 }]).map((i) => i.sets)).toEqual([2, 1]);
	});
	it('giờ đi ngủ qua nửa đêm', () => { expect(bedtime('06:30', 7)).toBe('22:45'); expect(bedtime('09:00', 8)).toBe('00:15'); });
	it('sao lưu cũ chưa có phần ăn ngủ vẫn đọc được, dòng hỏng bị bỏ', () => {
		const old = parseBackup(JSON.stringify({ v: 1, me: 'a', people: [{ id: 'a' }] }))!; expect(old.people[0].days).toEqual({}); expect(old.people[0].prefs).toEqual(PREFS);
		const d = parseBackup(JSON.stringify({ v: 1, me: 'a', people: [{ id: 'a', days: { '2026-12-26': { eaten: [null, { vi: 'x', n: [1, 2] }, { id: '', vi: 'Xôi', meal: 'sang', qty: 1, opts: [], n: [1, 2, 3, 4] }], sleep: 99, kg: 70 }, bad: {} } }] }))!.people[0].days;
		expect(Object.keys(d)).toEqual(['2026-12-26']); expect(d['2026-12-26'].eaten).toHaveLength(1); expect(d['2026-12-26'].sleep).toBeUndefined(); expect(d['2026-12-26'].kg).toBe(70);
	});
});
