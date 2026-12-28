/**
 * Khung 35 khớp của hình Proven Reps (tư thế giải phẫu, đơn vị mét, +Y lên, mặt hướng +Z, bên trái cơ thể nằm phía +X).
 * Tâm khớp đặt theo hình học xương tự dựng trong scripts/build-figure.ts: tâm chỏm xương đùi, chỏm cánh tay, trục ròng rọc khuỷu, trục lồi cầu gối.
 */
import { Bone, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';

type V3 = [number, number, number];
type JointDef = { name: string; parent: string | null; at: V3 };

const AXIAL: JointDef[] = [
	{ name: 'pelvis', parent: null, at: [0, 0.93, -0.03] },
	{ name: 'lum1', parent: 'pelvis', at: [0, 1.007, -0.045] },
	{ name: 'lum2', parent: 'lum1', at: [0, 1.066, -0.034] },
	{ name: 'thorax', parent: 'lum2', at: [0, 1.123, -0.038] },
	{ name: 'neck1', parent: 'thorax', at: [0, 1.442, -0.034] },
	{ name: 'neck2', parent: 'neck1', at: [0, 1.495, -0.018] },
	{ name: 'head', parent: 'neck2', at: [0, 1.556, -0.012] }
];

const LIMB: JointDef[] = [
	{ name: 'clavicle', parent: 'thorax', at: [0.02, 1.405, 0.055] },
	{ name: 'scapula', parent: 'clavicle', at: [0.165, 1.439, -0.008] },
	{ name: 'humerus', parent: 'scapula', at: [0.173, 1.394, -0.006] },
	{ name: 'ulna', parent: 'humerus', at: [0.21, 1.089, -0.008] },
	{ name: 'radius', parent: 'ulna', at: [0.234, 1.08, -0.003] },
	{ name: 'hand', parent: 'radius', at: [0.255, 0.842, 0.015] },
	{ name: 'finger1', parent: 'hand', at: [0.262, 0.759, 0.025] },
	{ name: 'finger2', parent: 'finger1', at: [0.264, 0.7155, 0.029] },
	{ name: 'thumb', parent: 'hand', at: [0.29, 0.79, 0.036] },
	{ name: 'femur', parent: 'pelvis', at: [0.09, 0.9, 0] },
	{ name: 'patella', parent: 'femur', at: [0.079, 0.487, -0.008] },
	{ name: 'tibia', parent: 'femur', at: [0.079, 0.487, -0.008] },
	{ name: 'foot', parent: 'tibia', at: [0.075, 0.08, -0.01] },
	{ name: 'toes', parent: 'foot', at: [0.085, 0.018, 0.114] }
];

export const JOINTS: JointDef[] = [
	...AXIAL,
	...(['L', 'R'] as const).flatMap((s) =>
		LIMB.map((j) => ({
			name: `${j.name}.${s}`,
			parent: AXIAL.some((a) => a.name === j.parent) ? j.parent : `${j.parent}.${s}`,
			at: [s === 'L' ? j.at[0] : -j.at[0], j.at[1], j.at[2]] as V3
		}))
	)
];
export const JOINT_INDEX = new Map(JOINTS.map((j, i) => [j.name, i]));

/** Góc khớp, đơn vị độ. Tư thế 0 là đứng thẳng, lòng bàn tay hướng trước. */
export type ArmPose = {
	/** Nâng cánh tay so với thân, 0 = buông xuôi, 180 = thẳng qua đầu */
	elev: number;
	/** Mặt phẳng nâng tay: 0 = ra trước, 90 = sang ngang, 180 = ra sau */
	plane: number;
	/** Xoay trong (+) / xoay ngoài (−) */
	arot: number;
	elbow: number;
	/** Sấp cẳng tay, 0 = ngửa, 90 = trung tính, 165 = sấp */
	pron: number;
	wrist: number;
	grip: number;
	shrug: number;
	/** Đưa bả vai ra trước (+) / khép về sau (−) */
	prot: number;
};
export type LegPose = {
	hip: number;
	habd: number;
	hrot: number;
	knee: number;
	/** Gập mu bàn chân (+) / nhón gót (−) */
	ankle: number;
	toe: number;
	/** 1 = tự giữ bàn chân song song mặt đất, `ankle` cộng thêm vào */
	flat: number;
};
export type TrunkPose = {
	pitch: number;
	roll: number;
	yaw: number;
	flex: number;
	side: number;
	twist: number;
	nflex: number;
	nside: number;
	ntwist: number;
	lift: number;
	/** Dời thân theo trục trước–sau (mét) */
	shift: number;
};
export type FullPose = TrunkPose & { L: ArmPose & LegPose; R: ArmPose & LegPose };
export type LimbPose = Partial<ArmPose & LegPose>;
export type Pose = Partial<TrunkPose> & LimbPose & { l?: LimbPose; r?: LimbPose };

const LIMB0: ArmPose & LegPose = {
	elev: 8, plane: 80, arot: 0, elbow: 4, pron: 70, wrist: 0, grip: 0.25, shrug: 0, prot: 0,
	hip: 0, habd: 0, hrot: 0, knee: 0, ankle: 0, toe: 0, flat: 1
};
const TRUNK0: TrunkPose = {
	pitch: 0, roll: 0, yaw: 0, flex: 0, side: 0, twist: 0, nflex: 0, nside: 0, ntwist: 0, lift: 0, shift: 0
};

export function fullPose(p: Pose = {}): FullPose {
	const { l, r, ...rest } = p;
	const pick = <T extends object>(base: T, src: object): T => {
		const o = { ...base };
		for (const k in base) if (k in src) o[k] = (src as T)[k];
		return o;
	};
	return {
		...pick(TRUNK0, rest),
		L: pick(LIMB0, { ...rest, ...l }),
		R: pick(LIMB0, { ...rest, ...r })
	};
}

export function lerpPose(a: FullPose, b: FullPose, t: number): FullPose {
	const mix = <T extends object>(x: T, y: T): T => {
		const o = { ...x };
		for (const k in x) {
			const u = x[k], v = y[k];
			if (typeof u === 'number' && typeof v === 'number') (o as Record<string, unknown>)[k] = u + (v - u) * t;
		}
		return o;
	};
	return { ...mix(a, b), L: mix(a.L, b.L), R: mix(a.R, b.R) };
}

/** Đầu thu nhỏ một chút và cổ kéo dài thêm so với bản vẽ gốc: người cao khoảng tám đầu, cằm cách vai chừng nửa đầu */
export const NECK = 0.03, HEAD = 0.92, HEAD_AT: V3 = [0, 1.5, -0.008];
export const headFit = (p: V3): V3 => [p[0] * HEAD, HEAD_AT[1] + NECK + (p[1] - HEAD_AT[1]) * HEAD, HEAD_AT[2] + (p[2] - HEAD_AT[2]) * HEAD];
/** Điểm trên bản vẽ gốc về đúng chỗ, theo khớp nó bám */
export const placed = (joint: string, p: V3): V3 => joint === 'head' ? headFit(p) : joint === 'neck1' || joint === 'neck2' ? [p[0], p[1] + NECK * Math.min(1, Math.max(0, (p[1] - 1.43) / 0.11)), p[2]] : p;

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const rad = MathUtils.degToRad;
const rot = (axis: Vector3, deg: number) => new Quaternion().setFromAxisAngle(axis, rad(deg));

const restDir = (from: string, to: string) => {
	const a = JOINTS[JOINT_INDEX.get(from)!].at, b = JOINTS[JOINT_INDEX.get(to)!].at;
	return new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
};
const ARM_REST = restDir('humerus.L', 'ulna.L');
const PRON_AXIS = new Vector3(0.238 - 0.234, 0.846 - 1.08, 0.004 + 0.003).normalize();

export type Skel = { bones: Bone[]; get: (n: string) => Bone };

export function buildBones(): Skel {
	const bones = JOINTS.map((j) => Object.assign(new Bone(), { name: j.name }));
	JOINTS.forEach((j, i) => {
		const p = j.parent ? JOINT_INDEX.get(j.parent)! : -1;
		const o: V3 = p >= 0 ? JOINTS[p].at : [0, 0, 0];
		bones[i].position.set(j.at[0] - o[0], j.at[1] - o[1], j.at[2] - o[2]);
		if (p >= 0) bones[p].add(bones[i]);
	});
	bones[0].updateMatrixWorld(true);
	return { bones, get: (n) => bones[JOINT_INDEX.get(n)!] };
}

/** Đặt góc khớp cho cả bộ xương. Bên phải tính như bên trái rồi lấy đối xứng gương. */
export function applyPose(s: Skel, p: FullPose) {
	const root = s.get('pelvis');
	root.position.set(...JOINTS[0].at);
	root.quaternion.copy(rot(Y, p.yaw)).multiply(rot(X, p.pitch)).multiply(rot(Z, -p.roll));

	const spine = (name: string, f: number, flex: number, side: number, twist: number) =>
		s.get(name).quaternion.copy(rot(X, flex * f)).multiply(rot(Z, -side * f)).multiply(rot(Y, twist * f));
	spine('lum1', 0.3, p.flex, p.side, p.twist * 0.5);
	spine('lum2', 0.35, p.flex, p.side, p.twist);
	spine('thorax', 0.35, p.flex, p.side, p.twist * 1.4);
	spine('neck1', 0.4, p.nflex, p.nside, p.ntwist);
	spine('neck2', 0.35, p.nflex, p.nside, p.ntwist);
	spine('head', 0.25, p.nflex, p.nside, p.ntwist);

	for (const side of ['L', 'R'] as const) {
		const a = p[side];
		const set = (name: string, q: Quaternion) => {
			if (side === 'R') q.set(q.x, -q.y, -q.z, q.w);
			s.get(`${name}.${side}`).quaternion.copy(q);
		};
		// Nhịp vai–bả: khoảng 1/3 góc nâng tay đến từ xương bả và xương đòn
		const up = Math.max(0, a.elev - 25) * 0.34;
		const clav = rot(Z, up * 0.35 + a.shrug).multiply(rot(Y, -a.prot));
		const scap = rot(Z, up * 0.65 - a.shrug * 0.8).multiply(rot(Y, -a.prot * 0.4));
		const e = rad(a.elev), pl = rad(a.plane);
		const dir = new Vector3(Math.sin(e) * Math.sin(pl), -Math.cos(e), Math.sin(e) * Math.cos(pl));
		const target = new Quaternion().setFromUnitVectors(ARM_REST, dir).multiply(rot(ARM_REST, a.arot));
		const girdle = clav.clone().multiply(scap);
		set('humerus', girdle.invert().multiply(target));
		set('clavicle', clav);
		set('scapula', scap);
		set('ulna', rot(X, -a.elbow));
		set('radius', new Quaternion().setFromAxisAngle(PRON_AXIS, rad(a.pron)));
		set('hand', rot(X, -a.wrist));
		set('finger1', rot(X, -a.grip * 80));
		set('finger2', rot(X, -a.grip * 95));
		set('thumb', rot(Y, -a.grip * 65));

		set('femur', rot(X, -a.hip).multiply(rot(Z, a.habd)).multiply(rot(Y, a.hrot)));
		set('tibia', rot(X, a.knee));
		set('patella', rot(X, a.knee * 0.62));
		set('foot', rot(X, -(a.ankle + a.flat * (p.pitch - a.hip + a.knee))));
		set('toes', rot(X, -a.toe));
	}
	root.updateMatrixWorld(true);
}

/** Tư thế gốc của thân ngoài, tính bằng scripts/build-body.ts --bind: dáng đứng hơi dang tay của lưới gốc */
export const BIND: Pose = { elev: 41, plane: 90.75, arot: -7.75, elbow: 40.75, pron: 96, wrist: -5.25, grip: 0.1875, habd: 6.75, hrot: -1.5, hip: 5.75, knee: 4.5, flat: 0 };

const tmp = new Matrix4();
/** Vị trí thế giới của một điểm cho theo toạ độ tư thế gốc và gắn cứng vào khớp `joint`. */
export function worldPoint(s: Skel, joint: string, at: V3, out = new Vector3()) {
	const j = JOINTS[JOINT_INDEX.get(joint)!];
	const p: V3 = [at[0] - j.at[0], at[1] - j.at[1], at[2] - j.at[2]];
	return out.set(...p).applyMatrix4(tmp.copy(s.get(joint).matrixWorld));
}
const side3 = (s: 'L' | 'R', p: V3): V3 => [s === 'L' ? p[0] : -p[0], p[1], p[2]];
export const palm = (s: Skel, side: 'L' | 'R') => worldPoint(s, `hand.${side}`, side3(side, [0.262, 0.762, 0.052]));
export const solePoints = (s: Skel, side: 'L' | 'R') => [
	worldPoint(s, `foot.${side}`, side3(side, [0.077, 0.006, -0.055])),
	worldPoint(s, `foot.${side}`, side3(side, [0.085, 0.006, 0.115])),
	worldPoint(s, `toes.${side}`, side3(side, [0.082, 0.007, 0.16])),
	worldPoint(s, `tibia.${side}`, side3(side, [0.079, 0.45, 0.035]))
];

const SURFACE: [string, number, number, number, number][] = [
	['head', 0, 1.6, -0.09, 0.01], ['head', 0, 1.6, 0.1, 0.01], ['head', 0.075, 1.6, 0, 0.01], ['head', -0.075, 1.6, 0, 0.01], ['head', 0, 1.735, 0, 0.01],
	['thorax', 0, 1.35, -0.125, 0.01], ['thorax', 0, 1.3, 0.11, 0.01], ['humerus.L', 0.21, 1.38, 0, 0.02], ['humerus.R', -0.21, 1.38, 0, 0.02],
	['pelvis', 0.07, 0.9, -0.125, 0.01], ['pelvis', -0.07, 0.9, -0.125, 0.01], ['pelvis', 0, 0.95, 0.09, 0.01], ['pelvis', 0.16, 0.9, 0, 0.01], ['pelvis', -0.16, 0.9, 0, 0.01],
	['ulna.L', 0.21, 1.089, -0.008, 0.04], ['ulna.R', -0.21, 1.089, -0.008, 0.04], ['tibia.L', 0.079, 0.487, 0, 0.055], ['tibia.R', -0.079, 0.487, 0, 0.055],
	['foot.L', 0.075, 0.08, -0.01, 0.035], ['foot.R', -0.075, 0.08, -0.01, 0.035]
];
/** Điểm thấp nhất của cả thân mình, để đặt người nằm, quỳ hay chống xuống sàn */
export function lowest(s: Skel): number {
	const v = new Vector3();
	let y = Math.min(palm(s, 'L').y, palm(s, 'R').y) - 0.012;
	for (const [j, x, yy, z, r] of SURFACE) y = Math.min(y, worldPoint(s, j, [x, yy, z], v).y - r);
	for (const sd of ['L', 'R'] as const) for (const p of solePoints(s, sd)) y = Math.min(y, p.y);
	return y;
}
