// Lỗi hay gặp trong data/mistakes.json: gộp đè lên động tác gốc rồi giải giống build-exercises.
// Chạy: npm run build:mistakes
import fs from 'node:fs';
import { join, resolveMove } from '../src/lib/body/moves.ts';
import { solvePlayed } from './solve-moves.mjs';

const exercises = JSON.parse(fs.readFileSync('src/lib/data/exercises.json', 'utf8'));
const byId = new Map(exercises.map((e) => [e.id, e]));
const raw = {};
for (const f of fs.readdirSync('data/moves').filter((f) => f.endsWith('.json')).sort()) for (const [id, m] of Object.entries(JSON.parse(fs.readFileSync(`data/moves/${f}`, 'utf8')))) {
	if (raw[id]) throw new Error(`${f}: ${id} đã khai ở tệp khác`);
	raw[id] = m;
}
const src = JSON.parse(fs.readFileSync('data/mistakes.json', 'utf8'));
const out = {};
for (const [id, list] of Object.entries(src)) {
	const e = byId.get(id);
	if (!e) throw new Error(`không có bài ${id}`);
	const base = resolveMove(id, raw);
	if (!base) throw new Error(`${id}: thiếu động tác riêng`);
	// Bài dùng mẫu chung thì lỗi đè lên mẫu chung; còn lại đè lên chính nguồn của bài
	const own = base.ok ? { base: e.m } : { ...base };
	out[id] = list.map((w) => {
		const merged = { ...own };
		for (const k of ['all', 'a', 'b']) if (w[k]) merged[k] = join(own[k], w[k]);
		if (w.frames) merged.frames = own.frames ? w.frames.map((f, i) => [join(own.frames[i]?.[0], f[0]), f[1], f[2]]) : w.frames;
		for (const k of ['up', 'down', 'cam']) if (w[k] !== undefined) merged[k] = w[k];
		const { move, miss } = solvePlayed(e, merged);
		if (miss.length) throw new Error(`${id} (${w.vi}): ${miss.join(', ')}`);
		return { vi: w.vi, why: w.why, fix: w.fix, ...(w.cam !== undefined ? { cam: w.cam } : {}), move };
	});
}
fs.writeFileSync('src/lib/data/mistakes.json', JSON.stringify(out));
console.log(`${Object.keys(out).length} bài, ${Object.values(out).reduce((n, x) => n + x.length, 0)} lỗi`);
