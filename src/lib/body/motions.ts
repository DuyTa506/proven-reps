import { fullPose, lerpPose, type FullPose, type Pose } from './rig.ts';

/** Điểm tựa giữ cố định trong lúc chuyển động. */
export type Anchor = 'feet' | 'ground' | 'pelvis' | 'hands' | 'handsfeet' | 'footL' | 'body' | 'stand';
export type Support = 'bench' | 'incline' | 'seat' | 'floor' | 'bar' | 'dipbars' | 'box' | 'pad' | 'roller' | 'none';
/** Khung hình: tư thế, thời gian (giây) đi tới khung kế, mức gắng sức 0–1 trong đoạn đó. */
export type Frame = {
	p: FullPose; d: number; e: number;
	/** Tư thế cách đều nhau giữa khung này và khung kế, để tay chân không rời chỗ bám dọc đường */
	via?: FullPose[];
};
/** Chỗ gắn dụng cụ trên người: tay, chân, gối, hông, ngực… */
export type Spot = 'handL' | 'handR' | 'hands' | 'footL' | 'footR' | 'feet' | 'ankleL' | 'ankleR' | 'ankles' | 'kneeL' | 'kneeR' | 'knees' | 'hipL' | 'hipR' | 'pelvis' | 'elbowL' | 'elbowR' | 'elbows' | 'shoulderL' | 'shoulderR' | 'chest' | 'back' | 'neck' | 'head';
export type V3 = [number, number, number];
/** Điểm cố định trong phòng (mét), chỗ gắn trên người, hoặc chỗ gắn cộng độ lệch */
export type At = V3 | Spot | [Spot, number, number, number];
/** Dụng cụ khai báo riêng cho một bài. `still`: lấy vị trí ở khung đầu rồi đứng yên. `turn`: xoay theo xương tại chỗ gắn. */
export type Prop = { fill?: string; still?: boolean; turn?: boolean; rot?: V3 } & (
	| { t: 'box'; size: V3; at: At }
	| { t: 'cyl'; r: number; len: number; axis?: 'x' | 'y' | 'z'; at: At }
	| { t: 'ball'; r: number; at: At }
	| { t: 'line'; from: At; to: At; w?: number;
		/** Kéo dài quá điểm `to` (mét), đầu mút gắn khối trụ [bán kính, dài]: cán búa, gậy */
		past?: number; cap?: V3 }
	| { t: 'stack'; at: [number, number]; h?: number });
export type Bar = 'hands' | 'back' | 'front' | 'hips' | 'knees' | 'elbows' | 'handL' | 'handR';
export type Motion = {
	id: string;
	vi: string;
	frames: Frame[];
	anchor: Anchor;
	y: number;
	support: Support;
	/** Góc máy quay quanh trục đứng: 0 = chính diện, 90 = bên trái cơ thể, 180 = sau lưng */
	cam: number;
	/** Hướng kéo cáp so với tay, nếu bài dùng cáp */
	cable?: [number, number, number];
	stretch?: boolean;
	delts?: 'ant' | 'mid' | 'post';
	/** Thanh đòn nằm trên lưng thay vì trong tay */
	backbar?: boolean;
	/** Thanh đòn đặt ở đâu, mặc định trong hai tay */
	bar?: Bar;
	/** Tạ đơn, tạ ấm: chỉ một tay cầm, hoặc hai tay cầm chung một quả */
	hold1?: 'L' | 'R' | 'both';
	props?: Prop[];
	/** Riêng bài này khác mẫu chung */
	own?: boolean;
	/** Chỉ vai/đùi một bên hoạt động */
	hold?: boolean;
};
type Opt = Partial<Omit<Motion, 'id' | 'vi' | 'frames'>> & { up?: number; down?: number; ecc?: number };

const M: Record<string, Motion> = {};
const add = (id: string, vi: string, frames: Frame[], o: Opt = {}) => {
	const { up: _u, down: _d, ecc: _e, ...rest } = o;
	M[id] = { id, vi, frames, anchor: 'feet', y: 0, support: 'none', cam: 40, ...rest };
};
/** Một nhịp lặp: a → b (pha co cơ) → a (pha hạ có kiểm soát). */
const rep = (id: string, vi: string, a: Pose, b: Pose, o: Opt = {}) => {
	const A = fullPose(a), B = fullPose(b), ecc = o.ecc ?? 0.55;
	add(id, vi, [
		{ p: A, d: o.up ?? 1.1, e: 1 },
		{ p: B, d: 0.35, e: 0.9 },
		{ p: B, d: o.down ?? 1.6, e: ecc },
		{ p: A, d: 0.2, e: 0.35 }
	], o);
};
const stretch = (id: string, vi: string, a: Pose, b: Pose, o: Opt = {}) => {
	const A = fullPose(a), B = fullPose(b);
	add(id, vi, [
		{ p: A, d: 2, e: 0.7 },
		{ p: B, d: 2.6, e: 1 },
		{ p: B, d: 1.6, e: 0.5 },
		{ p: A, d: 0.4, e: 0.15 }
	], { stretch: true, ...o });
};
const flow = (id: string, vi: string, ks: [Pose, number, number][], o: Opt = {}) =>
	add(id, vi, ks.map(([p, d, e]) => ({ p: fullPose(p), d, e })), o);

const down: Pose = { elev: 4, plane: 0, elbow: 5, pron: 90 };
const rack: Pose = { elev: 42, plane: 105, arot: -75, elbow: 138, pron: 100, grip: 0.9 };
const crossed: Pose = { elev: 42, plane: 12, arot: 60, elbow: 125, pron: 90 };
const behindHead: Pose = { elev: 125, plane: 68, arot: -35, elbow: 142, pron: 60 };
const G = { grip: 0.95 };

// ── Chân, mông ──
rep('squat', 'Ngồi xổm', { ...rack, pitch: 38, hip: 108, knee: 108, habd: 14, hrot: 14, nflex: -18 }, { ...rack, hip: 0, knee: 2, habd: 6, hrot: 12 }, { cam: 50, backbar: true });
rep('lunge', 'Chùng chân', { ...down, ...G, pitch: 6, l: { hip: 92, knee: 88 }, r: { hip: -8, knee: 88, ankle: -52, toe: 45 } }, { ...down, ...G, pitch: 3, l: { hip: 28, knee: 12 }, r: { hip: -24, knee: 12, ankle: -22, toe: 25 } }, { cam: 62 });
rep('step_up', 'Bước lên bục', { ...down, ...G, pitch: 14, l: { hip: 88, knee: 80 }, r: { hip: 14, knee: 6, ankle: -12, toe: 12 } }, { ...down, ...G, l: { hip: 0, knee: 2 }, r: { hip: 12, knee: 34, flat: 0, ankle: -20 } }, { cam: 60, anchor: 'footL', y: 0.36, support: 'box' });
rep('deadlift', 'Kéo từ sàn', { pitch: 66, hip: 120, knee: 76, habd: 5, elev: 67, plane: 2, elbow: 2, pron: 160, nflex: -28, ...G }, { ...down, ...G, pron: 160, prot: -6 }, { cam: 62 });
rep('rdl', 'Gập hông', { pitch: 78, hip: 90, knee: 18, elev: 79, plane: 2, elbow: 3, pron: 160, nflex: -22, ...G }, { ...down, ...G, pron: 160 }, { cam: 68 });
rep('hip_thrust', 'Nâng hông', { pitch: -90, hip: 45, knee: 105, elev: 2, plane: 0, pron: 165 }, { pitch: -115, hip: -3, knee: 105, elev: -24, plane: 0, pron: 165, nflex: 22 }, { cam: 78, support: 'floor' });
rep('leg_press', 'Đạp chân', { pitch: -48, hip: 112, knee: 104, habd: 8, flat: 0, ankle: 12, elev: 18, plane: 60 }, { pitch: -48, hip: 68, knee: 8, habd: 8, flat: 0, ankle: 2, elev: 18, plane: 60 }, { cam: 66, anchor: 'pelvis', y: 0.46, support: 'seat' });
rep('leg_extension', 'Duỗi gối', { pitch: -10, hip: 80, knee: 92, flat: 0, elev: 12, plane: -30, ...G }, { pitch: -10, hip: 80, knee: 4, flat: 0, elev: 12, plane: -30, ...G }, { cam: 55, anchor: 'pelvis', y: 0.62, support: 'seat' });
rep('leg_curl', 'Cuốn chân', { pitch: 90, hip: 2, knee: 6, flat: 0, ankle: -10, elev: 150, plane: 40, elbow: 80 }, { pitch: 90, hip: 4, knee: 118, flat: 0, elev: 150, plane: 40, elbow: 80 }, { cam: 105, anchor: 'pelvis', y: 0.58, support: 'bench' });
rep('calf_raise', 'Nhón gót', { ...down, ...G, ankle: 6 }, { ...down, ...G, ankle: -38, toe: 38 }, { cam: 128 });
rep('calf_raise_seated', 'Ngồi nhón gót', { hip: 88, knee: 88, ankle: 6, elev: 28, plane: 5, elbow: 60 }, { hip: 92, knee: 90, ankle: -32, toe: 32, elev: 28, plane: 5, elbow: 60 }, { cam: 70, support: 'seat' });
rep('hip_abduction', 'Dạng hông', { ...down, l: { habd: 0 } }, { ...down, roll: 4, l: { habd: 42, flat: 0 }, r: { habd: -4 } }, { cam: 20, anchor: 'ground', cable: [-1, -0.9, 0] });
rep('hip_adduction', 'Khép hông', { ...down, l: { habd: 36, flat: 0 } }, { ...down, l: { habd: -12, hip: 12, flat: 0 } }, { cam: 15, anchor: 'ground' });
rep('glute_kickback', 'Đá chân sau', { pitch: 80, hip: 82, knee: 88, flat: 0, ankle: -50, elev: 82, plane: 5, pron: 160, wrist: -75, grip: 0, nflex: -15 }, { pitch: 80, hip: 82, knee: 88, flat: 0, ankle: -50, elev: 82, plane: 5, pron: 160, wrist: -75, grip: 0, nflex: -15, l: { hip: -8, knee: 60 } }, { cam: 105, anchor: 'pelvis', y: 0.5, support: 'floor' });

// ── Đẩy ──
const pressA: Pose = { elev: 68, plane: 98, arot: -8, elbow: 96, pron: 90, prot: -14, ...G };
const pressB: Pose = { elev: 88, plane: 14, arot: 76, elbow: 5, pron: 90, prot: 4, ...G };
const onBench: Pose = { pitch: -90, hip: 4, knee: 88, habd: 16 };
rep('bench_press', 'Đẩy ngực nằm', { ...onBench, ...pressA }, { ...onBench, ...pressB }, { cam: 50, anchor: 'pelvis', y: 0.55, support: 'bench' });
rep('incline_press', 'Đẩy ngực dốc', { pitch: -48, hip: 46, knee: 88, habd: 16, ...pressA, elev: 62 }, { pitch: -48, hip: 46, knee: 88, habd: 16, ...pressB, elev: 122 }, { cam: 50, anchor: 'pelvis', y: 0.55, support: 'incline', delts: 'ant' });
rep('push_up', 'Chống đẩy', { ...pressA, pitch: 80, elev: 58, wrist: -80, grip: 0, ankle: -10, toe: 50, flat: 0, nflex: -18 }, { ...pressB, pitch: 70, elev: 82, wrist: -82, grip: 0, ankle: -10, toe: 50, flat: 0, nflex: -18 }, { cam: 62, anchor: 'handsfeet', support: 'floor', delts: 'ant' });
rep('dip', 'Nhún xà kép', { pitch: 22, elev: -48, plane: -18, elbow: 98, pron: 90, hip: 18, knee: 78, flat: 0, ankle: -20, ...G }, { pitch: 8, elev: 3, plane: 0, elbow: 4, pron: 90, hip: 10, knee: 78, flat: 0, ankle: -20, ...G }, { cam: 42, anchor: 'hands', y: 1.15, support: 'dipbars', delts: 'ant' });
rep('chest_fly', 'Ép ngực', { ...onBench, elev: 84, plane: 98, arot: -8, elbow: 26, pron: 5, prot: -12, ...G }, { ...onBench, elev: 88, plane: 8, arot: 82, elbow: 16, pron: 5, prot: 10, ...G }, { cam: 45, anchor: 'pelvis', y: 0.55, support: 'bench', cable: [1, -0.25, 0], delts: 'ant' });
rep('pullover', 'Kéo tạ qua đầu', { ...onBench, elev: 172, plane: 6, elbow: 22, pron: 90, arot: 40, ...G }, { ...onBench, elev: 82, plane: 6, elbow: 14, pron: 90, arot: 40, ...G }, { cam: 75, anchor: 'pelvis', y: 0.55, support: 'bench' });
rep('overhead_press', 'Đẩy qua đầu', { elev: 46, plane: 66, arot: -76, elbow: 134, pron: 92, ...G }, { elev: 172, plane: 72, arot: -80, elbow: 4, pron: 90, shrug: 6, ...G }, { cam: 32, delts: 'ant' });
rep('lateral_raise', 'Nâng tay ngang', { ...down, elev: 9, plane: 80, elbow: 12, ...G }, { elev: 90, plane: 78, elbow: 12, pron: 92, ...G }, { cam: 18, delts: 'mid', cable: [-1, -1, 0] });
rep('front_raise', 'Nâng tay trước', { ...down, pron: 150, ...G }, { elev: 92, plane: 8, elbow: 8, pron: 150, ...G }, { cam: 48, delts: 'ant', cable: [0, -1, -0.6] });
rep('rear_fly', 'Vai sau', { pitch: 74, hip: 86, knee: 18, elev: 78, plane: 4, arot: 82, elbow: 18, pron: 5, prot: 10, nflex: -15, ...G }, { pitch: 74, hip: 86, knee: 18, elev: 84, plane: 102, arot: -10, elbow: 22, pron: 5, prot: -20, nflex: -15, ...G }, { cam: 150, delts: 'post', cable: [0, 0, 1] });
rep('upright_row', 'Kéo tạ dọc thân', { ...down, elev: 10, plane: 50, arot: 50, pron: 100, ...G }, { elev: 84, plane: 74, arot: 84, elbow: 122, pron: 90, shrug: 6, ...G }, { cam: 25, delts: 'mid', cable: [0, -1, 0.3] });
rep('shrug', 'Nhún vai', { ...down, ...G }, { ...down, shrug: 24, ...G }, { cam: 155, up: 0.8 });
rep('external_rotation', 'Xoay khớp vai', { elev: 6, plane: 80, arot: 62, elbow: 90, pron: 90, ...G }, { elev: 8, plane: 80, arot: -52, elbow: 90, pron: 90, ...G }, { cam: 25, delts: 'post', cable: [-1, 0, 0.3] });

// ── Kéo ──
rep('bent_row', 'Gập người kéo tạ', { pitch: 64, hip: 84, knee: 28, elev: 66, plane: 6, elbow: 4, pron: 120, prot: 12, nflex: -18, ...G }, { pitch: 64, hip: 84, knee: 28, elev: -34, plane: -28, elbow: 102, pron: 110, prot: -20, nflex: -18, ...G }, { cam: 122, delts: 'post' });
rep('seated_row', 'Ngồi kéo ngang', { pitch: 8, hip: 82, knee: 26, flat: 0, elev: 82, plane: 4, elbow: 5, pron: 90, prot: 14, ...G }, { pitch: -6, hip: 68, knee: 26, flat: 0, elev: -28, plane: -26, elbow: 108, pron: 90, prot: -22, ...G }, { cam: 125, anchor: 'pelvis', y: 0.36, support: 'seat', cable: [0, 0, 1], delts: 'post' });
const hangA: Pose = { elev: 170, plane: 70, arot: -80, elbow: 6, pron: 92, shrug: 10, ...G };
const hangB: Pose = { elev: 40, plane: 88, arot: -84, elbow: 136, pron: 92, shrug: -4, prot: -12, ...G };
rep('pulldown', 'Kéo xô', { ...hangA, pitch: -8, hip: 80, knee: 86 }, { ...hangB, pitch: -14, hip: 76, knee: 86 }, { cam: 150, anchor: 'pelvis', y: 0.56, support: 'seat', cable: [0, 1, 0.12], delts: 'post' });
rep('pull_up', 'Hít xà', { ...hangA, hip: 4, knee: 14, flat: 0, ankle: -25 }, { ...hangB, pitch: -10, hip: 6, knee: 40, flat: 0, ankle: -25, nflex: -14 }, { cam: 158, anchor: 'hands', y: 2.25, support: 'bar', delts: 'post' });
rep('curl', 'Cuốn tay trước', { elev: 3, plane: 0, elbow: 6, pron: 5, ...G }, { elev: 12, plane: 0, elbow: 142, pron: 5, ...G }, { cam: 38, cable: [0, -1, 0.3] });
rep('triceps_pushdown', 'Đẩy cáp tay sau', { pitch: 10, hip: 14, knee: 8, elev: 10, plane: 0, elbow: 112, pron: 140, ...G }, { pitch: 10, hip: 14, knee: 8, elev: 6, plane: 0, elbow: 4, pron: 140, ...G }, { cam: 128, cable: [0, 1, 0.35] });
rep('triceps_overhead', 'Duỗi tay sau qua đầu', { elev: 166, plane: 20, elbow: 132, pron: 90, ...G }, { elev: 170, plane: 20, elbow: 6, pron: 90, ...G }, { cam: 125, cable: [0, -1, -0.6] });
rep('skull_crusher', 'Nằm duỗi tay sau', { ...onBench, elev: 98, plane: 4, elbow: 112, pron: 150, ...G }, { ...onBench, elev: 92, plane: 4, elbow: 5, pron: 150, ...G }, { cam: 70, anchor: 'pelvis', y: 0.55, support: 'bench' });
rep('wrist_curl', 'Cuốn cổ tay', { pitch: 12, hip: 96, knee: 88, elev: 34, plane: 2, elbow: 72, pron: 5, wrist: -48, ...G }, { pitch: 12, hip: 96, knee: 88, elev: 34, plane: 2, elbow: 72, pron: 5, wrist: 55, ...G }, { cam: 45, anchor: 'pelvis', y: 0.54, support: 'seat', up: 0.8, down: 1 });

// ── Thân ──
const supine: Pose = { pitch: -90, hip: 46, knee: 102 };
rep('crunch', 'Gập bụng', { ...supine, ...behindHead }, { ...supine, ...behindHead, flex: 46, nflex: 16 }, { cam: 66, anchor: 'pelvis', y: 0.12, support: 'floor' });
rep('sit_up', 'Gập bụng toàn phần', { ...supine, ...behindHead }, { ...behindHead, pitch: -34, hip: 102, knee: 102, flex: 42, nflex: 12 }, { cam: 68, anchor: 'pelvis', y: 0.12, support: 'floor' });
rep('leg_raise', 'Nằm nâng chân', { pitch: -90, hip: 6, knee: 6, flat: 0, ankle: -25, elev: 10, plane: 60, pron: 165 }, { pitch: -96, hip: 88, knee: 8, flat: 0, ankle: -20, flex: 8, elev: 10, plane: 60, pron: 165 }, { cam: 72, anchor: 'pelvis', y: 0.12, support: 'floor' });
rep('hanging_leg_raise', 'Treo xà nâng chân', { ...hangA, knee: 6, flat: 0, ankle: -25 }, { ...hangA, pitch: -18, flex: 22, hip: 98, knee: 14, flat: 0, ankle: -25 }, { cam: 58, anchor: 'hands', y: 2.25, support: 'bar' });
flow('plank', 'Giữ thân tĩnh', [
	[{ pitch: 81, elev: 84, plane: 2, elbow: 88, pron: 90, flat: 0, ankle: -8, toe: 55, nflex: -8 }, 1.6, 0.85],
	[{ pitch: 81.5, elev: 84.5, plane: 2, elbow: 88, pron: 90, flat: 0, ankle: -8, toe: 55, nflex: -8, flex: 3 }, 1.6, 0.95]
], { cam: 65, anchor: 'handsfeet', support: 'floor', hold: true });
const climber: Pose = { ...pressB, pitch: 70, elev: 80, wrist: -82, grip: 0, flat: 0, ankle: -10, toe: 45, nflex: -18 };
flow('mountain_climber', 'Leo núi', [
	[{ ...climber, l: { hip: 108, knee: 112 }, r: { hip: 4, knee: 4 } }, 0.45, 1],
	[{ ...climber, r: { hip: 108, knee: 112 }, l: { hip: 4, knee: 4 } }, 0.45, 1]
], { cam: 65, anchor: 'hands', y: 0.02, support: 'floor' });
rep('side_bend', 'Nghiêng thân', { ...down, side: -26, nside: -8, ...G }, { ...down, side: 22, nside: 6, ...G }, { cam: 10 });
flow('trunk_twist', 'Xoay thân', [
	[{ pitch: -28, hip: 74, knee: 78, flex: 18, twist: 44, elev: 52, plane: -8, elbow: 48, pron: 90, ...G }, 1, 1],
	[{ pitch: -28, hip: 74, knee: 78, flex: 18, twist: -44, elev: 52, plane: -8, elbow: 48, pron: 90, ...G }, 1, 1]
], { cam: 35, anchor: 'pelvis', y: 0.12, support: 'floor' });
rep('back_extension', 'Duỗi lưng', { ...crossed, pitch: 112, hip: 66, knee: 2, flex: 26, flat: 0, ankle: 20 }, { ...crossed, pitch: 48, hip: 2, knee: 2, flex: -4, flat: 0, ankle: 20 }, { cam: 118, anchor: 'pelvis', y: 0.86, support: 'pad' });
rep('neck', 'Gập cổ', { ...down, nflex: -34 }, { ...down, nflex: 38 }, { cam: 60 });

// ── Bùng nổ, toàn thân ──
const load: Pose = { pitch: 46, hip: 98, knee: 84, elev: -38, plane: -10, elbow: 14, nflex: -20 };
flow('jump', 'Bật nhảy', [
	[load, 0.32, 1],
	[{ elev: 150, plane: 25, elbow: 20, ankle: -40, toe: 25, lift: 0.04 }, 0.28, 0.9],
	[{ elev: 160, plane: 25, elbow: 20, ankle: -40, hip: 14, knee: 20, lift: 0.4 }, 0.3, 0.3],
	[{ elev: 90, plane: 20, elbow: 20, ankle: -25, hip: 18, knee: 22, lift: 0.03 }, 0.4, 0.7],
	[load, 0.5, 0.5]
], { cam: 52 });
const pull0: Pose = { pitch: 66, hip: 122, knee: 80, habd: 8, elev: 67, plane: 4, elbow: 2, pron: 160, nflex: -28, ...G };
const pull1: Pose = { pitch: -4, hip: -4, knee: 4, habd: 8, elev: 8, plane: 20, elbow: 14, pron: 150, shrug: 20, ankle: -30, toe: 30, ...G };
const front: Pose = { elev: 78, plane: 14, elbow: 146, pron: 150, wrist: -45, grip: 0.6 };
flow('clean', 'Cử đẩy: nhấc lên vai', [
	[pull0, 0.75, 1], [pull1, 0.35, 0.9],
	[{ ...front, pitch: 22, hip: 100, knee: 110, habd: 16, hrot: 12 }, 0.9, 0.9],
	[{ ...front, habd: 8 }, 0.5, 0.5], [{ ...front, habd: 8 }, 1.1, 0.4]
], { cam: 48 });
const top: Pose = { elev: 170, plane: 82, arot: -80, elbow: 3, pron: 90, shrug: 8, ...G };
flow('snatch', 'Cử giật', [
	[pull0, 0.75, 1], [pull1, 0.4, 0.9],
	[{ ...top, pitch: 30, flex: -6, elev: 176, hip: 108, knee: 110, habd: 16, hrot: 12 }, 0.9, 0.9],
	[{ ...top, habd: 8 }, 0.5, 0.6], [{ ...top, habd: 8 }, 1.1, 0.4]
], { cam: 48 });
rep('kb_swing', 'Vung tạ ấm', { pitch: 62, hip: 88, knee: 34, habd: 12, elev: 22, plane: -14, elbow: 4, pron: 110, nflex: -20, ...G }, { pitch: -2, habd: 12, elev: 86, plane: -12, elbow: 8, pron: 110, ...G }, { cam: 62, up: 0.6, down: 0.75 });
const gait = (id: string, vi: string, hip: number, knee: number, arm: Pose | null, d: number, o: Opt = {}) => {
	const side = (f: number, k: number, a: number) => ({ hip: f, knee: k, flat: 0.5, ...(arm ? {} : { elev: a, plane: 0, elbow: 85, pron: 90 }) });
	const base: Pose = { pitch: 5, ...(arm ?? {}) };
	flow(id, vi, [
		[{ ...base, twist: -8, l: side(hip, knee * 0.35, -32), r: side(-hip * 0.5, knee * 0.4, 30) }, d, 1],
		[{ ...base, l: side(8, 14, 0), r: side(hip * 0.5, knee, 0) }, d, 0.8],
		[{ ...base, twist: 8, r: side(hip, knee * 0.35, -32), l: side(-hip * 0.5, knee * 0.4, 30) }, d, 1],
		[{ ...base, r: side(8, 14, 0), l: side(hip * 0.5, knee, 0) }, d, 0.8]
	], { cam: 60, anchor: 'ground', ...o });
};
gait('run', 'Chạy', 52, 100, null, 0.2);
gait('carry', 'Đi bộ mang tạ', 26, 48, { ...down, ...G, shrug: 4 }, 0.36);
const pedal = (a: number) => ({ hip: 72 + 24 * Math.cos(a), knee: 72 + 36 * Math.cos(a - 0.5), flat: 0, ankle: -4 });
flow('cycle', 'Đạp xe', [0, 1, 2, 3, 4, 5].map((i) => [
	{ pitch: 34, elev: 74, plane: 8, elbow: 14, pron: 150, nflex: -24, ...G, l: pedal((i * Math.PI) / 3), r: pedal((i * Math.PI) / 3 + Math.PI) }, 0.16, 0.9
] as [Pose, number, number]), { cam: 72, anchor: 'pelvis', y: 0.95, support: 'seat' });
rep('row_machine', 'Chèo máy', { pitch: 22, hip: 126, knee: 118, elev: 76, plane: 4, elbow: 4, pron: 150, prot: 10, ...G }, { pitch: -18, hip: 68, knee: 8, elev: -24, plane: -22, elbow: 108, pron: 150, prot: -18, ...G }, { cam: 70, anchor: 'feet', y: 0.16, cable: [0, 0, 1] });
rep('throw', 'Ném, đập bóng', { elev: 158, plane: 14, elbow: 30, pron: 90, ankle: -20, toe: 20, grip: 0.3 }, { pitch: 48, hip: 72, knee: 42, flex: 22, elev: 52, plane: 2, elbow: 12, pron: 90, grip: 0.1 }, { cam: 55, up: 0.45, down: 1.3 });

// ── Giãn cơ ──
stretch('stretch_hamstring', 'Giãn đùi sau', { pitch: -4, hip: 86, knee: 2, flat: 0, elev: 50, plane: 2 }, { pitch: 26, hip: 116, knee: 2, flat: 0, flex: 34, elev: 92, plane: 2 }, { cam: 72, anchor: 'pelvis', y: 0.1, support: 'floor' });
stretch('stretch_quad', 'Giãn đùi trước', { ...down, l: { knee: 40, flat: 0 } }, { ...down, pitch: 4, l: { hip: -14, knee: 132, flat: 0, ankle: -30, elev: -34, elbow: 26, grip: 0.8 } }, { cam: 62, anchor: 'ground' });
stretch('stretch_hip_flexor', 'Giãn gập hông', { pitch: 4, l: { hip: 84, knee: 78, elev: 30, plane: 5, elbow: 30 }, r: { hip: 2, knee: 88, flat: 0, ankle: -70 } }, { pitch: -4, l: { hip: 92, knee: 104, elev: 30, plane: 5, elbow: 30 }, r: { hip: -34, knee: 64, flat: 0, ankle: -70 } }, { cam: 62, support: 'floor' });
stretch('stretch_chest', 'Giãn ngực', { elev: 84, plane: 58, arot: 20, elbow: 10, pron: 20 }, { elev: 88, plane: 122, arot: -30, elbow: 10, pron: 20, prot: -22, flex: -8 }, { cam: 22 });
stretch('stretch_shoulder', 'Giãn vai', { ...down, l: { elev: 80, plane: 14, elbow: 12, pron: 120 } }, { l: { elev: 84, plane: -48, elbow: 10, pron: 120, prot: 16 }, r: { elev: 58, plane: -24, elbow: 122, pron: 90 } }, { cam: 35 });
stretch('stretch_side', 'Giãn lườn', { ...down, l: { elev: 120, plane: 60 } }, { ...down, side: -34, nside: -10, l: { elev: 168, plane: 72, elbow: 14 } }, { cam: 12 });
stretch('stretch_calf', 'Giãn bắp chân', { pitch: 10, elev: 70, plane: 4, elbow: 40, wrist: -60, l: { hip: 30, knee: 22 }, r: { hip: -8, knee: 6 } }, { pitch: 16, elev: 76, plane: 4, elbow: 30, wrist: -70, l: { hip: 58, knee: 54 }, r: { hip: -14, knee: 2 } }, { cam: 75 });
stretch('stretch_back', 'Giãn lưng', { pitch: 80, hip: 82, knee: 88, flat: 0, ankle: -50, elev: 82, plane: 5, pron: 160, wrist: -75, grip: 0 }, { pitch: 72, hip: 80, knee: 94, flat: 0, ankle: -50, flex: 52, nflex: 34, elev: 112, plane: 5, elbow: 22, pron: 160, wrist: -62, grip: 0 }, { cam: 105, anchor: 'pelvis', y: 0.5, support: 'floor' });
stretch('stretch_adductor', 'Giãn đùi trong', { hip: 78, knee: 116, habd: 40, hrot: 62, flat: 0, elev: 34, plane: 4, elbow: 34 }, { pitch: 14, hip: 88, knee: 120, habd: 58, hrot: 78, flat: 0, elev: 44, plane: 2, elbow: 34 }, { cam: 25, anchor: 'pelvis', y: 0.1, support: 'floor' });
stretch('stretch_triceps', 'Giãn tay sau', { ...down, l: { elev: 140, plane: 30, elbow: 80 } }, { l: { elev: 172, plane: 30, elbow: 144 }, r: { elev: 138, plane: 40, elbow: 116 } }, { cam: 150 });
stretch('stretch_glute', 'Giãn mông', { pitch: -90, hip: 6, knee: 6, flat: 0, elev: 12, plane: 50, l: { hip: 60, knee: 80 } }, { pitch: -90, hip: 6, knee: 6, flat: 0, elev: 52, plane: 2, elbow: 60, l: { hip: 124, knee: 116, habd: -10 } }, { cam: 75, anchor: 'pelvis', y: 0.12, support: 'floor' });
stretch('stretch_forearm', 'Giãn cẳng tay', { ...down, elev: 78, plane: 4, elbow: 6, pron: 150 }, { elev: 84, plane: 4, elbow: 2, pron: 150, wrist: -78, grip: 0 }, { cam: 55 });
stretch('stretch_neck', 'Giãn cổ', { ...down }, { ...down, nside: 40, r: { elev: 128, plane: 70, elbow: 118 } }, { cam: 15 });
stretch('foam_roll', 'Lăn giãn cơ', { pitch: -84, hip: 8, knee: 6, flat: 0, elev: -34, elbow: 26, wrist: -50, shift: -0.12 }, { pitch: -84, hip: 8, knee: 6, flat: 0, elev: -46, elbow: 40, wrist: -50, shift: 0.14 }, { cam: 72, anchor: 'pelvis', y: 0.26, support: 'roller' });

export const MOTIONS = M;
export const duration = (m: { frames: Frame[] }) => m.frames.reduce((s, f) => s + f.d, 0);
const ease = (t: number) => t * t * (3 - 2 * t);

function between(f: Frame, next: Frame, t: number): FullPose {
	const v = f.via; if (!v?.length) return lerpPose(f.p, next.p, t);
	const n = v.length + 1, i = Math.min(n - 1, Math.floor(t * n));
	return lerpPose(i ? v[i - 1] : f.p, i < n - 1 ? v[i] : next.p, t * n - i);
}
/** Tư thế và mức gắng sức tại thời điểm t (giây), lặp vòng. */
export function sample(m: { frames: Frame[] }, t: number): { pose: FullPose; effort: number } {
	const T = duration(m), n = m.frames.length;
	let u = ((t % T) + T) % T;
	for (let i = 0; i < n; i++) {
		const f = m.frames[i], next = m.frames[(i + 1) % n];
		if (u <= f.d || i === n - 1) {
			const k = Math.min(1, u / f.d), j = Math.max(0, Math.min(1, (k - 0.7) / 0.3));
			return { pose: between(f, next, ease(k)), effort: f.e + (next.e - f.e) * j };
		}
		u -= f.d;
	}
	return { pose: m.frames[0].p, effort: 0 };
}
