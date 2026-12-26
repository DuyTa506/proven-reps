// free-exercise-db + bản dịch tiếng Việt -> chỉ mục gọn cho trình duyệt và chi tiết cho từng trang.
// Chạy: npm run build:exercises
import fs from 'node:fs';
import os from 'node:os';
import { Worker } from 'node:worker_threads';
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
// Ảnh thay cho bài không có ảnh: của bài gần giống, hoặc ảnh giấy phép mở kèm ghi công
const alike = JSON.parse(fs.readFileSync('data/similar-photos.json', 'utf8')), open = JSON.parse(fs.readFileSync('data/open-photos.json', 'utf8'));
const byId = new Map(src.map((e) => [e.id, e]));
const index = [], detail = {};
for (const e of src) {
	const t = vi[e.id], motion = fix[e.id] ?? t?.motion;
	if (!MOTIONS[motion]) throw new Error(`${e.id}: thiếu mẫu chuyển động (${motion})`);
	const steps = t?.steps?.length === e.instructions.length ? t.steps : null;
	index.push({ id: e.id, en: e.name, vi: t?.vi ?? e.name, m: motion, p: e.primaryMuscles, s: e.secondaryMuscles, q: e.equipment ?? 'other', l: e.level, c: e.category, k: ['strength', 'powerlifting'].includes(e.category) ? kindOf(e, motion) : e.mechanic, g: gearOf(e, motion) });
	detail[e.id] = { steps, en: e.instructions, images: e.images, ...(open[e.id] ? { images: [], open: open[e.id] } : alike[e.id] ? { images: byId.get(alike[e.id]).images, like: alike[e.id] } : {}), ...(e.emphasis ? { emphasis: e.emphasis } : {}) };
}
fs.writeFileSync('src/lib/data/exercises.json', JSON.stringify(index));
// Động tác riêng: gộp data/moves/*.json, giải sẵn chỗ tay chân phải chạm
const raw = {}, moves = {}, far = [];
for (const f of fs.readdirSync('data/moves').filter((f) => f.endsWith('.json')).sort()) for (const [id, m] of Object.entries(JSON.parse(fs.readFileSync(`data/moves/${f}`, 'utf8')))) {
	if (raw[id]) throw new Error(`${f}: ${id} đã khai ở tệp khác`);
	if (!byId.has(id)) throw new Error(`${f}: không có bài ${id}`);
	raw[id] = m;
}
// Giải góc khớp, giữ tay chân bám chỗ, gỡ dụng cụ khỏi người: nặng nên chia cho nhiều luồng
const N = Math.max(1, Math.min(6, os.cpus().length - 2));
const done = (await Promise.all(Array.from({ length: N }, (_, k) => new Promise((ok, no) => { const w = new Worker(new URL('./solve-moves.mjs', import.meta.url), { workerData: { list: index.filter((_, i) => i % N === k), raw } }); w.once('message', ok); w.once('error', no); })))).flat();
const got = new Map(done.map((d) => [d.id, d]));
for (const e of index) { const { move, miss } = got.get(e.id); if (move) moves[e.id] = move; if (miss.length) far.push(`${e.id}: ${miss.join(', ')}`); }
fs.writeFileSync('src/lib/data/moves.json', JSON.stringify(moves));
console.log(`${Object.values(moves).filter((m) => !m.ok).length} động tác riêng, ${Object.values(moves).filter((m) => m.via).length} bài phải giữ tay chân dọc đường, ${Object.values(raw).filter((m) => m.ok).length} dùng mẫu chung, ${index.length - Object.keys(raw).length} chưa soát`);
if (far.length) console.log('Tay chân chưa chạm:\n' + far.join('\n'));
fs.writeFileSync('src/lib/server/details.json', JSON.stringify(detail));
console.log(`${index.length} bài, ${index.filter((x) => detail[x.id].steps).length} có hướng dẫn tiếng Việt`);
