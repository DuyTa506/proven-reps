import { describe, expect, it } from 'vitest';
import { BY_ID } from '../src/lib/data/exercises.ts';
import { blankProfile, EXPS, HOME_KIT, MINUTES, PAINS, PLACES, problem, SPLITS, suggestDays, suggestTime, type PainId, type Profile, type SplitId } from '../src/lib/data/profile.ts';
import { allowed, buildProgram, carryOver, dayIndex, minutesOf, nextTarget, plannedSets, shorten, thisWeek, weekStart } from '../src/lib/data/program.ts';
import { STAPLES } from '../src/lib/data/staples.ts';
import { migrate, parseBackup } from '../src/lib/data/store.ts';
import type { Session } from '../src/lib/data/plan.ts';

const who = (o: Partial<Profile>): Profile => { const p = { ...blankProfile(), sex: 'f' as const, born: 1995, slots: ['0-toi', '1-toi', '2-toi', '3-toi', '4-toi', '5-sang', '6-sang'], ...o }; return { ...p, days: o.days ?? suggestDays(p) }; };
const DAY = 864e5, MON = new Date(2026, 11, 21, 9).getTime(); // thứ hai
const sets = (p: Profile) => new Map(plannedSets(buildProgram(p, 's').days));

describe('hồ sơ', () => {
	it('chọn ngày cách xa nhau, đúng ngày rảnh', () => {
		expect(suggestDays(who({ slots: ['0-toi', '1-toi', '3-toi'], days: [] })).length).toBe(3);
		const two = suggestDays({ ...who({}), flexible: true, flexDays: 2 }); expect(two[1] - two[0]).toBeGreaterThanOrEqual(3);
		const d = suggestDays({ ...who({}), days: [] }); expect(d).toHaveLength(3); for (let i = 1; i < 3; i++) expect(d[i] - d[i - 1]).toBeGreaterThan(1);
		expect(suggestTime(who({ slots: ['0-trua', '2-trua', '4-toi'] }))).toBe('12:00');
	});
	it('chặn câu trả lời sai và người chưa hỏi bác sĩ', () => {
		expect(problem('you', { ...who({}), born: 1800 })).not.toBe(''); expect(problem('you', who({ kg: 5 }))).not.toBe(''); expect(problem('you', who({}))).toBe('');
		expect(problem('health', who({ health: ['heart'] }))).not.toBe(''); expect(problem('health', who({ health: ['heart'], cleared: true }))).toBe('');
		expect(problem('slots', who({ slots: [] }))).not.toBe(''); expect(problem('slots', who({ slots: [], flexible: true }))).toBe('');
	});
});
describe('kế hoạch tuần', () => {
	it('bài nền đều có thật', () => { expect(STAPLES.size).toBeGreaterThan(100); for (const id of STAPLES) expect(BY_ID.has(id), id).toBe(true); });
	it('mọi tổ hợp nơi tập, trình độ, thời gian: vừa giờ, không trùng bài trong buổi, đúng dụng cụ', () => {
		for (const place of Object.keys(PLACES) as (keyof typeof PLACES)[]) for (const exp of Object.keys(EXPS) as (keyof typeof EXPS)[]) for (const minutes of MINUTES) for (const n of [1, 2, 3, 4, 5, 6, 7]) {
			const p = who({ place, exp, minutes, kit: Object.keys(HOME_KIT), days: [0, 1, 2, 3, 4, 5, 6].slice(0, n) }), ok = new Set(allowed(p).map((e) => e.id)), g = buildProgram(p, 'x');
			expect(g.days).toHaveLength(n);
			for (const d of g.days) {
				const tag = `${place} ${exp} ${minutes} ${n} ${d.title}`;
				expect(minutesOf(d.items), tag).toBeLessThanOrEqual(minutes + 2); expect(new Set(d.items.map((i) => i.id)).size).toBe(d.items.length);
				if (n <= 3) expect(d.items.length, tag).toBeGreaterThan(1);
				for (const i of d.items) expect(ok.has(i.id)).toBe(true);
			}
		}
	});
	it('ba buổi ở phòng gym: nhóm lớn được tập ít nhất 2 buổi và đủ hiệp', () => {
		const p = who({ exp: 'to2y', minutes: 60, goal: 'muscle' }), g = buildProgram(p, 's'), n = sets(p);
		for (const k of ['quadriceps', 'chest', 'hamstrings'] as const) {
			expect(n.get(k), k).toBeGreaterThanOrEqual(8); expect(n.get(k), k).toBeLessThanOrEqual(16);
			expect(g.days.filter((d) => d.items.some((i) => { const e = BY_ID.get(i.id)!; return e.p.includes(k) || e.s.includes(k); })).length, k).toBeGreaterThanOrEqual(2);
		}
	});
	it('ưu tiên mông thì mông nhiều hiệp hơn', () => expect(sets(who({ exp: 'under6m', minutes: 60, priority: ['glutes'] })).get('glutes')!).toBeGreaterThan(sets(who({ exp: 'under6m', minutes: 60 })).get('glutes')!));
	it('phòng gym chỉ dùng bài nền, bài bụng không tập nặng 5 lần, có cả bài cô lập', () => {
		for (const exp of ['none', 'to2y', 'over2y'] as const) for (const goal of ['strong', 'muscle'] as const) for (const seed of ['1', '2', '3']) {
			const all = buildProgram(who({ exp, goal, minutes: 60 }), seed).days.flatMap((d) => d.items);
			for (const i of all) { const e = BY_ID.get(i.id)!; expect(STAPLES.has(i.id), i.id).toBe(true); if (e.p.includes('abdominals')) expect(i.reps).toBeGreaterThan(8); if (exp === 'none') expect(e.m).not.toBe('pull_up'); }
			expect(all.some((i) => BY_ID.get(i.id)!.k === 'isolation')).toBe(true);
		}
	});
	it('người mới không gặp biến thể khó', () => { for (const e of allowed(who({ place: 'none' }))) expect(e.en).not.toMatch(/Decline Push|Jump|Single-Arm Push/); });
	it('mọi kiểu chia lịch: buổi nào cũng có bài, vừa giờ, không bỏ sót nhóm cơ lớn', () => {
		for (const split of Object.keys(SPLITS) as SplitId[]) for (const exp of ['none', 'to2y', 'over2y'] as const) for (let n = 1; n <= 7; n++) {
			const p = who({ split, exp, minutes: 60, days: [0, 1, 2, 3, 4, 5, 6].slice(0, n) }), g = buildProgram(p, 'x'), tag = `${split} ${exp} ${n}`;
			for (const d of g.days) { expect(d.items.length, tag + d.title).toBeGreaterThan(1); expect(minutesOf(d.items), tag).toBeLessThanOrEqual(62); }
			const have = new Map(plannedSets(g.days)); for (const k of ['chest', 'quadriceps', 'hamstrings', 'lats', 'middle back', 'shoulders'] as const) expect(have.get(k) ?? 0, `${tag} ${k}`).toBeGreaterThan(0);
		}
		const t = (split: SplitId, n: number) => buildProgram(who({ split, exp: 'to2y', minutes: 60, days: [0, 1, 2, 3, 4].slice(0, n) }), 'x');
		expect(t('ul', 4).days.map((d) => d.title)).toEqual(['Thân trên', 'Thân dưới', 'Thân trên', 'Thân dưới']); expect(t('bro', 5).days[0].title).toBe('Ngực');
		expect(t('bro', 5).why.some((w) => w.text.includes('chỉ được tập 1 lần'))).toBe(true); expect(t('bro', 2).days[0].title).toContain('Toàn thân');
	});
	it('nam và nữ cùng câu trả lời thì cùng bài', () => expect(buildProgram(who({ sex: 'm' }), 's').days).toEqual(buildProgram(who({ sex: 'f' }), 's').days));
	it('chỗ đau và sức khoẻ loại đúng bài', () => {
		const m = (p: Profile) => new Set(allowed(p).map((e) => e.m));
		expect(m(who({ pain: ['knee'] })).has('squat')).toBe(false); expect(m(who({ pain: ['back'] })).has('deadlift')).toBe(false); expect(m(who({ pain: ['shoulder'] })).has('overhead_press')).toBe(false);
		expect(m(who({ exp: 'over2y', health: ['pressure'], cleared: true })).has('snatch')).toBe(false); expect(m(who({ place: 'none' })).has('pull_up')).toBe(false); expect(m(who({ place: 'park', exp: 'to2y' })).has('pull_up')).toBe(true);
		for (const x of Object.keys(PAINS) as PainId[]) expect(buildProgram(who({ pain: [x] })).days[0].items.length, x).toBeGreaterThan(1);
	});
	it('bản 15 phút thật sự vừa 15 phút', () => { for (const d of buildProgram(who({ exp: 'over2y', minutes: 90, goal: 'strong' })).days) { const s = shorten(d.items); expect(s.length).toBeGreaterThan(1); expect(minutesOf(s)).toBeLessThanOrEqual(17); } });
});
describe('lịch tuần này', () => {
	const p = who({ days: [0, 2, 4] }), g = buildProgram(p, 's', MON), done = (plan: number, at: number): Session => ({ at, plan, made: g.made, items: [{ id: g.days[plan].items[0].id, sets: [{ kg: 0, reps: 8 }] }] });
	it('đúng ngày', () => { expect(weekStart(MON + 6 * DAY)).toBe(weekStart(MON)); expect(dayIndex(MON)).toBe(0); expect(thisWeek(p, g, [], MON).map((s) => [s.day, s.state])).toEqual([[0, 'today'], [2, 'next'], [4, 'next']]); });
	it('lỡ thứ hai thì dời, không chồng buổi', () => {
		const w = thisWeek(p, g, [], MON + DAY); expect(w).toHaveLength(3); expect(new Set(w.map((s) => s.day)).size).toBe(3);
		expect(w.find((s) => s.plan === 0)).toMatchObject({ moved: true, day: 6 });
	});
	it('đổi bài giữa tuần không mất buổi đã tập', () => { const n = buildProgram(p, 'khác', MON + DAY); expect(thisWeek(p, n, carryOver([done(0, MON)], g, n), MON + DAY).filter((s) => s.state === 'done')).toHaveLength(1); });
	it('lập kế hoạch giữa tuần: bắt đầu từ buổi đầu, không báo lỡ', () => {
		const at = (d: number) => buildProgram(p, 's', MON + d * DAY), w = (d: number) => thisWeek(p, at(d), [], MON + d * DAY).map((s) => [s.plan, s.day, s.state]);
		expect(w(1)).toEqual([[0, 2, 'next'], [1, 4, 'next']]); expect(w(4)).toEqual([[0, 4, 'today']]); expect(w(5)).toEqual([]);
	});
	it('hết ngày thì báo bỏ', () => expect(thisWeek(p, g, [done(0, MON)], MON + 6 * DAY).map((s) => s.state).sort()).toEqual(['done', 'dropped', 'today']));
	it('tập xong hôm nay thì không xếp thêm buổi hôm nay; tuần sau bắt đầu lại', () => {
		expect(thisWeek(p, g, [done(0, MON)], MON + 36e5).filter((s) => s.day === 0)).toEqual([{ plan: 0, day: 0, state: 'done', moved: false }]);
		expect(thisWeek(p, g, [done(0, MON)], MON + 7 * DAY)[0].state).toBe('today');
	});
});
describe('gợi ý mức tạ', () => {
	const e = BY_ID.get('Barbell_Bench_Press_-_Medium_Grip')!, item = { id: e.id, sets: 3, reps: 8, rest: 90 };
	const h = (...s: [number, number, number?][]): Session[] => [{ at: 1, items: [{ id: e.id, sets: s.map(([kg, reps, rir]) => ({ kg, reps, ...(rir === undefined ? {} : { rir }) })) }] }];
	it('đủ số lần thì tăng tạ, chưa đủ thì tăng lần, hụt thì giảm', () => {
		expect(nextTarget(e, item, h([40, 12, 1], [40, 12, 1]))).toMatchObject({ kg: 42.5, reps: 8 });
		expect(nextTarget(e, item, h([40, 9, 2], [40, 9, 2]))).toMatchObject({ kg: 40, reps: 10 });
		expect(nextTarget(e, item, h([40, 8, 4], [40, 8, 4]))).toMatchObject({ kg: 42.5, reps: 8 });
		expect(nextTarget(e, item, h([40, 6, 0], [40, 5, 0])).kg).toBeLessThan(40);
		expect(nextTarget(e, item, h([40, 12, 0], [40, 12, 0]))).toMatchObject({ kg: 40, reps: 12 });
		expect(nextTarget(e, item, h([40, 12, 1], [40, 12, 1]), true).kg).toBe(40); expect(nextTarget(e, item, [])).toMatchObject({ kg: 0, reps: 8 });
	});
});
describe('lưu trữ', () => {
	const old: Record<string, string> = { 'cx.history': JSON.stringify([{ at: 5, items: [{ id: 'x', sets: [{ kg: 1, reps: 2 }] }] }]), 'cx.options': '{"count":4}' };
	it('chuyển nhật ký bản cũ, không mất', () => { const d = migrate((k) => old[k] ?? null); expect(d.people[0].history).toHaveLength(1); expect(d.people[0].options).toMatchObject({ count: 4, level: 'beginner' }); });
	it('dữ liệu hỏng không làm sập', () => { expect(migrate(() => '{oops').people).toHaveLength(1); expect(parseBackup('{"v":2}')).toBeNull(); expect(parseBackup('{"v":1,"people":[{"id":"a","history":"x"}]}')!.people[0].history).toEqual([]); });
	it('sao lưu rồi nhập lại y nguyên', () => { const d = migrate((k) => old[k] ?? null); expect(parseBackup(JSON.stringify(d))).toEqual(d); });
});
