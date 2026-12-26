import type { Exercise } from '#lib/data/exercises.ts';

/** Máy và phụ kiện cần vẽ quanh hình người, suy từ tên bài, dụng cụ và mẫu động tác */
export type Kit = {
	/** Dây cáp hoặc dây kháng lực móc vào đâu */
	line?: 'hands' | 'ankle'; band?: boolean; rope?: boolean;
	/** Máy cần đẩy: trục quay nằm sau lưng, trước mặt hay trên đầu */
	lever?: 'back' | 'front' | 'top';
	smith?: boolean; sled?: boolean; shin?: 'front' | 'back'; thigh?: 'outer' | 'inner'; shoulders?: boolean; knees?: boolean; belt?: boolean;
	chains?: 'bar' | 'hands'; held?: 'stone' | 'log' | 'disc' | 'bag' | 'tire'; trap?: boolean;
	treadmill?: boolean; bike?: boolean; prowler?: boolean; straps?: boolean; climb?: boolean; ropes?: boolean; rower?: boolean; squeeze?: boolean;
	/** Bài này có thanh đòn dù dữ liệu gốc xếp vào "máy" hay "khác" */
	bar?: boolean;
};
const ANKLE = new Set(['hip_abduction', 'hip_adduction', 'glute_kickback', 'leg_curl', 'leg_extension']);
const LEVER: Record<string, Kit['lever']> = {
	bench_press: 'back', incline_press: 'back', overhead_press: 'back', dip: 'back', triceps_pushdown: 'back', shrug: 'back', deadlift: 'back',
	bent_row: 'front', seated_row: 'front', pulldown: 'front', curl: 'front', upright_row: 'front', chest_fly: 'top', rear_fly: 'top', lateral_raise: 'top', pullover: 'back'
};
export function kitOf(e: Pick<Exercise, 'en' | 'q' | 'm' | 'g'>): Kit | null {
	const n = e.en.toLowerCase(), k: Kit = {}, m = e.m, has = (r: RegExp) => r.test(n);
	if ((e.g === 'cable' || e.g === 'band') && !(e.q === 'machine' && (LEVER[m] || m === 'row_machine'))) { k.line = ANKLE.has(m) ? 'ankle' : 'hands'; k.band = e.g === 'band'; k.rope = has(/rope|face pull/); }
	if (has(/chain/)) k.chains = e.g === 'barbell' ? 'bar' : 'hands';
	if (e.q === 'machine' && !k.line) {
		if (has(/smith/)) { if (m === 'leg_press') k.sled = true; else k.smith = k.bar = true; }
		else if (m === 'leg_press' || has(/calf press/)) k.sled = true;
		else if (m === 'leg_extension') k.shin = 'front';
		else if (m === 'leg_curl' && !has(/glute ham/)) k.shin = 'back';
		else if (m === 'hip_abduction' || m === 'hip_adduction') k.thigh = m === 'hip_abduction' ? 'outer' : 'inner';
		else if (has(/belt squat/)) k.belt = true;
		else if (m === 'calf_raise_seated') k.knees = true;
		else if (m === 'squat' || m === 'calf_raise' || has(/calf-machine/)) k.shoulders = true;
		else if (m === 'row_machine') k.rower = true;
		else if (has(/treadmill/)) k.treadmill = true;
		else if (m === 'cycle' && !has(/elliptical/)) k.bike = true;
		else if (LEVER[m]) k.lever = LEVER[m];
	}
	if (e.q === 'other') {
		if (has(/trap bar|rickshaw/)) k.trap = k.bar = true;
		else if (has(/axle|car deadlift/)) k.bar = true;
		else if (has(/stone|keg/)) k.held = 'stone';
		else if (has(/log lift/)) k.held = 'log';
		else if (has(/sandbag/)) k.held = 'bag';
		else if (has(/tire/)) k.held = 'tire';
		else if (has(/plate (raise|twist|curl)|svend/)) k.held = 'disc';
		else if (has(/battling ropes/)) k.ropes = true;
		else if (has(/rope climb/)) k.climb = true;
		else if (has(/sled push|prowler/)) k.prowler = true;
		else if (has(/suspended|ring dips|with straps/)) k.straps = true;
		else if (m === 'row_machine') k.rower = true;
		else if (has(/bicycling/)) k.bike = true;
	}
	if (has(/ball adductor/)) k.squeeze = true;
	return Object.keys(k).length ? k : null;
}
