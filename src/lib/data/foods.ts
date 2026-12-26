import { fold } from './exercises.ts';
import raw from './foods.json';
import { plus, ZERO, type Eaten, type Macro, type MealId, type Prefs } from './nutrition.ts';

export type Dish = { id: string; vi: string; serving: string; kind: string; region: string; n: Macro; g: number; options: { vi: string; n: Macro }[]; veg: boolean; allergens: string[] };
export const DISHES = raw as unknown as Dish[];
export const DISH = new Map(DISHES.map((d) => [d.id, d]));
export const KINDS: Record<string, string> = { nuoc: 'Món nước', com: 'Cơm', banh: 'Bánh', mon_man: 'Món mặn', rau: 'Rau', canh: 'Canh', chay: 'Món chay', an_vat: 'Ăn vặt, chè', do_uong: 'Đồ uống', trai_cay: 'Trái cây, đồ ăn đơn' };
export const ALLERGENS: Record<string, string> = { ca: 'Cá', tom_cua: 'Tôm, cua, mực', dau_phong: 'Đậu phộng', trung: 'Trứng', sua: 'Sữa', gluten: 'Bột mì', dau_nanh: 'Đậu nành', me: 'Mè' };

export const okFor = (d: Dish, p: Prefs) => (!p.veg || d.veg) && !d.allergens.some((a) => p.avoid.includes(a));
const HAY = new Map(DISHES.map((d) => [d.id, fold(d.vi)]));
export function findDishes(q: string, prefs: Prefs, kind = ''): Dish[] {
	const words = fold(q).split(/\s+/).filter(Boolean);
	return DISHES.filter((d) => (!kind || d.kind === kind) && okFor(d, prefs) && words.every((w) => HAY.get(d.id)!.includes(w)));
}
export function eat(d: Dish, meal: MealId, qty = 1, opts: number[] = []): Eaten {
	const one = opts.reduce((s, i) => (d.options[i] ? plus(s, d.options[i].n) : s), d.n);
	return { id: d.id, vi: d.vi, meal, qty, opts: [...opts], n: plus(ZERO, one, qty).map((x) => Math.max(0, Math.round(x * 10) / 10)) as Macro };
}
/** Món bù đạm: nhiều đạm trên mỗi calo, vừa phần calo còn lại, đúng kiểu ăn */
export function proteinIdeas(needP: number, leftKcal: number, prefs: Prefs, count = 3): Dish[] {
	if (needP < 8) return [];
	const room = Math.max(150, leftKcal);
	return DISHES.filter((d) => okFor(d, prefs) && d.n[0] <= room && d.n[1] >= Math.min(10, needP * 0.5))
		.map((d) => [(d.n[1] * 4) / d.n[0] - Math.abs(needP - d.n[1]) / 120, d] as const).sort((a, b) => b[0] - a[0]).slice(0, count).map(([, d]) => d);
}
/** Món hay ăn nhất trong nhật ký, để ghi lại bằng một chạm */
export function favourites(logs: { eaten: Eaten[] }[], count = 6): Dish[] {
	const n = new Map<string, number>();
	for (const l of logs) for (const e of l.eaten) if (DISH.has(e.id)) n.set(e.id, (n.get(e.id) ?? 0) + 1);
	return [...n].sort((a, b) => b[1] - a[1]).slice(0, count).map(([id]) => DISH.get(id)!);
}
