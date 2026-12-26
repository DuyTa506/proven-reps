import raw from './exercises.json';
import type { Group } from './muscles.ts';

export type Exercise = {
	id: string; en: string; vi: string; m: string; p: Group[]; s: Group[]; q: string;
	l: 'beginner' | 'intermediate' | 'expert'; c: string; k: 'compound' | 'isolation';
	g: 'barbell' | 'dumbbell' | 'kettlebell' | 'cable' | 'band' | 'ball' | null;
};
export const EXERCISES = raw as unknown as Exercise[];
export const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));
export const EQUIP: Record<string, string> = {
	'body only': 'Tay không', barbell: 'Tạ đòn', dumbbell: 'Tạ đơn', cable: 'Máy cáp', machine: 'Máy tập', kettlebells: 'Tạ ấm',
	bands: 'Dây kháng lực', 'e-z curl bar': 'Đòn EZ', 'medicine ball': 'Bóng tạ', 'exercise ball': 'Bóng tập', 'foam roll': 'Con lăn', other: 'Dụng cụ khác'
};
export const LEVEL = { beginner: 'Mới tập', intermediate: 'Trung bình', expert: 'Nâng cao' };
export const KIND = { compound: 'Compound, nhiều khớp', isolation: 'Isolation, một khớp' };
/** Nhãn compound/isolation chỉ có nghĩa với bài sức mạnh */
export const lifts = (e: Exercise) => e.c === 'strength' || e.c === 'powerlifting';
export const CATEGORY: Record<string, string> = {
	strength: 'Sức mạnh', stretching: 'Giãn cơ', plyometrics: 'Bật nhảy', cardio: 'Tim mạch', strongman: 'Strongman', powerlifting: 'Powerlifting', 'olympic weightlifting': 'Cử tạ Olympic'
};
/** Bỏ dấu để gõ "nguc" vẫn ra "ngực" */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const HAY = new Map(EXERCISES.map((e) => [e.id, fold(`${e.vi} ${e.en}`)]));

export type Filter = { q?: string; group?: string; equip?: string; level?: string; cat?: string; kind?: string };
export function search(f: Filter): Exercise[] {
	const words = fold(f.q ?? '').split(/\s+/).filter(Boolean);
	return EXERCISES.filter((e) =>
		(!f.group || e.p.includes(f.group as Group)) && (!f.equip || e.q === f.equip) && (!f.level || e.l === f.level) && (!f.cat || e.c === f.cat) && (!f.kind || (e.k === f.kind && lifts(e))) &&
		words.every((w) => HAY.get(e.id)!.includes(w)));
}
