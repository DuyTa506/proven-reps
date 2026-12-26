import { describe, expect, it } from 'vitest';
import { applyPose, buildBones, fullPose, JOINTS, palm } from '../src/lib/body/rig.ts';
import { duration, MOTIONS, sample } from '../src/lib/body/motions.ts';
import { BY_ID, EXERCISES, search } from '../src/lib/data/exercises.ts';
import { ACTIONS } from '../src/lib/data/joints.ts';
import { activation, GROUP_IDS, levelOf, loads, MUSCLE, MUSCLES, PARTS } from '../src/lib/data/muscles.ts';
import { FAMILIES, HEADS, headShare } from '../src/lib/data/heads.ts';
import { jointMoves, weeklySets } from '../src/lib/data/analysis.ts';
import { suggest, swap, type Options } from '../src/lib/data/plan.ts';

describe('khung xương', () => {
	it('hai bên đối xứng', () => {
		const s = buildBones();
		applyPose(s, fullPose({ elev: 80, plane: 40, elbow: 70, pron: 90, hip: 60, knee: 40 }));
		const l = palm(s, 'L'), r = palm(s, 'R');
		expect(l.x).toBeCloseTo(-r.x, 5); expect(l.y).toBeCloseTo(r.y, 5); expect(l.z).toBeCloseTo(r.z, 5);
	});
	it('gập khuỷu đưa bàn tay lên trước, nâng tay 180 độ đưa tay qua đầu', () => {
		const s = buildBones();
		applyPose(s, fullPose({ elev: 0, elbow: 0 })); const y0 = palm(s, 'L').y;
		applyPose(s, fullPose({ elev: 0, elbow: 90 })); expect(palm(s, 'L').y).toBeGreaterThan(y0 + 0.2); expect(palm(s, 'L').z).toBeGreaterThan(0.2);
		applyPose(s, fullPose({ elev: 178, elbow: 0 })); expect(palm(s, 'L').y).toBeGreaterThan(1.8);
	});
	it('mọi mẫu chuyển động khép vòng, không có góc lỗi', () => {
		for (const m of Object.values(MOTIONS)) for (let i = 0; i <= 20; i++) {
			const { pose, effort } = sample(m, (i / 20) * duration(m));
			expect(effort).toBeGreaterThanOrEqual(0); expect(effort).toBeLessThanOrEqual(1);
			for (const v of [...Object.values(pose.L), ...Object.values(pose.R), pose.pitch]) expect(Number.isFinite(v)).toBe(true);
		}
		expect(JOINTS).toHaveLength(35);
	});
});
describe('dữ liệu', () => {
	it('mỗi cơ có mesh hai bên và mỗi nhóm bài tập có cơ', () => {
		for (const m of MUSCLES) expect(PARTS.get(m.id)!.length, m.id).toBeGreaterThan(0);
		for (const g of GROUP_IDS) expect(activation(loads([g], [])).size, g).toBeGreaterThan(1);
	});
	it('944 bài đều có mẫu chuyển động và cơ hợp lệ', () => {
		expect(EXERCISES).toHaveLength(944);
		for (const e of EXERCISES) { expect(MOTIONS[e.m], e.id).toBeDefined(); for (const g of [...e.p, ...e.s]) expect(GROUP_IDS).toContain(g); }
	});
	it('cử động khớp trỏ tới cơ có thật', () => { for (const a of ACTIONS.values()) for (const m of [...a.prime, ...a.assist]) expect(MUSCLE.has(m), `${a.id}: ${m}`).toBe(true); });
	it('tìm không dấu', () => { expect(search({ q: 'day nguc' }).length).toBeGreaterThan(5); expect(search({ q: 'zzzz' })).toHaveLength(0); });
});
describe('phân tích động tác', () => {
	const ids = (m: string) => jointMoves(MOTIONS[m]).map((x) => x.action.id);
	it('đọc đúng khớp và chiều', () => {
		expect(ids('squat')).toEqual(expect.arrayContaining(['hong-duoi', 'goi-duoi', 'chan-nhon']));
		expect(ids('bench_press')).toEqual(expect.arrayContaining(['vai-ngang', 'khuyu-duoi']));
		expect(ids('pull_up')).toEqual(expect.arrayContaining(['vai-khep', 'khuyu-gap']));
		expect(ids('bent_row')).toEqual(expect.arrayContaining(['vai-duoi', 'khuyu-gap', 'ba-khep']));
		expect(ids('curl')).toEqual(['khuyu-gap']);
		expect(ids('lateral_raise')).toContain('vai-dang');
	});
	it('chỉ tô cơ mà khớp chuyển động cần tới', () => {
		const of = (id: string) => { const e = BY_ID.get(id)!; return new Map(loads(e.p, e.s, MOTIONS[e.m]).map((l) => [l.muscle.id, l.level])); };
		const bench = of('Barbell_Bench_Press_-_Medium_Grip');
		expect(bench.get('nguc-lon')).toBe(1); expect(bench.get('rang-truoc')).toBeLessThan(0.5); expect(bench.has('delta-truoc')).toBe(true); expect(bench.has('delta-sau')).toBe(false); expect(bench.has('duoi-gai')).toBe(false);
		expect(of('Barbell_Squat').has('may')).toBe(false); expect(of('Barbell_Squat').get('rong-ngoai')).toBe(1);
		for (const e of EXERCISES) expect(loads(e.p, e.s, MOTIONS[e.m]).length, e.id).toBeGreaterThan(0);
	});
	it('đếm hiệp trong 7 ngày, cơ phụ nửa hiệp', () => {
		const now = 1e12, e = EXERCISES.find((x) => x.p[0] === 'chest' && x.s.includes('triceps'))!, sets = [{ kg: 1, reps: 1 }, { kg: 1, reps: 1 }];
		const w = new Map(weeklySets([{ at: now, items: [{ id: e.id, sets }] }, { at: now - 8 * 864e5, items: [{ id: e.id, sets }] }], now));
		expect(w.get('chest')).toBe(2); expect(w.get('triceps')).toBe(1);
	});
});
describe('lập buổi tập', () => {
	const o: Options = { focus: 'full', goal: 'muscle', equip: ['body only', 'dumbbell'], level: 'beginner', count: 6 };
	it('đúng số bài, không trùng, đúng dụng cụ và trình độ', () => {
		const { items } = suggest(o, 'a');
		expect(items).toHaveLength(6); expect(new Set(items.map((i) => i.id)).size).toBe(6);
		for (const i of items) { const e = BY_ID.get(i.id)!; expect(o.equip).toContain(e.q); expect(e.l).toBe('beginner'); }
	});
	it('tránh nhóm cơ vừa tập trong 48 giờ', () => {
		const now = 1e12, id = EXERCISES.find((e) => e.p[0] === 'chest' && e.c === 'strength')!.id;
		const r = suggest(o, 'a', [{ at: now - 36e5, items: [{ id, sets: [{ kg: 20, reps: 10 }] }] }], BY_ID, now);
		expect(r.skipped).toContain('chest'); for (const i of r.items) expect(BY_ID.get(i.id)!.p).not.toContain('chest');
		expect(suggest(o, 'a', [{ at: now - 72 * 36e5, items: [{ id, sets: [{ kg: 20, reps: 10 }] }] }], BY_ID, now).skipped).toHaveLength(0);
	});
	it('không có dụng cụ phù hợp thì trả về rỗng', () => expect(suggest({ ...o, equip: ['foam roll'] }, 'a').items).toHaveLength(0));
	it('đổi bài giữ nguyên nhóm cơ', () => { const [f] = suggest(o, 'b').items; const n = swap(f.id, o, [f.id], 'c')!; expect(n.id).not.toBe(f.id); expect(n.p[0]).toBe(BY_ID.get(f.id)!.p[0]); });
});

describe('đầu cơ', () => {
	const share = (m: string, muscle: string) => { const x = MOTIONS[m]; return headShare(muscle, x, jointMoves(x)); };
	it('mỗi mảnh trên hình thuộc đúng một đầu, mã không trùng', () => {
		expect(new Set(HEADS.map((h) => h.id)).size).toBe(HEADS.length);
		const parts = HEADS.flatMap((h) => h.parts);
		expect(new Set(parts).size).toBe(parts.length);
		for (const h of HEADS) { expect(h.parts.length % 2, h.id).toBe(0); expect(PARTS.has(h.muscle), h.id).toBe(true); expect(PARTS.has(h.id), h.id).toBe(false); }
		for (const f of FAMILIES) for (const id of f.members) expect(PARTS.has(id), id).toBe(true);
	});
	it('mẫu động tác cho ra đúng đầu theo nghiên cứu', () => {
		expect(share('triceps_overhead', 'tam-dau')!['tam-dau-dai']).toBe(1);
		expect(share('bench_press', 'tam-dau')!['tam-dau-dai']).toBeLessThan(share('bench_press', 'tam-dau')!['tam-dau-ngoai']);
		expect(share('incline_press', 'nguc-lon')!['nguc-tren']).toBe(1);
		expect(share('bench_press', 'nguc-lon')!['nguc-giua']).toBe(1);
		expect(share('dip', 'nguc-lon')!['nguc-duoi']).toBe(1);
		expect(share('leg_curl', 'nhi-dau-dui')!['nhi-dau-dui-ngan']).toBe(1);
		expect(share('rdl', 'nhi-dau-dui')!['nhi-dau-dui-ngan']).toBeLessThan(0.3);
		expect(share('hip_abduction', 'mong-lon')!['mong-lon-tren']).toBe(1);
	});
	it('squat không tính cơ thẳng đùi là chính, nhón gót ngồi thì cơ dép làm chính', () => {
		const of = (g: Parameters<typeof loads>[0], m: string, id: string) => levelOf(loads(g, [], MOTIONS[m]), id);
		expect(of(['quadriceps'], 'squat', 'thang-dui')).toBeLessThan(0.5);
		expect(of(['quadriceps'], 'leg_extension', 'thang-dui')).toBe(1);
		expect(of(['calves'], 'calf_raise_seated', 'bung-chan')).toBeLessThan(of(['calves'], 'calf_raise_seated', 'dep'));
		expect(of(['calves'], 'calf_raise', 'bung-chan')).toBe(1);
		expect(of(['shoulders'], 'external_rotation', 'duoi-gai')).toBe(1);
		expect(of(['forearms'], 'wrist_curl', 'gap-co-tay')).toBeGreaterThan(of(['forearms'], 'wrist_curl', 'duoi-co-tay'));
		expect(of(['abdominals'], 'side_bend', 'cheo-ngoai')).toBe(1);
		expect(of(['abdominals'], 'crunch', 'cheo-ngoai')).toBe(0.5);
	});
});
