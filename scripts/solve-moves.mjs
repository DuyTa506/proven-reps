// Một luồng của build-exercises.mjs: tính động tác cho phần bài được giao
import { parentPort, workerData } from 'node:worker_threads';
import { solveMove } from '../src/lib/body/reach.ts';
import { playMove, resolveMove } from '../src/lib/body/moves.ts';
import { setOf, viaOf } from '../src/lib/body/hold.ts';
import { settle, settleCable } from '../src/lib/body/clash.ts';
const { list, raw } = workerData;
parentPort.postMessage(list.map((e) => {
	const m = resolveMove(e.id, raw), { move, miss } = m && !m.ok ? solveMove(e, m) : { move: undefined, miss: [] };
	let out = move; const add = (x) => { out = { ...(out ?? { ok: 1 }), ...x }; };
	const set = setOf(playMove(e, out)); if (set) add({ set });
	const via = viaOf(playMove(e, out)); if (via) add({ via });
	const props = out && !out.ok ? settle(playMove(e, out)) : null; if (props) add({ props });
	const cable = out && !out.ok ? settleCable(playMove(e, out)) : null; if (cable) add({ cable });
	return { id: e.id, move: out, miss };
}));
