import { DISH, type Dish } from './foods.ts';

/** Cùng một nguyên liệu, khác cách nấu thì khác kcal: app nhận nguyên liệu, người dùng chọn cách nấu. */
export type Food = { id: string; vi: string; ways: { vi: string; dish: Dish }[] };
const food = (id: string, vi: string, ways: Record<string, string>): Food => ({ id, vi, ways: Object.entries(ways).map(([w, d]) => ({ vi: w, dish: DISH.get(d)! })) });
export const FOODS: Food[] = [
	food('trung', 'Trứng', { 'Luộc': 'trung_luoc', 'Ốp la': 'trung_op_la', 'Chiên': 'trung_chien' }),
	food('heo', 'Thịt heo', { 'Luộc': 'thit_luoc', 'Kho tiêu': 'thit_kho_tieu', 'Kho trứng': 'thit_kho_trung', 'Xào': 'thit_heo_xao_sa_ot', 'Quay': 'heo_quay', 'Sườn xào chua ngọt': 'suon_xao_chua_ngot' }),
	food('ga', 'Thịt gà', { 'Luộc': 'ga_luoc', 'Ức gà luộc, áp chảo': 'uc_ga_luoc', 'Rán': 'ga_ran', 'Nướng': 'ga_nuong', 'Kho gừng': 'ga_kho_gung', 'Chiên nước mắm': 'ga_chien_nuoc_mam' }),
	food('bo', 'Thịt bò', { 'Xào': 'bo_xao_hanh_tay', 'Bít tết': 'bit_tet', 'Lúc lắc': 'bo_luc_lac', 'Kho': 'bo_kho', 'Cuốn lá lốt': 'bo_la_lot' }),
	food('ca', 'Cá', { 'Chiên': 'ca_chien', 'Hấp': 'ca_hap', 'Kho': 'ca_loc_kho_to', 'Sốt cà chua': 'ca_sot_ca_chua', 'Nướng': 'ca_loc_nuong' }),
	food('tom', 'Tôm', { 'Luộc, hấp': 'tom_luoc', 'Rang, rim': 'tom_rang_me' }),
	food('dau', 'Đậu hũ', { 'Chiên': 'dau_hu_chien', 'Sốt cà chua': 'dau_hu_sot_ca', 'Nhồi thịt': 'dau_hu_nhoi_thit' }),
	food('rau', 'Rau', { 'Luộc': 'rau_luoc', 'Xào': 'rau_cu_xao', 'Rau muống xào tỏi': 'rau_muong_xao_toi', 'Salad': 'salad_rau', 'Nấu canh': 'canh_rau' })
];
const OF = new Map(FOODS.flatMap((f) => f.ways.map((w) => [w.dish.id, f] as const)));
export const foodOf = (d: Dish): Food | undefined => OF.get(d.id);

/** Các món nhìn giống nhau. App vẫn gọi tên món giống nhất, còn họ chỉ dùng để hỏi lại bằng một chạm. */
export type Kin = { id: string; ask: string; dishes: Dish[] };
const kin = (id: string, ask: string, ids: string): Kin => ({ id, ask, dishes: ids.split(' ').map((d) => DISH.get(d)!) });
export const KINS: Kin[] = [
	kin('bun-nuoc', 'Đúng là bún, mì nước gì?', 'pho_bo_tai bun_bo_hue bun_rieu_cua bun_mam bun_cha_ca hu_tieu_nam_vang banh_canh_gio_heo banh_da_cua mi_goi'),
	kin('bun-tron', 'Đúng là bún, mì trộn gì?', 'bun_thit_nuong mi_quang_ga_tom cao_lau banh_hoi'),
	kin('nem-nuong', 'Đúng là món cuốn nướng gì?', 'nem_lui nem_nuong_nha_trang bo_la_lot'),
	kin('canh', 'Đúng là canh gì?', 'canh_chua_ca_loc canh_cua canh_rau canh_bi_do canh_khoai_mo canh_kho_qua_nhoi_thit'),
	kin('com-chien', 'Đúng là cơm chiên gì?', 'com_chien_duong_chau com_rang_dua_bo'),
	kin('banh-nep', 'Đúng là bánh gì?', 'banh_chung banh_tet'),
	kin('xoi', 'Đúng là xôi gì?', 'xoi_gac xoi_nep_than xoi_xeo'),
	kin('thit-xao', 'Đúng là thịt gì xào?', 'thit_heo_xao_sa_ot bo_xao_hanh_tay bo_luc_lac'),
	kin('chao-gang', 'Đúng là món gì?', 'banh_mi_chao bo_ne bit_tet')
];
const KIN = new Map(KINS.flatMap((k) => k.dishes.map((d) => [d.id, k] as const)));
export const kinOf = (d: Dish): Kin | undefined => KIN.get(d.id);
