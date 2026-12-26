// free-exercise-db + bản dịch tiếng Việt -> chỉ mục gọn cho trình duyệt và chi tiết cho từng trang.
// Chạy: npm run build:exercises
import fs from 'node:fs';
import { MOTIONS } from '../src/lib/body/motions.ts';
const src = JSON.parse(fs.readFileSync('data/exercises.json', 'utf8'));
const extra = JSON.parse(fs.readFileSync('data/extra-exercises.json', 'utf8'));
const vi = JSON.parse(fs.readFileSync('data/exercises.vi.json', 'utf8'));
const fix = JSON.parse(fs.readFileSync('data/motion-fixes.json', 'utf8'));
const gearOf = (e, m) => {
	const q = e.equipment;
	if (q === 'barbell' || q === 'e-z curl bar') return 'barbell';
	if (q === 'dumbbell') return 'dumbbell';
	if (q === 'kettlebells') return 'kettlebell';
	if (q === 'cable') return 'cable';
	if (q === 'bands') return 'band';
	if (q === 'medicine ball') return 'ball';
	if (q === 'machine' && ['pulldown', 'seated_row', 'triceps_pushdown', 'row_machine'].includes(m)) return 'cable';
	return null;
};
// Isolation là chỉ một khớp chuyển động. Nhãn gốc không nhất quán nên xếp lại theo mẫu chuyển động.
const ISO = new Set('leg_extension leg_curl calf_raise calf_raise_seated hip_abduction hip_adduction glute_kickback chest_fly pullover lateral_raise front_raise rear_fly shrug external_rotation curl triceps_pushdown triceps_overhead skull_crusher wrist_curl crunch side_bend neck'.split(' '));
const MULTI = new Set('squat lunge step_up deadlift rdl hip_thrust leg_press bench_press incline_press push_up dip overhead_press upright_row bent_row seated_row pulldown pull_up clean snatch'.split(' '));
const ONE = /Straight-Arm_Pulldown|Calf_Press|Triceps?_Press$|Tate_Press|Scapular/i, MANY = /Press|Clean|Row|Squat|Face_Pull|Lunge|Burpee|Windmill|Bench_To/i;
const kindOf = (e, m) => ONE.test(e.id) ? 'isolation' : (MANY.test(e.id) && !/Pressdown|Pushdown/i.test(e.id)) || MULTI.has(m) ? 'compound' : ISO.has(m) ? 'isolation' : e.mechanic;
for (const e of extra) {
	if (src.some((x) => x.id === e.id)) throw new Error(`Trùng mã ${e.id}`);
	src.push(e); vi[e.id] = { vi: e.vi, motion: e.motion, steps: e.instructions_vi };
}
const index = [], detail = {};
for (const e of src) {
	const t = vi[e.id], motion = fix[e.id] ?? t?.motion;
	if (!MOTIONS[motion]) throw new Error(`${e.id}: thiếu mẫu chuyển động (${motion})`);
	const steps = t?.steps?.length === e.instructions.length ? t.steps : null;
	index.push({ id: e.id, en: e.name, vi: t?.vi ?? e.name, m: motion, p: e.primaryMuscles, s: e.secondaryMuscles, q: e.equipment ?? 'other', l: e.level, c: e.category, k: ['strength', 'powerlifting'].includes(e.category) ? kindOf(e, motion) : e.mechanic, g: gearOf(e, motion) });
	detail[e.id] = { steps, en: e.instructions, images: e.images, ...(e.emphasis ? { emphasis: e.emphasis } : {}) };
}
fs.writeFileSync('src/lib/data/exercises.json', JSON.stringify(index));
fs.writeFileSync('src/lib/server/details.json', JSON.stringify(detail));
console.log(`${index.length} bài, ${index.filter((x) => detail[x.id].steps).length} có hướng dẫn tiếng Việt`);
