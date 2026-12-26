import type { Pose } from '#lib/body/rig.ts';
import type { Anchor } from '#lib/body/motions.ts';

/** Một cử động đơn của khớp: kéo thanh trượt từ `from` tới `to`, cơ nào làm việc. */
export type Action = {
	id: string; vi: string; en: string; from: Pose; to: Pose; deg: [number, number]; cam: number;
	prime: string[]; assist: string[]; anchor?: Anchor; y?: number;
};
export type Joint = { id: string; vi: string; en: string; kind: string; actions: Action[] };

const rest: Pose = { elev: 6, plane: 60, elbow: 4, pron: 60 };
const a = (id: string, vi: string, en: string, deg: [number, number], cam: number, from: Pose, to: Pose, prime: string[], assist: string[], o: Partial<Action> = {}): Action => ({ id, vi, en, deg, cam, from: { ...rest, ...from }, to: { ...rest, ...to }, prime, assist, ...o });

export const JOINT_LIST: Joint[] = [
	{ id: 'vai', vi: 'Vai', en: 'Shoulder', kind: 'Khớp chỏm cầu, linh hoạt nhất cơ thể', actions: [
		a('vai-gap', 'Đưa tay ra trước', 'Shoulder flexion', [0, 170], 48, { elev: 4, plane: 0 }, { elev: 170, plane: 5 }, ['delta-truoc'], ['nguc-lon', 'qua-canh-tay', 'nhi-dau', 'rang-truoc']),
		a('vai-duoi', 'Đưa tay ra sau', 'Shoulder extension', [0, 50], 125, { elev: 0, plane: 0 }, { elev: -50, plane: 0 }, ['lung-rong', 'delta-sau'], ['tron-lon', 'tam-dau']),
		a('vai-dang', 'Dang tay sang ngang', 'Shoulder abduction', [0, 170], 20, { elev: 6, plane: 82 }, { elev: 170, plane: 82 }, ['delta-giua', 'tren-gai'], ['delta-truoc', 'delta-sau', 'rang-truoc', 'thang-tren', 'thang-giua']),
		a('vai-khep', 'Hạ tay về thân', 'Shoulder adduction', [0, 90], 155, { elev: 96, plane: 86 }, { elev: 6, plane: 86 }, ['lung-rong', 'nguc-lon'], ['tron-lon', 'qua-canh-tay', 'tam-dau']),
		a('vai-ngang', 'Khép ngang trước ngực', 'Horizontal adduction', [0, 130], 35, { elev: 88, plane: 110, arot: -20, elbow: 15 }, { elev: 88, plane: -20, arot: 90, elbow: 15 }, ['nguc-lon', 'delta-truoc'], ['qua-canh-tay', 'rang-truoc']),
		a('vai-xoay-ngoai', 'Xoay ngoài', 'External rotation', [0, 110], 25, { elev: 6, plane: 80, arot: 60, elbow: 90, pron: 90 }, { elev: 6, plane: 80, arot: -50, elbow: 90, pron: 90 }, ['duoi-gai', 'tron-be'], ['delta-sau']),
		a('vai-xoay-trong', 'Xoay trong', 'Internal rotation', [0, 110], 25, { elev: 6, plane: 80, arot: -50, elbow: 90, pron: 90 }, { elev: 6, plane: 80, arot: 60, elbow: 90, pron: 90 }, ['duoi-vai'], ['nguc-lon', 'lung-rong', 'tron-lon', 'delta-truoc'])
	] },
	{ id: 'ba-vai', vi: 'Bả vai', en: 'Shoulder blade', kind: 'Xương bả trượt trên lồng ngực', actions: [
		a('ba-nang', 'Nhún vai lên', 'Scapular elevation', [0, 25], 158, {}, { shrug: 25 }, ['thang-tren', 'nang-vai'], ['tram']),
		a('ba-khep', 'Khép bả vai', 'Scapular retraction', [0, 25], 165, { elev: 60, plane: 20, prot: 14, elbow: 70 }, { elev: 60, plane: 60, prot: -24, elbow: 90 }, ['tram', 'thang-giua'], ['delta-sau']),
		a('ba-dang', 'Đẩy bả vai ra trước', 'Scapular protraction', [0, 25], 60, { elev: 86, plane: 5, prot: -14 }, { elev: 88, plane: 2, prot: 22 }, ['rang-truoc'], ['nguc-be', 'nguc-lon'])
	] },
	{ id: 'khuyu', vi: 'Khuỷu và cẳng tay', en: 'Elbow and forearm', kind: 'Khớp bản lề, kèm khớp xoay quay–trụ', actions: [
		a('khuyu-gap', 'Gập khuỷu', 'Elbow flexion', [0, 145], 42, { elev: 4, plane: 0, elbow: 2, pron: 0 }, { elev: 8, plane: 0, elbow: 145, pron: 0 }, ['nhi-dau', 'canh-tay'], ['canh-tay-quay', 'sap-ngua']),
		a('khuyu-duoi', 'Duỗi khuỷu', 'Elbow extension', [0, 145], 130, { elev: 8, plane: 0, elbow: 140, pron: 90 }, { elev: 4, plane: 0, elbow: 0, pron: 90 }, ['tam-dau'], []),
		a('sap', 'Sấp và ngửa bàn tay', 'Pronation and supination', [0, 165], 35, { elev: 8, plane: 0, elbow: 90, pron: 0 }, { elev: 8, plane: 0, elbow: 90, pron: 165 }, ['sap-ngua'], ['nhi-dau', 'canh-tay-quay'])
	] },
	{ id: 'co-tay', vi: 'Cổ tay', en: 'Wrist', kind: 'Khớp elip, gập duỗi và nghiêng', actions: [
		a('co-tay-gap', 'Gập cổ tay', 'Wrist flexion', [0, 75], 40, { elev: 8, plane: 0, elbow: 90, pron: 5 }, { elev: 8, plane: 0, elbow: 90, pron: 5, wrist: 75 }, ['gap-co-tay'], ['gap-ngon-tay']),
		a('co-tay-duoi', 'Duỗi cổ tay', 'Wrist extension', [0, 70], 40, { elev: 8, plane: 0, elbow: 90, pron: 160 }, { elev: 8, plane: 0, elbow: 90, pron: 160, wrist: -70 }, ['duoi-co-tay'], []),
		a('nam-tay', 'Nắm tay', 'Grip', [0, 90], 40, { elev: 8, plane: 0, elbow: 90, pron: 40, grip: 0 }, { elev: 8, plane: 0, elbow: 90, pron: 40, grip: 1.05, wrist: -12 }, ['gap-ngon-tay'], ['ban-tay', 'duoi-co-tay'])
	] },
	{ id: 'cot-song', vi: 'Cột sống', en: 'Spine', kind: 'Chuỗi khớp đốt sống, mỗi đốt góp vài độ', actions: [
		a('song-gap', 'Cúi gập thân', 'Spinal flexion', [0, 70], 70, {}, { flex: 62, nflex: 20, elev: 40, plane: 5 }, ['thang-bung'], ['cheo-ngoai', 'cheo-trong']),
		a('song-duoi', 'Ưỡn thân', 'Spinal extension', [0, 30], 120, { flex: 30 }, { flex: -26, nflex: -14 }, ['dung-song'], ['nhieu-chan', 'vuong-that-lung']),
		a('song-nghieng', 'Nghiêng thân', 'Lateral flexion', [0, 35], 15, {}, { side: 34, nside: 8 }, ['cheo-ngoai', 'vuong-that-lung'], ['cheo-trong', 'dung-song']),
		a('song-xoay', 'Xoay thân', 'Trunk rotation', [0, 45], 20, { elev: 50, plane: 0, elbow: 80 }, { elev: 50, plane: 0, elbow: 80, twist: 40, ntwist: 10 }, ['cheo-ngoai', 'cheo-trong'], ['nhieu-chan', 'ngang-bung'])
	] },
	{ id: 'co', vi: 'Cổ', en: 'Neck', kind: 'Bảy đốt sống cổ', actions: [
		a('co-gap', 'Cúi đầu', 'Neck flexion', [0, 50], 60, {}, { nflex: 48 }, ['uc-don-chum'], ['gap-co-sau', 'bac-thang']),
		a('co-ngua', 'Ngửa đầu', 'Neck extension', [0, 50], 140, {}, { nflex: -46 }, ['goi', 'thang-tren'], ['dung-song', 'nang-vai', 'duoi-cham']),
		a('co-xoay', 'Quay đầu', 'Neck rotation', [0, 70], 25, {}, { ntwist: 66 }, ['uc-don-chum', 'goi'], ['duoi-cham', 'bac-thang'])
	] },
	{ id: 'hong', vi: 'Hông', en: 'Hip', kind: 'Khớp chỏm cầu, chịu lực lớn nhất', actions: [
		a('hong-gap', 'Nâng đùi', 'Hip flexion', [0, 120], 58, {}, { l: { hip: 116, knee: 100, flat: 0 } }, ['that-lung-chau'], ['thang-dui', 'may', 'cang-mac-dui', 'khep']),
		a('hong-duoi', 'Đưa đùi ra sau', 'Hip extension', [0, 25], 118, { l: { hip: 15, flat: 0 } }, { pitch: 6, l: { hip: -20, knee: 6, flat: 0 } }, ['mong-lon'], ['nhi-dau-dui', 'ban-gan', 'khep']),
		a('hong-dang', 'Dạng đùi sang bên', 'Hip abduction', [0, 45], 30, {}, { l: { habd: 42, flat: 0 } }, ['mong-nho'], ['cang-mac-dui', 'mong-lon']),
		a('hong-khep', 'Khép đùi vào trong', 'Hip adduction', [0, 60], 10, { l: { habd: 40, flat: 0 } }, { l: { habd: -14, hip: 12, flat: 0 } }, ['khep'], []),
		a('hong-xoay', 'Xoay đùi ra ngoài', 'Hip external rotation', [0, 45], 20, { l: { hip: 60, knee: 80, flat: 0 } }, { l: { hip: 60, knee: 80, hrot: 45, flat: 0 } }, ['xoay-hong'], ['mong-lon', 'may'])
	] },
	{ id: 'goi-chan', vi: 'Gối', en: 'Knee', kind: 'Khớp bản lề lớn nhất cơ thể', actions: [
		a('goi-duoi', 'Duỗi gối', 'Knee extension', [0, 95], 55, { pitch: -8, hip: 80, knee: 95, flat: 0 }, { pitch: -8, hip: 80, knee: 0, flat: 0 }, ['thang-dui', 'rong-ngoai', 'rong-trong', 'rong-giua'], [], { anchor: 'pelvis', y: 0.6 }),
		a('goi-gap', 'Gập gối', 'Knee flexion', [0, 130], 118, {}, { l: { knee: 125, flat: 0, ankle: -10 } }, ['nhi-dau-dui', 'ban-gan'], ['bung-chan', 'khoeo', 'may'])
	] },
	{ id: 'co-chan', vi: 'Cổ chân', en: 'Ankle', kind: 'Khớp bản lề, kèm khớp dưới sên', actions: [
		a('chan-nhon', 'Nhón gót', 'Plantar flexion', [0, 45], 130, {}, { ankle: -42, toe: 42 }, ['bung-chan', 'dep'], ['chay-sau', 'mac', 'duoi-ngon-chan'], { anchor: 'feet' }),
		a('chan-gap', 'Kéo mũi chân lên', 'Dorsiflexion', [0, 25], 50, { l: { hip: 35, knee: 5, flat: 0, ankle: -20 } }, { l: { hip: 35, knee: 5, flat: 0, ankle: 24 } }, ['chay-truoc'], ['duoi-ngon-chan'])
	] }
];
export const ACTIONS = new Map(JOINT_LIST.flatMap((j) => j.actions.map((x) => [x.id, x] as const)));
export const actionsOf = (muscle: string) => [...ACTIONS.values()].filter((x) => x.prime.includes(muscle) || x.assist.includes(muscle));
