import { describe, expect, it } from 'vitest';
import { kitOf } from '../src/lib/body/kit.ts';
import { EXERCISES } from '../src/lib/data/exercises.ts';
const kit = (en: string) => kitOf(EXERCISES.find((e) => e.en === en)!);
describe('máy và phụ kiện trên hình 3D', () => {
	it('đúng máy cho đúng bài', () => {
		expect(kit('Leg Press')?.sled).toBe(true); expect(kit('Leg Extensions')?.shin).toBe('front'); expect(kit('Lying Leg Curls')?.shin).toBe('back');
		expect(kit('Smith Machine Squat')).toMatchObject({ smith: true, bar: true }); expect(kit('Bench Press with Chains')?.chains).toBe('bar'); expect(kit('Triceps Pushdown')?.line).toBe('hands');
		expect(kit('Rowing, Stationary')).toEqual({ rower: true }); expect(kit('Pushups')).toBeNull();
	});
	it('bài cáp và dây kháng lực nào cũng có dây', () => { for (const e of EXERCISES.filter((e) => e.q === 'cable' || e.q === 'bands')) expect(kitOf(e)?.line, e.en).toBeTruthy(); });
});
