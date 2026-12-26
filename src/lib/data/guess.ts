import { DISH, type Dish } from './foods.ts';
import { plus, ZERO, type Eaten, type Macro, type MealId } from './nutrition.ts';

/** Nhãn của model → món trong bảng dinh dưỡng */
export const LABELS: Record<string, string> = {
	'Banh beo': 'banh_beo', 'Banh bot loc': 'banh_bot_loc', 'Banh can': 'banh_can', 'Banh canh': 'banh_canh_gio_heo', 'Banh chung': 'banh_chung', 'Banh cuon': 'banh_cuon',
	'Banh duc': 'banh_duc_nong', 'Banh gio': 'banh_gio', 'Banh khot': 'banh_khot', 'Banh mi': 'banh_mi_thit', 'Banh pia': 'banh_pia', 'Banh tet': 'banh_tet',
	'Banh trang nuong': 'banh_trang_nuong_mo_hanh', 'Banh xeo': 'banh_xeo', 'Bun bo Hue': 'bun_bo_hue', 'Bun dau mam tom': 'bun_dau_mam_tom', 'Bun mam': 'bun_mam', 'Bun rieu': 'bun_rieu_cua',
	'Bun thit nuong': 'bun_thit_nuong', 'Ca kho to': 'ca_loc_kho_to', 'Canh chua': 'canh_chua_ca_loc', 'Cao lau': 'cao_lau', 'Chao long': 'chao_long', 'Com tam': 'com_tam_suon_nuong',
	'Goi cuon': 'goi_cuon_tom', 'Hu tieu': 'hu_tieu_nam_vang', 'Mi quang': 'mi_quang_ga_tom', 'Nem chua': 'nem_chua', Pho: 'pho_bo_tai', 'Xoi xeo': 'xoi_xeo'
};
export type Bank = { names: string[]; vec: number[][] };
export type Hit = { dish: Dish; p: number };
export type Guess = { kind: 'none' } | { kind: 'sure' | 'maybe'; hits: Hit[]; n: Macro };

/**
 * Chọn trên tập validation (proven-reps-ml/eval.py): khi p ≥ 0,7 thì 93% ảnh test đúng món.
 * floor chỉ chặn ảnh quá khác; món Việt chưa học vẫn giống ít nhất một món trên 0,8 nên KHÔNG chặn được bằng ngưỡng này.
 */
export const TUNE = { scale: 24, floor: 0.8, sure: 0.7 };

/** So vector ảnh với kho vector rồi tự ước lượng dinh dưỡng một phần. Khi phân vân thì lấy trung bình các món có khả năng. */
export function guess(vec: ArrayLike<number>, bank: Bank, tune = TUNE): Guess {
	const sim = bank.vec.map((v) => v.reduce((s, x, i) => s + x * vec[i], 0)), best = Math.max(...sim);
	if (!(best >= tune.floor)) return { kind: 'none' };
	const e = sim.map((s) => Math.exp((s - best) * tune.scale)), all = e.reduce((a, b) => a + b, 0);
	const hits = bank.names.flatMap((name, i) => { const dish = DISH.get(LABELS[name] ?? ''); return dish ? [{ dish, p: e[i] / all }] : []; }).sort((a, b) => b.p - a.p).slice(0, 5);
	if (!hits.length) return { kind: 'none' };
	if (hits[0].p >= tune.sure) return { kind: 'sure', hits, n: hits[0].dish.n };
	const w = hits.reduce((s, h) => s + h.p, 0);
	return { kind: 'maybe', hits, n: hits.reduce((s, h) => plus(s, h.dish.n, h.p / w), ZERO) };
}
/** Những món model đã học, để người dùng biết giới hạn */
export const KNOWN = [...new Set(Object.values(LABELS))].map((id) => DISH.get(id)!.vi).sort((a, b) => a.localeCompare(b, 'vi'));
/** Dòng nhật ký từ một lần chụp */
export const fromPhoto = (name: Dish, n: Macro, meal: MealId, qty: number): Eaten => ({ id: name.id, vi: name.vi, meal, qty, opts: [], n: plus(ZERO, n, qty).map((x) => Math.round(x * 10) / 10) as Macro });
