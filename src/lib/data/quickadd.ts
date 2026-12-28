import { fold } from './exercises.ts';
import { DISHES, okFor, type Dish } from './foods.ts';
import type { Prefs } from './nutrition.ts';

const NUM: Record<string, number> = { nua: 0.5, mot: 1, hai: 2, ba: 3, bon: 4, nam: 5, sau: 6, bay: 7, tam: 8 };
const UNIT = 'bat|to|dia|chen|ly|coc|qua|trai|cai|o|phan|suat|mieng|lat|hop|goi|lon|chai|cay|cuon|bich|hu|muong';
const HAY = DISHES.map((d) => ({ d, words: fold(d.vi).split(/[^a-z0-9]+/).filter(Boolean) }));
/** Món mà một phần gồm nhiều cái: số gam của một cái */
const PIECE: Record<string, number> = { 'trung luoc': 50 };
export type Line = { text: string; dish: Dish | null; qty: number };

/** Món khớp nhất: chứa đủ mọi từ, ít từ thừa nhất, bắt đầu giống thì hơn */
function match(q: string, prefs: Prefs): Dish | null {
	const want = q.split(/[^a-z0-9]+/).filter(Boolean);
	if (!want.length) return null;
	let best: Dish | null = null, score = Infinity;
	for (const { d, words } of HAY) {
		if (!okFor(d, prefs) || !want.every((w) => words.includes(w))) continue;
		const s = words.length - want.length + (words[0] === want[0] ? 0 : 0.5);
		if (s < score) { best = d; score = s; }
	}
	return best;
}
/** "2 bát cơm trắng, trứng luộc và 200g ức gà" thành từng món. Chạy trên máy, không cần mạng. */
export function parseMeal(text: string, prefs: Prefs): Line[] {
	const out: Line[] = [];
	for (const raw of text.replace(/^\s*thêm\s+/i, '').split(/(?<!\d),|,(?!\d)|[;+\n]|\s(?:và|với|rồi|thêm)\s/i)) {
		const t = raw.trim(); let s = fold(t), n = 1, unit = '';
		if (!s) continue;
		const g = s.match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|gr|gram|gam)\s+(.+)$/);
		if (g) {
			const dish = match(g[3], prefs), grams = +g[1].replace(',', '.') * (g[2] === 'kg' ? 1000 : 1);
			out.push({ text: t, dish, qty: dish ? Math.max(0.1, Math.min(10, Math.round((grams / dish.g) * 10) / 10)) : 1 });
			continue;
		}
		const whole = match(s, prefs), a = s.match(/^(\d+(?:[.,]\d+)?)\s*(.+)$/), w = s.match(/^([a-z]+)\s+(.+)$/);
		let counted = false;
		if (a) { n = +a[1].replace(',', '.'); s = a[2]; counted = true; }
		// "ba chỉ", "năm" cũng là chữ trong tên món: chỉ coi là số khi cả cụm không phải tên món
		else if (w && NUM[w[1]] && !whole) { n = NUM[w[1]]; s = w[2]; counted = true; }
		const u = s.match(new RegExp(`^(${UNIT})\\s+(.+)$`));
		if (u && (match(u[2], prefs) || !match(s, prefs))) { unit = u[1]; s = u[2]; }
		const dish = match(s, prefs);
		// Khẩu phần ghi "2 quả" thì 2 quả là một phần, không phải hai
		const per = dish && counted && unit ? fold(dish.serving).match(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${unit}\\b`)) : null;
		out.push({ text: t, dish, qty: Math.max(0.1, Math.min(10, Math.round((dish && counted && unit !== 'phan' && unit !== 'suat' && PIECE[fold(dish.vi)] ? (n * PIECE[fold(dish.vi)]) / dish.g : n / (per ? +per[1].replace(',', '.') : 1)) * 10) / 10)) });
	}
	return out;
}
/** "hai bát cơm": chữ số viết bằng chữ chỉ tính khi có đơn vị theo sau, vì "ba chỉ", "hải sản" là tên món */
const WORDS = new RegExp(`^(?:them\\s+)?(?:\\d|(?:${Object.keys(NUM).join('|')})\\s+(?:${UNIT})\\s+[a-z])`);
export const looksLikeMeal = (q: string) => (/^\s*\d|[,;+\n]|\s(và|với|rồi)\s/i.test(q.trim()) || WORDS.test(fold(q.trim()))) && q.trim().length > 4;
