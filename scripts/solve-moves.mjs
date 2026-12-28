// Một luồng của build-exercises.mjs: tính động tác cho phần bài được giao
import { parentPort, workerData } from 'node:worker_threads';
import { solveMove } from '../src/lib/body/reach.ts';
import { playMove, resolveMove } from '../src/lib/body/moves.ts';
import { setOf, viaOf } from '../src/lib/body/hold.ts';
import { settle, settleCable } from '../src/lib/body/clash.ts';

/** Giải một Move đã gộp: góc khớp, chỗ bám dọc đường, dụng cụ và hướng cáp. */
export function solvePlayed(e, m) {
	const { move, miss } = m && !m.ok ? solveMove(e, m) : { move: undefined, miss: [] };
	let out = move; const add = (x) => { out = { ...(out ?? { ok: 1 }), ...x }; };
	const set = setOf(playMove(e, out)); if (set) add({ set });
	const via = viaOf(playMove(e, out)); if (via) add({ via });
	const props = out && !out.ok ? settle(playMove(e, out)) : null; if (props) add({ props });
	const cable = out && !out.ok ? settleCable(playMove(e, out)) : null; if (cable) add({ cable });
	return { move: out, miss };
}

/** Động tác của một bài trong bảng nguồn, đã giải xong. */
export function solveExercise(e, raw) {
	return { id: e.id, ...solvePlayed(e, resolveMove(e.id, raw)) };
}

if (parentPort && workerData) {
	const { list, raw } = workerData;
	parentPort.postMessage(list.map((e) => solveExercise(e, raw)));
}
