import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clashes } from '#lib/body/clash.ts';
import { audit } from '#lib/body/hold.ts';
import { playMove } from '#lib/body/moves.ts';

const read = (f: string) => JSON.parse(fs.readFileSync(`src/lib/data/${f}.json`, 'utf8'));
const all = read('exercises') as (Parameters<typeof playMove>[0] & { id: string })[], moves = read('moves');

describe('Chuyển động của cả bộ bài, soi suốt đường đi', () => {
	it('tay chân không rời điểm tựa, người không lún sàn', () => {
		const bad = all.flatMap((e) => audit(playMove(e, moves[e.id])).filter((x) => (x.k === 'rời tay' && x.v > 0.15) || (x.k === 'lún sàn' && x.v > 0.1) || (x.k === 'trượt chân' && x.v > 0.1)).map((x) => `${e.id}: ${x.k} ${x.v} ${x.at}`));
		expect(bad).toEqual([]);
	}, 60_000);
	it('dụng cụ không xuyên sâu vào người', () => {
		const hit = all.map((e) => ({ id: e.id, v: Math.max(0, ...clashes(playMove(e, moves[e.id])).map((c) => c.v)) })).filter((x) => x.v > 0);
		expect(hit.filter((x) => x.v > 0.06)).toEqual([]);
		expect(hit.length).toBeLessThanOrEqual(95);
	}, 90_000);
});
