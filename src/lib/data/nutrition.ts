import { ageOf, GOALS, type Profile } from './profile.ts';

/** kcal, đạm, tinh bột, béo (gam) */
export type Macro = [number, number, number, number];
export const ZERO: Macro = [0, 0, 0, 0];
export const plus = (a: Macro, b: Macro, k = 1): Macro => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k, a[3] + b[3] * k];

export const MEALS = { sang: 'Sáng', trua: 'Trưa', toi: 'Tối', phu: 'Bữa phụ' } as const;
export type MealId = keyof typeof MEALS;
/** "bữa sáng", "bữa phụ" */
export const mealName = (m: MealId) => (m === 'phu' ? 'bữa phụ' : `bữa ${MEALS[m].toLowerCase()}`);
/** Một món đã ăn. Số dinh dưỡng chụp lại lúc ghi, để sửa dữ liệu món sau này không làm đổi nhật ký. `id` rỗng là món tự nhập. */
export type Eaten = { id: string; vi: string; meal: MealId; qty: number; opts: number[]; n: Macro };
/** Nhật ký một ngày. sleep: số giờ ngủ đêm trước; sore: độ mỏi 0–3; energy: sức 0 (kiệt) – 3 (sung) */
export type DayLog = { eaten: Eaten[]; kg?: number; sleep?: number; sore?: number; energy?: number };
export type Prefs = { veg: boolean; avoid: string[]; hideKcal: boolean; wake: string; adjust: number; adjustedAt: number };
export const PREFS: Prefs = { veg: false, avoid: [], hideKcal: false, wake: '06:30', adjust: 0, adjustedAt: 0 };
export type Days = Record<string, DayLog>;

const pad = (n: number) => String(n).padStart(2, '0');
/** Khoá ngày theo giờ máy, dạng 2026-12-26 */
export const dayKey = (t: number, back = 0) => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - back); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const eatenSum = (d?: DayLog): Macro => (d?.eaten ?? []).reduce((s, e) => plus(s, e.n), ZERO);

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const kgs = (days: Days, now: number, from: number, to: number) => { const out: number[] = []; for (let i = from; i < to; i++) { const k = days[dayKey(now, i)]?.kg; if (k) out.push(k); } return out; };
/** Cân nặng đang dùng để tính: trung bình 7 ngày gần nhất, rồi lần cân gần nhất, rồi hồ sơ */
export function weightNow(p: Profile, days: Days, now: number): number | null {
	const week = kgs(days, now, 0, 7);
	if (week.length) return mean(week);
	const last = Object.keys(days).filter((k) => days[k].kg && k <= dayKey(now)).sort().at(-1);
	return last ? days[last].kg! : p.kg;
}

/** Mục tiêu dùng cho ăn uống: mục tiêu chính không đụng tới cân nặng thì theo mục tiêu phụ */
export const eatGoal = (p: Profile) => (SHIFT[p.goal] === 0 && p.goal2 ? p.goal2 : p.goal);
export type Targets = { kcal: number; p: number; f: [number, number]; c: number; bmr: number; /** Không đặt mức ăn thấp hơn số này */ floor: number; tdee: number; notes: string[]; plain: boolean };
export type NoTarget = { missing: 'body' } | { missing: 'minor' } | { missing: 'doctor'; text: string };
const JOB = { sit: 1.4, stand: 1.5, walk: 1.6, heavy: 1.75, shift: 1.45 };
const SHIFT = { fat: -0.15, muscle: 0.07, strong: 0.05, health: 0, move: 0 };
const r = (n: number, to: number) => Math.round(n / to) * to;

/**
 * Mục tiêu mỗi ngày: Mifflin–St Jeor × mức vận động ± mục tiêu. Không bao giờ thấp hơn mức chuyển hoá lúc nghỉ,
 * và không cắt calo khi có thai, vừa sinh, đang bệnh, thiếu cân hoặc dưới 18 tuổi.
 */
export function targets(p: Profile, days: Days, prefs: Prefs, now: number): Targets | NoTarget {
	const kg = weightNow(p, days, now), age = ageOf(p, new Date(now).getFullYear());
	if (!kg || !p.cm || !p.sex || age === null) return { missing: 'body' };
	if (age < 18) return { missing: 'minor' };
	if (p.health.includes('pregnant') || p.health.includes('postpartum')) return { missing: 'doctor', text: 'Mang thai và cho con bú cần nhiều năng lượng và vi chất hơn. App không đặt mức calo, hãy theo lời dặn của bác sĩ hoặc chuyên viên dinh dưỡng.' };
	const notes: string[] = [], bmi = kg / (p.cm / 100) ** 2, ill = p.health.includes('chronic') || p.health.includes('heart');
	const bmr = 10 * kg + 6.25 * p.cm - 5 * age + (p.sex === 'm' ? 5 : -161);
	const tdee = bmr * Math.min(2, JOB[p.job] + p.days.length * p.minutes * 0.0006);
	const aim = eatGoal(p);
	let change = SHIFT[aim] * tdee;
	if (aim !== p.goal && change) notes.push(`Tính theo mục tiêu phụ của bạn: ${GOALS[aim].vi.toLowerCase()}.`);
	if (change < 0 && bmi < 18.5) { change = 0; notes.push('Bạn đang thiếu cân nên app không cắt calo.'); }
	if (change < 0 && ill) { change = 0; notes.push('Bạn đang điều trị bệnh nên app giữ mức đủ dùng, không cắt calo. Muốn giảm cân hãy hỏi bác sĩ.'); }
	change = Math.max(-500, change);
	const extra = change < 0 || !ill ? prefs.adjust : Math.max(0, prefs.adjust), floor = Math.max(bmr, p.sex === 'm' ? 1500 : 1200);
	let kcal = tdee + change + (bmi < 18.5 ? Math.max(0, extra) : extra);
	if (kcal < floor) { kcal = floor; notes.push('Đã chạm mức sàn an toàn. Muốn giảm nhanh hơn thì vận động thêm, đừng ăn ít hơn nữa.'); }
	// Người thừa cân: tính đạm theo cân nặng đã hiệu chỉnh, không theo toàn bộ mỡ
	const lean = 23 * (p.cm / 100) ** 2, ref = bmi > 27.5 ? lean + (kg - lean) * 0.4 : kg;
	const rate = ill ? 1 : aim === 'fat' ? 1.8 : aim === 'muscle' || aim === 'strong' ? 1.6 : 1.2;
	if (ill) notes.push('Mức đạm để vừa phải. Người có bệnh thận cần mức riêng do bác sĩ đặt.');
	const protein = r(ref * rate, 5), k = r(kcal, 50), fat: [number, number] = [r((k * 0.2) / 9, 5), r((k * 0.3) / 9, 5)];
	return { kcal: k, p: protein, f: fat, c: r((k - protein * 4 - ((fat[0] + fat[1]) / 2) * 9) / 4, 5), bmr: Math.round(bmr), floor: Math.round(floor), tdee: r(tdee, 50), notes, plain: SHIFT[aim] === 0 };
}

export type Trend = { perWeek: number; pct: number; from: number; to: number } | null;
/** So trung bình tuần này với tuần trước; mỗi tuần cần ít nhất 2 lần cân thì mới đáng tin */
export function trend(days: Days, now: number): Trend {
	const a = kgs(days, now, 0, 7), b = kgs(days, now, 7, 14);
	if (a.length < 2 || b.length < 2) return null;
	const to = mean(a), from = mean(b);
	return { perWeek: to - from, pct: ((to - from) / from) * 100, from, to };
}
export type Advice = { text: string; change: number };
/** Chỉnh calo theo cân nặng thật, vì công thức có thể lệch hơn 10%. Mỗi lần chỉ đổi 100–150 kcal và cách nhau 2 tuần. */
export function advice(p: Profile, days: Days, prefs: Prefs, now: number): Advice | null {
	const t = trend(days, now), g = targets(p, days, prefs, now);
	if (!t || 'missing' in g || now - prefs.adjustedAt < 13 * 864e5) return null;
	const pc = `${t.pct > 0 ? '+' : ''}${t.pct.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}% trong một tuần`;
	if (t.pct < -1) return { text: `Cân nặng đang xuống khá nhanh (${pc}). Ăn thêm khoảng 150 kcal để giữ cơ.`, change: 150 };
	const aim = eatGoal(p);
	if (aim === 'fat' && t.pct > -0.2) {
		const how = t.pct > 0.1 ? `Cân nặng đang tăng (${pc}).` : `Cân nặng gần như đứng yên (${pc}).`;
		return g.kcal - 100 >= g.floor ? { text: `${how} Bớt khoảng 100 kcal mỗi ngày.`, change: -100 } : { text: `${how} Mức ăn đã chạm sàn an toàn nên đừng bớt nữa. Đi bộ thêm mỗi ngày và ghi bữa ăn kỹ hơn, vì dễ sót đồ uống và đồ ăn vặt.`, change: 0 };
	}
	if (aim === 'fat') return { text: `Tốc độ giảm hợp lý (${pc}). Giữ nguyên.`, change: 0 };
	if (aim === 'muscle') return t.pct < 0.05 ? { text: `Cân nặng chưa tăng (${pc}). Ăn thêm khoảng 100 kcal mỗi ngày.`, change: 100 } : t.pct > 0.5 ? { text: `Cân nặng tăng hơi nhanh (${pc}), dễ thêm mỡ. Bớt khoảng 100 kcal.`, change: -100 } : { text: `Tốc độ tăng hợp lý (${pc}). Giữ nguyên.`, change: 0 };
	return { text: `Cân nặng thay đổi ${pc}.`, change: 0 };
}
