/**
 * Danh mục xương và hình học dùng chung của hình Proven Reps. Tự dựng từ mô tả giải phẫu, không lấy từ mô hình khác.
 * Đơn vị mét, người cao 1,72 m, +Y lên, mặt hướng +Z, bên trái cơ thể ở +X.
 */
export type V3 = [number, number, number];
/** [mã, tiếng Việt, tiếng Anh, nằm giữa thân] */
export type BoneName = readonly [id: string, vi: string, en: string, mid?: 1];
const nth = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth'];
export const BONES: BoneName[] = [
	['tran', 'Xương trán', 'Frontal bone', 1], ['dinh', 'Xương đỉnh', 'Parietal bone', 1], ['cham', 'Xương chẩm', 'Occipital bone', 1], ['thai-duong', 'Xương thái dương', 'Temporal bone', 1],
	['go-ma', 'Xương gò má', 'Zygomatic bone', 1], ['ham-tren', 'Xương hàm trên', 'Maxilla', 1], ['mui', 'Xương mũi', 'Nasal bone', 1], ['ham-duoi', 'Xương hàm dưới', 'Mandible', 1], ['rang', 'Răng', 'Teeth', 1],
	...Array.from({ length: 7 }, (_, i): BoneName => [`c${i + 1}`, i === 0 ? 'Đốt đội (C1)' : i === 1 ? 'Đốt trục (C2)' : `Đốt sống cổ C${i + 1}`, i === 0 ? 'Atlas (C1)' : i === 1 ? 'Axis (C2)' : `Cervical vertebra C${i + 1}`, 1]),
	...Array.from({ length: 12 }, (_, i): BoneName => [`t${i + 1}`, `Đốt sống ngực T${i + 1}`, `Thoracic vertebra T${i + 1}`, 1]),
	...Array.from({ length: 5 }, (_, i): BoneName => [`l${i + 1}`, `Đốt sống thắt lưng L${i + 1}`, `Lumbar vertebra L${i + 1}`, 1]),
	['dia-dem', 'Đĩa đệm cột sống', 'Intervertebral disc', 1], ['cung', 'Xương cùng', 'Sacrum', 1], ['cut', 'Xương cụt', 'Coccyx', 1],
	['can-uc', 'Cán xương ức', 'Manubrium', 1], ['than-uc', 'Thân xương ức', 'Body of sternum', 1], ['mui-kiem', 'Mỏm mũi kiếm', 'Xiphoid process', 1], ['khop-mu', 'Khớp mu', 'Pubic symphysis', 1],
	...Array.from({ length: 12 }, (_, i): BoneName => [`s${i + 1}`, `Xương sườn ${i + 1}`, `${nth[i]} rib`]),
	['sun-suon', 'Sụn sườn', 'Costal cartilage'], ['don', 'Xương đòn', 'Clavicle'], ['ba-vai', 'Xương bả vai', 'Scapula'], ['canh-tay', 'Xương cánh tay', 'Humerus'], ['tru', 'Xương trụ', 'Ulna'], ['quay', 'Xương quay', 'Radius'],
	['thuyen', 'Xương thuyền cổ tay', 'Scaphoid'], ['nguyet', 'Xương nguyệt', 'Lunate'], ['thap', 'Xương tháp', 'Triquetrum'], ['dau', 'Xương đậu', 'Pisiform'], ['thang', 'Xương thang', 'Trapezium'], ['the', 'Xương thê', 'Trapezoid'], ['ca', 'Xương cả', 'Capitate'], ['moc', 'Xương móc', 'Hamate'],
	['ban-tay', 'Xương bàn tay', 'Metacarpals'], ['ngon-tay', 'Xương ngón tay', 'Phalanges of the hand'],
	['canh-chau', 'Xương cánh chậu', 'Ilium'], ['ngoi', 'Xương ngồi', 'Ischium'], ['mu', 'Xương mu', 'Pubis'], ['dui', 'Xương đùi', 'Femur'], ['banh-che', 'Xương bánh chè', 'Patella'], ['chay', 'Xương chày', 'Tibia'], ['mac', 'Xương mác', 'Fibula'],
	['sen', 'Xương sên', 'Talus'], ['got', 'Xương gót', 'Calcaneus'], ['ghe', 'Xương ghe', 'Navicular'], ['hop', 'Xương hộp', 'Cuboid'], ['chem', 'Các xương chêm', 'Cuneiform bones'], ['ban-chan', 'Xương bàn chân', 'Metatarsals'], ['ngon-chan', 'Xương ngón chân', 'Phalanges of the foot']
];

/** Độ cao và vị trí trước–sau của thân từng đốt sống: cổ và thắt lưng cong ra trước, ngực cong ra sau */
export const VERT = [
	...Array.from({ length: 7 }, (_, i) => ({ id: `c${i + 1}`, y: 1.546 - i * 0.0165, z: -0.016 - 0.012 * (i / 6) ** 2 + 0.004 * Math.sin((i / 6) * Math.PI) })),
	...Array.from({ length: 12 }, (_, i) => ({ id: `t${i + 1}`, y: 1.429 - i * 0.0241, z: -0.036 - 0.032 * Math.sin(((i + 0.6) / 12.5) * Math.PI) })),
	...Array.from({ length: 5 }, (_, i) => ({ id: `l${i + 1}`, y: 1.138 - i * 0.0292, z: -0.043 + 0.012 * Math.sin(((i + 0.5) / 5) * Math.PI) }))
];
/** Nửa bề ngang và nửa bề sâu của lồng ngực theo độ cao */
const CAGE: V3[] = [[1.44, 0.045, 0.045], [1.415, 0.072, 0.066], [1.38, 0.098, 0.082], [1.33, 0.12, 0.096], [1.26, 0.137, 0.105], [1.18, 0.14, 0.105], [1.1, 0.13, 0.096], [1.04, 0.118, 0.086]];
export const cage = (y: number): [number, number] => {
	let i = 0; while (i < CAGE.length - 2 && y < CAGE[i + 1][0]) i++;
	const [y0, a0, b0] = CAGE[i], [y1, a1, b1] = CAGE[i + 1], t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
	return [a0 + (a1 - a0) * t, b0 + (b1 - b0) * t];
};
const END = [1.0, 0.96, 0.94, 0.92, 0.9, 0.86, 0.8, 0.7, 0.58, 0.44, -0.3, -0.75];
/** Điểm trên xương sườn i (0–11), f từ 0 ở lưng tới 1 ở đầu trước; hơn 0,1 là phần cong quanh lồng ngực */
export function rib(i: number, f: number): V3 {
	const v = VERT[7 + i], drop = i < 10 ? Math.min(0.122, 0.028 + 0.0125 * i) : i === 10 ? 0.055 : 0.032, g = Math.max(0, (f - 0.1) / 0.9), a = -1.2 + (END[i] + 1.2) * g, y = v.y - 0.002 - drop * f, k = i > 8 ? 0.92 : i > 6 ? 0.96 : 1, [w, z] = cage(y).map((q) => q * k);
	const on: V3 = [Math.cos(a) * w, y, -0.016 + Math.sin(a) * z];
	if (f >= 0.1) return on;
	const t = f / 0.1, h: V3 = [0.014, v.y + 0.003, v.z - 0.008];
	return [h[0] + (on[0] - h[0]) * t, h[1] + (on[1] - h[1]) * t, h[2] + (on[2] - h[2]) * t];
}
/** Chỗ sụn sườn nối vào xương ức hoặc vào bờ sụn chung */
export const costal = (i: number): V3 => (i < 7 ? [0.016, 1.384 - i * 0.0265, 0.066 + i * 0.0038] : [0.034 + (i - 7) * 0.024, 1.196 - (i - 7) * 0.03, 0.086 - (i - 7) * 0.006]);
