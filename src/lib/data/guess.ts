import { DISH, type Dish } from './foods.ts';
import { plus, ZERO, type Eaten, type Macro, type MealId } from './nutrition.ts';

/** Nhãn của model → món trong bảng dinh dưỡng */
export const LABELS: Record<string, string> = {
	'baba-nau-chuoi-dau': 'ba_ba_nau_chuoi_dau', 'banh-bao': 'banh_bao', 'banh-beo': 'banh_beo', 'banh-bo': 'banh_bo', 'banh-bot-loc': 'banh_bot_loc',
	'banh-can': 'banh_can', 'banh-canh': 'banh_canh_gio_heo', 'banh-chung': 'banh_chung', 'banh-cong': 'banh_cong', 'banh-cuon': 'banh_cuon',
	'banh-da-cua': 'banh_da_cua', 'banh-da-lon': 'banh_da_lon', 'banh-duc': 'banh_duc_nong', 'banh-gai': 'banh_gai', 'banh-giay': 'banh_giay',
	'banh-gio': 'banh_gio', 'banh-hoi': 'banh_hoi', 'banh-khot': 'banh_khot', 'banh-la': 'banh_la', 'banh-mi': 'banh_mi_thit',
	'banh-mi-chao': 'banh_mi_chao', 'banh-pia': 'banh_pia', 'banh-tai-heo': 'banh_tai_heo', 'banh-tet': 'banh_tet', 'banh-tieu': 'banh_tieu',
	'banh-tom-ho-tay': 'banh_tom_ho_tay', 'banh-trang-nuong': 'banh_trang_nuong_mo_hanh', 'banh-troi-nuoc': 'banh_troi_nuoc', 'banh-trung-thu': 'banh_trung_thu', 'banh-u': 'banh_u',
	'banh-xeo': 'banh_xeo', 'bo-kho': 'bo_kho', 'bo-la-lot': 'bo_la_lot', 'bo-luc-lac': 'bo_luc_lac', 'bo-ne': 'bo_ne',
	'bun-bo-hue': 'bun_bo_hue', 'bun-cha': 'bun_cha', 'bun-cha-ca': 'bun_cha_ca', 'bun-dau-mam-tom': 'bun_dau_mam_tom', 'bun-mam': 'bun_mam',
	'bun-rieu': 'bun_rieu_cua', 'bun-thit-nuong': 'bun_thit_nuong', 'ca-kho-to': 'ca_loc_kho_to', 'ca-loc-nuong': 'ca_loc_nuong', 'ca-muoi-xoi': 'ca_muoi_xoi',
	'ca-ri-ga': 'ca_ri_ga', 'ca-sot-ca-chua': 'ca_sot_ca_chua', 'canh-bi-do': 'canh_bi_do', 'canh-chua': 'canh_chua_ca_loc', 'canh-cua': 'canh_cua',
	'canh-kho-hoa': 'canh_kho_qua_nhoi_thit', 'canh-khoai-tim': 'canh_khoai_mo', 'cao-lau': 'cao_lau', 'cha-ca-la-vong': 'cha_ca_la_vong', 'cha-com': 'cha_com',
	'cha-lui': 'nem_lui', 'chao-long': 'chao_long', 'chao-vit': 'vit_nau_chao', 'com-chay-cha-bong': 'com_chay_cha_bong', 'com-chien': 'com_chien_duong_chau',
	'com-ga-xoi-mo': 'com_ga_xoi_mo', 'com-lam': 'com_lam', 'com-rang-dua-bo': 'com_rang_dua_bo', 'com-tam': 'com_tam_suon_nuong', 'cua-hap-bia': 'cua_hap_bia',
	'cut-lon-xao-me': 'cut_lon_xao_me', 'ga-chien-nuoc-mam': 'ga_chien_nuoc_mam', 'ga-hap-la-chanh': 'ga_hap_la_chanh', 'goi-ca-chich': 'goi_ca_trich', 'goi-cuon': 'goi_cuon_tom',
	'hu-tieu': 'hu_tieu_nam_vang', 'khau-nhuc': 'khau_nhuc', 'kho-muc-nuong': 'kho_muc_nuong', 'kho-quet': 'kho_quet', 'lap-xuong': 'lap_xuong',
	'luon-om-chuoi-dau': 'luon_om_chuoi_dau', 'luon-xao-xa-ot': 'luon_xao_sa_ot', 'mam-chung': 'mam_chung', 'mam-tep-chung-thit': 'mam_tep_chung_thit', 'mi-quang': 'mi_quang_ga_tom',
	'mi-xao-gion': 'mi_xao_gion', 'muc-nhoi-thit': 'muc_nhoi_thit', 'nam-pia': 'nam_pia', 'nem-chua': 'nem_chua', 'nem-nuong-nha-trang': 'nem_nuong_nha_trang',
	'nui-xao': 'nui_xao_bo', 'oc-buou-hap': 'oc_buou_hap', 'oc-huong-xao': 'oc_huong_xao', 'oc-len-xao-dua': 'oc_len_xao_dua', pho: 'pho_bo_tai',
	'rau-muong-xao': 'rau_muong_xao_toi', 'sup-cua': 'sup_cua', 'tau-hu-nhoi-thit': 'dau_hu_nhoi_thit', 'tau-hu-non': 'tau_hu_nuoc_duong', 'thit-dong': 'thit_dong',
	'thit-kho-tau': 'thit_kho_trung', 'thit-trau-gac-bep': 'thit_trau_gac_bep', 'tiet-canh': 'tiet_canh', 'trung-vit-lon': 'trung_vit_lon', 'xoi-gac': 'xoi_gac',
	'xoi-nep-than': 'xoi_nep_than', 'xoi-xeo': 'xoi_xeo'
};
export type Bank = { names: string[]; vec: number[][] };
export type Hit = { dish: Dish; p: number };
export type Guess = { kind: 'none' } | { kind: 'sure' | 'maybe'; hits: Hit[]; n: Macro };

/**
 * Chọn trên tập validation (proven-reps-ml/eval.py): khi p ≥ 0,7 thì 94% ảnh test đúng món.
 * floor chỉ chặn ảnh quá khác; món Việt chưa học vẫn giống ít nhất một món trên ngưỡng nên KHÔNG chặn được bằng ngưỡng này.
 */
export const TUNE = { scale: 14, floor: 0.72, sure: 0.7 };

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
