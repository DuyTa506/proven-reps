import { describe, expect, it } from 'vitest';
import { BY_ID } from '../src/lib/data/exercises.ts';
import { again, replaceItem, type Item, type Options } from '../src/lib/data/plan.ts';
import { blankProfile } from '../src/lib/data/profile.ts';
import { alternatives } from '../src/lib/data/program.ts';
import { blankPerson, parseBackup } from '../src/lib/data/store.ts';

const BP = 'Barbell_Bench_Press_-_Medium_Grip', SQ = 'Barbell_Full_Squat', PU = 'Pushups';
const it3 = (id: string): Item => ({ id, sets: 3, reps: 8, rest: 90 }), o: Options = { focus: 'full', goal: 'muscle', equip: ['body only', 'dumbbell', 'barbell', 'machine'], level: 'intermediate', count: 6 };

describe('đổi bài giữa buổi', () => {
	it('chưa ghi hiệp nào thì thay thẳng', () => {
		expect(replaceItem([it3(SQ), it3(BP)], {}, 1, PU)).toEqual({ items: [it3(SQ), it3(PU)], index: 1 });
	});
	it('đã ghi thì giữ bài cũ, bài mới nhận phần còn lại', () => {
		const r = replaceItem([it3(BP), it3(SQ)], { [BP]: [{ kg: 40, reps: 8 }] }, 0, PU);
		expect(r.items.map((x) => [x.id, x.sets])).toEqual([[BP, 1], [PU, 2], [SQ, 3]]); expect(r.index).toBe(1);
	});
	it('gợi ý cùng nhóm cơ, có dụng cụ khác, không trùng bài đang có', () => {
		const a = alternatives(BP, null, o, [BP, PU]);
		expect(a.length).toBe(5);
		for (const e of a) { expect(e.p[0]).toBe('chest'); expect([BP, PU]).not.toContain(e.id); expect(o.equip).toContain(e.q); }
		expect(new Set(a.map((e) => e.q)).size).toBeGreaterThan(1);
	});
	it('tránh chỗ đau và bài không tồn tại', () => {
		const p = { ...blankProfile(), pain: ['knee' as const] };
		expect(alternatives(SQ, p, o, []).every((e) => !['squat', 'lunge', 'leg_press', 'leg_extension', 'step_up'].includes(e.m))).toBe(true);
		expect(alternatives('khong-co', p, o, [])).toEqual([]);
	});
});
describe('mẫu và ghi chú', () => {
	it('tập lại buổi cũ', () => {
		expect(again({ at: 0, items: [{ id: BP, sets: [{ kg: 40, reps: 10 }, { kg: 40, reps: 8 }] }, { id: 'da-go', sets: [{ kg: 1, reps: 1 }] }, { id: SQ, sets: [] }] }, BY_ID)).toEqual([{ id: BP, sets: 2, reps: 8, rest: 90 }]);
	});
	it('bản sao lưu giữ mẫu và ghi chú, bản cũ vẫn đọc được, dòng hỏng bị bỏ', () => {
		const p = { ...blankPerson('a'), saved: [{ id: 'x', name: 'Ngực', items: [it3(BP)] }], notes: { [BP]: 'ghế nấc 4' } };
		expect(parseBackup(JSON.stringify({ v: 1, me: 'a', people: [p] }))!.people[0]).toMatchObject({ saved: p.saved, notes: p.notes });
		const { saved: _s, notes: _n, ...old } = p;
		expect(parseBackup(JSON.stringify({ v: 1, me: 'a', people: [old] }))!.people[0]).toMatchObject({ saved: [], notes: {} });
		expect(parseBackup(JSON.stringify({ v: 1, me: 'a', people: [{ ...p, saved: [null, { id: 1 }], notes: { a: 3 } }] }))!.people[0]).toMatchObject({ saved: [], notes: {} });
	});
});
