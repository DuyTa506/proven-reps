import type { FullPose } from '#lib/body/rig.ts';
import type { Motion } from '#lib/body/motions.ts';
import { ACTIONS, type Action } from './joints.ts';
import { BY_ID } from './exercises.ts';
import type { Group } from './muscles.ts';
import type { Session } from './plan.ts';

export type JointMove = { action: Action; from: number; to: number };
const MIN = 15;

/** Khớp nào đi bao nhiêu độ trong pha gắng sức (khung đầu → khung kế), đọc từ góc khớp của mẫu. */
export function jointMoves(m: Motion): JointMove[] {
	const A = m.frames[0].p, B = m.frames[1].p, out = new Map<string, JointMove>();
	const put = (from: number, to: number, up: string, down: string) => {
		if (Math.abs(to - from) < MIN) return;
		const id = to > from ? up : down, old = out.get(id);
		if (!old || Math.abs(old.to - old.from) < Math.abs(to - from)) out.set(id, { action: ACTIONS.get(id)!, from: Math.round(from), to: Math.round(to) });
	};
	const ankle = (p: FullPose, s: 'L' | 'R') => p[s].ankle + p[s].flat * (p.pitch - p[s].hip + p[s].knee);
	put(A.flex, B.flex, 'song-gap', 'song-duoi');
	put(A.side, B.side, 'song-nghieng', 'song-nghieng');
	put(A.twist, B.twist, 'song-xoay', 'song-xoay');
	put(A.nflex, B.nflex, 'co-gap', 'co-ngua');
	for (const s of ['L', 'R'] as const) {
		const a = A[s], b = B[s];
		put(a.hip, b.hip, 'hong-gap', 'hong-duoi');
		put(a.habd, b.habd, 'hong-dang', 'hong-khep');
		put(a.knee, b.knee, 'goi-gap', 'goi-duoi');
		put(ankle(A, s), ankle(B, s), 'chan-gap', 'chan-nhon');
		put(a.elbow, b.elbow, 'khuyu-gap', 'khuyu-duoi');
		put(a.wrist, b.wrist, 'co-tay-gap', 'co-tay-duoi');
		put(a.shrug, b.shrug, 'ba-nang', 'ba-nang');
		put(a.prot, b.prot, 'ba-dang', 'ba-khep');
		const raised = Math.min(a.elev, b.elev) > 45, sweep = b.plane - a.plane;
		if (raised && Math.abs(sweep) > 40) put(a.plane, b.plane, 'ba-khep', 'vai-ngang');
		else if ((a.plane + b.plane) / 2 > 45) put(a.elev, b.elev, 'vai-dang', 'vai-khep');
		else put(a.elev, b.elev, 'vai-gap', 'vai-duoi');
		if (a.elev < 30 && b.elev < 30) put(a.arot, b.arot, 'vai-xoay-trong', 'vai-xoay-ngoai');
	}
	return [...out.values()].sort((x, y) => Math.abs(y.to - y.from) - Math.abs(x.to - x.from)).slice(0, 6);
}

/** Số hiệp mỗi nhóm cơ trong 7 ngày: cơ chính tính 1, cơ phụ tính nửa hiệp. */
export function weeklySets(history: Session[], now: number): [Group, number][] {
	const n = new Map<Group, number>();
	for (const s of history) if (now - s.at < 7 * 864e5) for (const it of s.items) {
		const e = BY_ID.get(it.id);
		e?.p.forEach((g) => n.set(g, (n.get(g) ?? 0) + it.sets.length));
		e?.s.forEach((g) => n.set(g, (n.get(g) ?? 0) + it.sets.length / 2));
	}
	return [...n].sort((a, b) => b[1] - a[1]);
}
