import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clashes } from '#lib/body/clash.ts';
import { audit, type Fault } from '#lib/body/hold.ts';
import { played, wrongPlayed } from '#lib/body/moves.ts';
import { BY_ID } from '#lib/data/exercises.ts';

const read = (f: string) => JSON.parse(fs.readFileSync(`src/lib/data/${f}.json`, 'utf8'));
const miss = read('mistakes') as Record<string, { vi: string; why: string; fix: string }[]>;
const all = read('exercises') as { id: string }[];
const ids = new Set(all.map((e) => e.id));

// 20 bài bắt buộc, lỗi đầu tiên đúng như đề
const REQUIRED: Record<string, string[]> = {
	'Barbell_Full_Squat': ['gối chụm vào trong'],
	'Bodyweight_Squat': ['nhấc gót khỏi sàn'],
	'Barbell_Deadlift': ['lưng cong tròn'],
	'Romanian_Deadlift': ['gập gối quá nhiều, thành squat'],
	'Barbell_Bench_Press_-_Medium_Grip': ['khuỷu bè ngang vai'],
	'Dumbbell_Bench_Press': ['chỉ hạ nửa chừng'],
	'Pushups': ['hông võng xuống'],
	'Plank': ['hông võng xuống', 'mông chổng lên'],
	'Standing_Dumbbell_Press': ['ngả lưng ra sau'],
	'Side_Lateral_Raise': ['nhún vai lên sát tai'],
	'Barbell_Curl': ['đung đưa thân để hất tạ'],
	'Triceps_Pushdown': ['khuỷu rời khỏi thân'],
	'Wide-Grip_Lat_Pulldown': ['ngả người ra sau quá nhiều'],
	'Pullups': ['chỉ kéo nửa chừng'],
	'Bent_Over_Barbell_Row': ['lưng cong tròn'],
	'One-Arm_Dumbbell_Row': ['xoay cả thân theo tạ'],
	'Seated_Cable_Rows': ['ngả người lấy đà'],
	'Dumbbell_Lunges': ['gối trước chụm vào trong'],
	'Barbell_Hip_Thrust': ['ưỡn lưng ở trên cùng'],
	'Crunches': ['kéo cổ gập về trước']
};

// Chỉ tha lỗi mà chính động tác sai muốn thể hiện, ghi rõ vì sao
const ALLOW: Record<string, string> = {
	'Bodyweight_Squat|nhấc gót khỏi sàn|đổ người': 'nhấc gót dồn trọng tâm ra mũi chân'
};

describe('Lỗi hay gặp của 20 bài', () => {
	it('đủ bài, đúng mã và tên lỗi, mỗi bài tối đa hai lỗi', () => {
		expect(Object.keys(miss).sort()).toEqual(Object.keys(REQUIRED).sort());
		for (const [id, names] of Object.entries(REQUIRED)) {
			expect(ids.has(id), id).toBe(true);
			expect(Array.isArray(miss[id]), id).toBe(true);
			expect(miss[id].length, id).toBeGreaterThan(0);
			expect(miss[id].length, id).toBeLessThanOrEqual(2);
			expect(miss[id].map((w) => w.vi.toLowerCase()), id).toEqual(names);
		}
		for (const id of Object.keys(miss)) expect(ids.has(id), id).toBe(true);
	});
	it('chữ có nội dung, không dùng gạch dài hay mũi tên', () => {
		for (const [id, list] of Object.entries(miss)) for (const w of list) {
			for (const k of ['vi', 'why', 'fix'] as const) {
				expect(typeof w[k], `${id} ${k}`).toBe('string');
				expect(w[k].trim().length, `${id} ${k}`).toBeGreaterThan(0);
				expect(/[—–→←]/.test(w[k]), `${id} ${k}`).toBe(false);
			}
		}
		for (const reason of Object.values(ALLOW)) expect(reason.trim().length).toBeGreaterThan(0);
	});
	it('mỗi bản sai khác bản đúng và được lưu lại', () => {
		for (const [id, list] of Object.entries(miss)) {
			const e = BY_ID.get(id)!;
			const right = played(e);
			list.forEach((w, i) => {
				const wrong = wrongPlayed(e, i);
				expect(wrongPlayed(e, i), `${id} ${w.vi}`).toBe(wrong);
				expect(JSON.stringify(wrong.motion.frames), `${id} ${w.vi}`).not.toBe(JSON.stringify(right.motion.frames));
			});
		}
	});
	it('tay chân vẫn bám chỗ, người không lún sàn hay xuyên thân quá mức', () => {
		const bad: string[] = [];
		const over = (f: Fault) => (f.k === 'rời tay' ? f.v > 0.15 : f.k === 'trượt chân' ? f.v > 0.1 : f.k === 'lún sàn' ? Math.abs(f.v) > 0.1 : true);
		for (const [id, list] of Object.entries(miss)) {
			const e = BY_ID.get(id)!;
			list.forEach((w, i) => {
				for (const f of audit(wrongPlayed(e, i))) {
					const key = `${id}|${w.vi.toLowerCase()}|${f.k}`;
					if (over(f) && !ALLOW[key]) bad.push(`${id} ${w.vi}: ${f.k} ${f.v} ${f.at}`);
				}
			});
		}
		expect(bad).toEqual([]);
	}, 60_000);
	it('dụng cụ không xuyên sâu vào người', () => {
		const hit: string[] = [];
		for (const [id, list] of Object.entries(miss)) {
			const e = BY_ID.get(id)!;
			list.forEach((w, i) => {
				for (const c of clashes(wrongPlayed(e, i))) if (c.v > 0.06) hit.push(`${id} ${w.vi}: ${c.prop}/${c.part} ${c.v}@${c.at}`);
			});
		}
		expect(hit).toEqual([]);
	}, 90_000);
});
