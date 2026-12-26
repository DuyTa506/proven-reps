// Món Việt = nguyên liệu × số gam; dinh dưỡng của nguyên liệu lấy từ USDA SR Legacy (phạm vi công cộng).
// Chạy: npm run build:foods
import fs from 'node:fs';
const { ingredients, dishes } = JSON.parse(fs.readFileSync('data/dishes.json', 'utf8'));
const usda = JSON.parse(fs.readFileSync('data/usda.json', 'utf8'));
/** Mỗi nguyên liệu là tổng của [mã USDA, tỉ lệ khối lượng]; tỉ lệ < 1 vì nấu với nước, hoặc vì là hỗn hợp */
const MIX = JSON.parse(fs.readFileSync('data/ingredient-mix.json', 'utf8'));
const MEAT = new Set('trung_op_la trung_chien ga_luoc ga_ran ga_nuong bit_tet ca_ro hamburger cua muc muc_kho luon thit_vit trung_vit lap_xuong thit_kho_gac_bep gan_heo long_heo trung_muoi thit_bo_nac mo_bo mo_heo mo_ga thit_heo_nac thit_heo_ba_chi suon_heo gio_heo thit_heo_xay thit_xa_xiu thit_heo_nuong heo_quay thit_ga uc_ga cha_lua cha_ca trung_ga trung_cut ca_loc ca_thu tom_tuoi tom_kho gach_cua oc_buou mam_tom nuoc_mam hoanh_thanh sot_mayo mi_trung nuoc_dung_bo nuoc_dung_ga nuoc_dung_heo nuoc_dung_ca nuoc_dung_mam'.split(' '));
const ALLERGEN = {
	ca: 'ca_ro luon nuoc_mam ca_loc ca_thu cha_ca cha_lua nuoc_dung_ca nuoc_dung_mam thit_heo_nuong', tom_cua: 'cua muc muc_kho tom_tuoi tom_kho gach_cua oc_buou mam_tom hoanh_thanh nuoc_dung_mam',
	dau_phong: 'dau_phong', trung: 'trung_op_la trung_chien trung_vit trung_muoi trung_ga trung_cut mi_trung sot_mayo hoanh_thanh', sua: 'pizza sua_dac sua_tuoi sua_chua vo_banh_bao',
	gluten: 'mi_goi_kho pizza hamburger bia ga_ran bot_mi banh_mi mi_trung hoanh_thanh vo_banh_bao nuoc_tuong thit_xa_xiu', dau_nanh: 'dau_hu_chien dau_hu sua_dau_nanh nuoc_tuong thit_xa_xiu', me: 'me_rang'
};
const has = Object.fromEntries(Object.entries(ALLERGEN).map(([k, v]) => [k, new Set(v.split(' '))]));
const per = {};
for (const id of Object.keys(ingredients)) {
	if (!MIX[id]) throw new Error(`Thiếu công thức cho ${id}`);
	per[id] = [0, 0, 0, 0];
	for (const [code, k] of MIX[id]) { const u = usda[code]; if (!u) throw new Error(`Thiếu mã USDA ${code}`); u.n.forEach((x, i) => { per[id][i] += x * k; }); }
}
const sum = (parts) => parts.reduce((s, [id, g]) => { if (!per[id]) throw new Error(`Không có nguyên liệu ${id}`); return s.map((x, i) => x + (per[id][i] * g) / 100); }, [0, 0, 0, 0]).map((x) => Math.round(x * 10) / 10);
const out = dishes.map((d) => {
	const ids = [...d.parts, ...(d.options ?? []).flatMap((o) => o.add)].map((p) => p[0]);
	return { id: d.id, vi: d.vi, serving: d.serving, kind: d.kind, region: d.region, g: d.parts.reduce((s, p) => s + p[1], 0), n: sum(d.parts), options: (d.options ?? []).map((o) => ({ vi: o.vi, n: sum(o.add) })), veg: !ids.some((i) => MEAT.has(i)), allergens: Object.keys(has).filter((k) => ids.some((i) => has[k].has(i))) };
});
fs.writeFileSync('src/lib/data/foods.json', JSON.stringify(out));
console.log(`${out.length} món`);
