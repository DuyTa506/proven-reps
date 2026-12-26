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
