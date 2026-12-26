import type { FullPose } from './rig.ts';
import type { Motion } from './motions.ts';

/** Một điểm dừng trong động tác; `at` là vị trí 0–1 trên thanh trượt */
export type Step = { vi: string; at: number; pull?: 'up' | 'down' };
const same = (a: FullPose, b: FullPose) => JSON.stringify(a) === JSON.stringify(b);

/** Các mốc để dừng lại xem: bài lặp có bốn mốc, bài nhiều nhịp thì mỗi tư thế một mốc, bài giữ yên thì không có */
export function stepsOf(m: Motion): Step[] {
	const f = m.frames, T = f.reduce((s, x) => s + x.d, 0);
	if (m.hold) return [];
	if (f.length === 4 && same(f[0].p, f[3].p) && same(f[1].p, f[2].p)) {
		if (same(f[0].p, f[1].p)) return [];
		const [a, b, c] = f, end = (a.d + b.d / 2) / T;
		return m.stretch
			? [{ vi: 'Vào tư thế', at: 0 }, { vi: 'Giãn dần', at: a.d / 2 / T }, { vi: 'Giãn hết cỡ', at: end }]
			: [{ vi: 'Bắt đầu', at: 0 }, { vi: 'Phát lực', at: a.d / 2 / T, pull: 'up' }, { vi: 'Hết biên độ', at: end }, { vi: 'Hạ về', at: (a.d + b.d + c.d / 2) / T, pull: 'down' }];
	}
	const out: Step[] = [];
	let t = 0;
	f.forEach((x, i) => { if (!i || !same(x.p, f[i - 1].p)) out.push({ vi: `Nhịp ${out.length + 1}`, at: t / T }); t += x.d; });
	// Khung cuối quay về tư thế đầu thì không phải nhịp mới
	const n = f.length;
	if (n > 2 && same(f[0].p, f[n - 1].p) && !same(f[n - 1].p, f[n - 2].p)) out.pop();
	return out.length > 1 ? out.slice(0, 8) : [];
}
/** Mốc gần vị trí hiện tại nhất, tính cả vòng lặp */
export function stepAt(steps: Step[], progress: number): number {
	let best = -1, d = Infinity;
	steps.forEach((s, i) => { const x = Math.abs(s.at - progress), y = Math.min(x, 1 - x); if (y < d) { d = y; best = i; } });
	return best;
}
/** Tên các góc nhìn. Khi nằm thì "trước" và "sau" không còn nghĩa, nên gọi theo phía đầu và phía chân. */
export function anglesOf(m: Motion): { vi: string; yaw: number; top?: boolean }[] {
	const p = m.frames[0].p.pitch, [front, back] = p < -60 ? ['Phía chân', 'Phía đầu'] : p > 60 ? ['Phía đầu', 'Phía chân'] : ['Trước', 'Sau'];
	return [{ vi: front, yaw: 0 }, { vi: 'Bên', yaw: 90 }, { vi: back, yaw: 180 }, { vi: 'Trên', yaw: 0, top: true }];
}
