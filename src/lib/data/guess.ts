import { foodOf, kinOf, type Food, type Kin } from './cook.ts';
import { DISH, type Dish } from './foods.ts';
import { plus, ZERO, type Eaten, type Macro, type MealId } from './nutrition.ts';

/** Nhãn của model → món trong bảng dinh dưỡng */
export const LABELS: Record<string, string> = {
	'banh-bao': 'banh_bao', 'banh-beo': 'banh_beo', 'banh-bo': 'banh_bo', 'banh-bot-loc': 'banh_bot_loc',
	'banh-canh': 'banh_canh_gio_heo', 'banh-chung': 'banh_chung', 'banh-cuon': 'banh_cuon',
	'banh-da-cua': 'banh_da_cua', 'banh-duc': 'banh_duc_nong',
	'banh-gio': 'banh_gio', 'banh-hoi': 'banh_hoi', 'banh-khot': 'banh_khot', 'banh-mi': 'banh_mi_thit',
	'banh-mi-chao': 'banh_mi_chao', 'banh-pia': 'banh_pia', 'banh-tet': 'banh_tet', 'banh-tieu': 'banh_tieu',
	'banh-trang-nuong': 'banh_trang_nuong_mo_hanh', 'banh-troi-nuoc': 'banh_troi_nuoc', 'banh-trung-thu': 'banh_trung_thu',
	'banh-xeo': 'banh_xeo', 'bo-kho': 'bo_kho', 'bo-la-lot': 'bo_la_lot', 'bo-luc-lac': 'bo_luc_lac', 'bo-ne': 'bo_ne',
	'bun-bo-hue': 'bun_bo_hue', 'bun-cha': 'bun_cha', 'bun-cha-ca': 'bun_cha_ca', 'bun-dau-mam-tom': 'bun_dau_mam_tom', 'bun-mam': 'bun_mam',
	'bun-rieu': 'bun_rieu_cua', 'bun-thit-nuong': 'bun_thit_nuong', 'ca-kho-to': 'ca_loc_kho_to', 'ca-loc-nuong': 'ca_loc_nuong', 'ca-muoi-xoi': 'ca_muoi_xoi',
	'ca-ri-ga': 'ca_ri_ga', 'ca-sot-ca-chua': 'ca_sot_ca_chua', 'canh-bi-do': 'canh_bi_do', 'canh-chua': 'canh_chua_ca_loc', 'canh-cua': 'canh_cua',
	'canh-kho-hoa': 'canh_kho_qua_nhoi_thit', 'canh-khoai-tim': 'canh_khoai_mo', 'cao-lau': 'cao_lau', 'cha-ca-la-vong': 'cha_ca_la_vong',
	'cha-lui': 'nem_lui', 'chao-long': 'chao_long', 'chao-vit': 'vit_nau_chao', 'com-chay-cha-bong': 'com_chay_cha_bong', 'com-chien': 'com_chien_duong_chau',
	'com-ga-xoi-mo': 'com_ga_xoi_mo', 'com-rang-dua-bo': 'com_rang_dua_bo', 'com-tam': 'com_tam_suon_nuong',
	'ga-chien-nuoc-mam': 'ga_chien_nuoc_mam', 'goi-cuon': 'goi_cuon_tom',
	'hu-tieu': 'hu_tieu_nam_vang', 'lap-xuong': 'lap_xuong',
	'mi-quang': 'mi_quang_ga_tom',
	'mi-xao-gion': 'mi_xao_gion', 'nem-chua': 'nem_chua', 'nem-nuong-nha-trang': 'nem_nuong_nha_trang',
	'nui-xao': 'nui_xao_bo', pho: 'pho_bo_tai',
	'rau-muong-xao': 'rau_muong_xao_toi', 'sup-cua': 'sup_cua', 'tau-hu-nhoi-thit': 'dau_hu_nhoi_thit', 'tau-hu-non': 'tau_hu_nuoc_duong', 'thit-dong': 'thit_dong',
	'thit-kho-tau': 'thit_kho_trung', 'trung-vit-lon': 'trung_vit_lon', 'xoi-gac': 'xoi_gac',
	'xoi-nep-than': 'xoi_nep_than', 'xoi-xeo': 'xoi_xeo',
	// Món đơn và nguyên liệu theo từng cách nấu
	trung_luoc: 'trung_luoc', trung_op_la: 'trung_op_la', trung_chien: 'trung_chien', thit_luoc: 'thit_luoc', heo_quay: 'heo_quay', thit_kho: 'thit_kho_tieu', suon_xao: 'suon_xao_chua_ngot', thit_xao: 'thit_heo_xao_sa_ot',
	ga_luoc: 'ga_luoc', ga_ran: 'ga_ran', uc_ga: 'uc_ga_luoc', ga_kho: 'ga_kho_gung', ga_nuong: 'ga_nuong', bo_xao: 'bo_xao_hanh_tay', bit_tet: 'bit_tet', ca_chien: 'ca_chien', ca_hap: 'ca_hap', tom_luoc: 'tom_luoc', tom_rang: 'tom_rang_me',
	dau_chien: 'dau_hu_chien', dau_hu_sot_ca: 'dau_hu_sot_ca', rau_luoc: 'rau_luoc', rau_xao: 'rau_cu_xao', salad: 'salad_rau', canh_rau: 'canh_rau', com_trang: 'com_trang', khoai_lang: 'khoai_lang_luoc', bap: 'bap_luoc', banh_mi_khong: 'banh_mi_khong', mi_goi: 'mi_goi',
	chuoi: 'chuoi_tuoi', dua_hau: 'dua_hau', xoai: 'xoai', thanh_long: 'thanh_long', du_du: 'du_du', cam: 'cam', tao: 'tao', oi: 'oi', ca_phe_sua: 'ca_phe_sua_da', tra_sua: 'tra_sua_tran_chau', sinh_to_bo: 'sinh_to_bo', nuoc_cam: 'nuoc_cam', sua_chua: 'sua_chua_hop', bia: 'bia',
	pizza: 'pizza', hamburger: 'hamburger', khoai_chien: 'khoai_tay_chien'
};
/** Nhãn cho ảnh không phải món đã học: đồ vật, món lạ */
export const UNKNOWN = 'khong_biet';
export type Bank = { names: string[]; vec: number[][] };
export type Hit = { dish: Dish; p: number };
/** food: nguyên liệu nhận ra khi các cách nấu của nó cộng lại đủ chắc; hits[0] là cách nấu giống nhất. kin: chắc là một trong các món nhìn giống nhau, `kinHits` xếp món giống nhất lên đầu */
export type Guess = { kind: 'none' } | { kind: 'sure' | 'maybe'; hits: Hit[]; n: Macro; food?: Food; kin?: Kin; kinHits?: Dish[] };

/**
 * Chọn trên tập validation (proven-reps-ml/nhin.py): khi p ≥ 0,8 thì khoảng 96% ảnh test đúng món.
 * clear: lần nhìn đầu chưa chắc tới mức này thì nhìn thêm góc khác, gặp ở khoảng nửa số ảnh.
 * floor chặn ảnh quá khác; đồ lạ chủ yếu do nhãn khong_biet chặn, và vẫn lọt khoảng ba trên mười ảnh.
 */
export const TUNE = { scale: 20, floor: 0.7, sure: 0.8, clear: 0.97 };

/** So vector ảnh với kho vector rồi tự ước lượng dinh dưỡng một phần. Khi phân vân thì lấy trung bình các món có khả năng. */
export function guess(vec: ArrayLike<number>, bank: Bank, tune: Omit<typeof TUNE, 'clear'> = TUNE): Guess {
	const sim = bank.vec.map((v) => v.reduce((s, x, i) => s + x * vec[i], 0)), best = Math.max(...sim);
	if (!(best >= tune.floor)) return { kind: 'none' };
	// Một nhãn có thể có nhiều vector mẫu: lấy mẫu giống nhất
	const top = new Map<string, number>(); bank.names.forEach((name, i) => top.set(name, Math.max(top.get(name) ?? -1, sim[i])));
	const e = [...top].map(([name, s]) => [name, Math.exp((s - best) * tune.scale)] as const), all = e.reduce((a, [, x]) => a + x, 0);
	const known = e.flatMap(([name, x]) => { const dish = DISH.get(LABELS[name] ?? ''); return dish ? [{ dish, p: x / all }] : []; }).sort((a, b) => b.p - a.p);
	if (!known.length || (e.find(([name]) => name === UNKNOWN)?.[1] ?? 0) / all > known[0].p) return { kind: 'none' };
	const sum = new Map<Food, number>(); for (const h of known) { const f = foodOf(h.dish); if (f) sum.set(f, (sum.get(f) ?? 0) + h.p); }
	const [food, p] = [...sum].sort((a, b) => b[1] - a[1])[0] ?? [undefined, 0];
	if (food && p >= tune.sure) { const way = known.find((h) => foodOf(h.dish) === food)!; return { kind: 'sure', hits: [way, ...known.filter((h) => h !== way).slice(0, 4)], n: way.dish.n, food }; }
	const hits = known.slice(0, 5);
	if (hits[0].p >= tune.sure) return { kind: 'sure', hits, n: hits[0].dish.n };
	const fam = new Map<Kin, number>(); for (const h of known) { const k = kinOf(h.dish); if (k) fam.set(k, (fam.get(k) ?? 0) + h.p); }
	const [kin, kp] = [...fam].sort((a, b) => b[1] - a[1])[0] ?? [undefined, 0];
	if (kin && kp >= tune.sure) {
		const mine = known.filter((h) => kin.dishes.includes(h.dish)), rest = known.filter((h) => !mine.includes(h));
		return { kind: 'maybe', hits: [...mine, ...rest].slice(0, 5), n: mine[0].dish.n, kin, kinHits: mine.map((h) => h.dish) };
	}
	const w = hits.reduce((s, h) => s + h.p, 0);
	return { kind: 'maybe', hits, n: hits.reduce((s, h) => plus(s, h.dish.n, h.p / w), ZERO) };
}
/** Đã đủ chắc ngay từ lần nhìn đầu, khỏi nhìn thêm góc khác */
export const clear = (vec: ArrayLike<number>, bank: Bank): boolean => { const g = guess(vec, bank, { ...TUNE, sure: TUNE.clear }); return g.kind === 'sure' && !g.food; };
/** Những món model đã học, để người dùng biết giới hạn */
export const KNOWN = [...new Set(Object.values(LABELS))].map((id) => DISH.get(id)!.vi).sort((a, b) => a.localeCompare(b, 'vi'));
/** Dòng nhật ký từ một lần chụp */
export const fromPhoto = (name: Dish, n: Macro, meal: MealId, qty: number): Eaten => ({ id: name.id, vi: name.vi, meal, qty, opts: [], n: plus(ZERO, n, qty).map((x) => Math.round(x * 10) / 10) as Macro });
