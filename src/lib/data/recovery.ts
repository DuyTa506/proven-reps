import { dayKey, type Days } from './nutrition.ts';
import type { Item } from './plan.ts';
import { ageOf, type Profile } from './profile.ts';

export const SORE = ['Không mỏi', 'Hơi mỏi', 'Mỏi', 'Rất mỏi'] as const;
export const ENERGY = ['Kiệt sức', 'Uể oải', 'Bình thường', 'Sung sức'] as const;
export const SLEEP_REF = { vi: 'Đồng thuận AASM 2015', url: 'https://doi.org/10.5664/jcsm.4758' };

/** Số giờ ngủ nên đạt: dưới 18 tuổi cần nhiều hơn */
export const sleepGoal = (p: Profile | null) => (p && (ageOf(p) ?? 30) < 18 ? 8 : 7);
/** Giờ lên giường để kịp ngủ đủ: thêm 30 phút cho dư và 15 phút dỗ giấc */
export function bedtime(wake: string, hours: number): string {
	const [h, m] = wake.split(':').map(Number), t = (((h * 60 + m - hours * 60 - 45) % 1440) + 1440) % 1440;
	return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

export type State = { level: 'ok' | 'light' | 'rest' | 'unknown'; text: string; reasons: string[] };
/** Đọc 3 ngày gần nhất. Một đêm ngủ kém không đáng lo; nhiều dấu hiệu cùng lúc thì nên giảm. */
export function readiness(days: Days, now: number, goal = 7): State {
	const last = [0, 1, 2].map((i) => days[dayKey(now, i)]), today = last[0], reasons: string[] = [];
	const slept = last.flatMap((d) => (d?.sleep === undefined ? [] : [d.sleep]));
	if (!slept.length && today?.sore === undefined && today?.energy === undefined) return { level: 'unknown', text: 'Ghi giấc ngủ và độ mỏi hôm nay để biết nên tập nặng hay nhẹ.', reasons };
	let bad = 0;
	const short = slept.filter((h) => h < goal - 1).length;
	if (short >= 2) { bad += 2; reasons.push(`Ngủ thiếu ${short} trong 3 đêm gần nhất`); }
	else if (last[0]?.sleep !== undefined && last[0].sleep < 5) { bad += 1; reasons.push('Đêm qua ngủ dưới 5 giờ'); }
	if (today?.sore === 3) { bad += 2; reasons.push('Cơ rất mỏi'); } else if (today?.sore === 2) { bad += 1; reasons.push('Cơ còn mỏi'); }
	if (today?.energy === 0) { bad += 2; reasons.push('Kiệt sức'); } else if (today?.energy === 1) { bad += 1; reasons.push('Uể oải'); }
	if (bad >= 5) return { level: 'rest', text: 'Hôm nay nên nghỉ hoặc chỉ đi bộ nhẹ. Bỏ một buổi không làm mất cơ.', reasons };
	if (bad >= 2) return { level: 'light', text: 'Hôm nay nên tập nhẹ: bớt một hiệp mỗi bài và dừng sớm hơn.', reasons };
	return { level: 'ok', text: 'Bạn hồi phục ổn, tập như kế hoạch.', reasons };
}
/** Bản nhẹ của buổi tập: bớt một hiệp mỗi bài, giữ ít nhất một */
export const lighten = (items: Item[]): Item[] => items.map((i) => ({ ...i, sets: Math.max(1, i.sets - 1) }));
/** Trung bình giờ ngủ 7 đêm gần nhất */
export function sleepWeek(days: Days, now: number): { avg: number | null; nights: { key: string; h: number | null }[] } {
	const nights = [6, 5, 4, 3, 2, 1, 0].map((i) => { const key = dayKey(now, i); return { key, h: days[key]?.sleep ?? null }; }), have = nights.flatMap((n) => (n.h === null ? [] : [n.h]));
	return { avg: have.length ? have.reduce((a, b) => a + b, 0) / have.length : null, nights };
}
