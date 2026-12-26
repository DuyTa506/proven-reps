import type { Group } from './muscles.ts';

/** Câu trả lời lúc mở app lần đầu. Mọi trường đều được dùng để lập kế hoạch, trừ cao và nặng (dành cho phần ăn uống). */
export const GOALS = {
	muscle: { vi: 'Tăng cơ', hint: 'Người săn chắc, to khoẻ hơn' },
	fat: { vi: 'Giảm mỡ', hint: 'Giữ cơ trong lúc giảm cân' },
	strong: { vi: 'Khoẻ hơn', hint: 'Nâng được nặng hơn' },
	health: { vi: 'Giữ sức khoẻ', hint: 'Dẻo dai, ít đau mỏi' },
	move: { vi: 'Bớt ngồi nhiều', hint: 'Bắt đầu vận động đều' }
} as const;
export const JOBS = {
	sit: { vi: 'Ngồi nhiều', hint: 'Văn phòng, lái xe, học sinh' },
	stand: { vi: 'Đứng nhiều', hint: 'Bán hàng, giáo viên, thợ làm tóc' },
	walk: { vi: 'Đi lại nhiều', hint: 'Giao hàng, phục vụ' },
	heavy: { vi: 'Lao động nặng', hint: 'Xây dựng, bốc vác, làm nông' },
	shift: { vi: 'Làm ca', hint: 'Giờ giấc đổi theo tuần' }
} as const;
export const EXPS = {
	none: { vi: 'Chưa tập bao giờ', level: 'beginner', sets: 6 },
	under6m: { vi: 'Dưới 6 tháng', level: 'beginner', sets: 8 },
	to2y: { vi: '6 tháng tới 2 năm', level: 'intermediate', sets: 10 },
	over2y: { vi: 'Trên 2 năm', level: 'expert', sets: 12 },
	back: { vi: 'Tập lại sau khi nghỉ lâu', level: 'beginner', sets: 6 }
} as const;
export const PLACES = {
	gym: { vi: 'Phòng gym', equip: ['body only', 'dumbbell', 'barbell', 'cable', 'machine', 'e-z curl bar', 'kettlebells'], bar: true },
	home: { vi: 'Ở nhà, có dụng cụ', equip: ['body only', 'dumbbell'], bar: false },
	none: { vi: 'Ở nhà, tay không', equip: ['body only'], bar: false },
	park: { vi: 'Công viên', equip: ['body only'], bar: true }
} as const;
/** Dụng cụ chọn thêm khi tập ở nhà. 'bar' là xà đơn. */
export const HOME_KIT = { dumbbell: 'Tạ đơn', barbell: 'Tạ đòn và ghế', kettlebells: 'Tạ ấm', bands: 'Dây kháng lực', bar: 'Xà đơn' } as const;
export const PARTS_OF_DAY = { sang: { vi: 'Sáng', time: '06:00' }, trua: { vi: 'Trưa', time: '12:00' }, chieu: { vi: 'Chiều', time: '17:30' }, toi: { vi: 'Tối', time: '19:30' } } as const;
export const DAYS = ['Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy', 'Chủ nhật'] as const;
export const DAYS_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
export const MINUTES = [15, 30, 45, 60, 90] as const;
export const PAINS = {
	neck: { vi: 'Cổ', groups: ['neck', 'traps'] }, shoulder: { vi: 'Vai', groups: ['shoulders'] }, elbow: { vi: 'Khuỷu tay', groups: ['biceps', 'triceps'] }, wrist: { vi: 'Cổ tay', groups: ['forearms'] },
	back: { vi: 'Lưng dưới', groups: ['lower back'] }, hip: { vi: 'Hông', groups: ['glutes', 'abductors', 'adductors'] }, knee: { vi: 'Gối', groups: ['quadriceps', 'hamstrings'] }, ankle: { vi: 'Cổ chân', groups: ['calves'] }
} as const satisfies Record<string, { vi: string; groups: readonly Group[] }>;
export const HEALTH = {
	heart: 'Bệnh tim, hoặc bác sĩ từng dặn hạn chế vận động',
	pressure: 'Tăng huyết áp',
	chest: 'Đau ngực khi nghỉ hoặc khi vận động',
	dizzy: 'Hay chóng mặt, từng ngất trong 12 tháng qua',
	chronic: 'Bệnh mạn tính khác đang điều trị, ví dụ tiểu đường',
	pregnant: 'Đang mang thai',
	postpartum: 'Sinh con trong 6 tháng qua'
} as const;
/** Cách chia lịch trong tuần; `min` là số buổi ít nhất để mọi nhóm cơ đều được tập */
export const SPLITS = {
	auto: { vi: 'App tự chọn', hint: 'Theo số buổi mỗi tuần', min: 1 },
	full: { vi: 'Toàn thân', hint: 'Buổi nào cũng tập mọi nhóm cơ lớn', min: 1 },
	ul: { vi: 'Thân trên, thân dưới', hint: 'Xen kẽ hai loại buổi', min: 2 },
	ppl: { vi: 'Đẩy, kéo, chân', hint: 'Ngực vai tay sau, rồi lưng tay trước, rồi chân', min: 3 },
	bro: { vi: 'Mỗi buổi một nhóm', hint: 'Ngực, lưng, chân, vai, tay', min: 4 }
} as const;
/** Nhóm cơ được chọn làm ưu tiên */
export const PRIORITIES: Group[] = ['chest', 'shoulders', 'lats', 'middle back', 'biceps', 'triceps', 'abdominals', 'glutes', 'quadriceps', 'hamstrings', 'calves'];

export type SplitId = keyof typeof SPLITS;
export type GoalId = keyof typeof GOALS;
export type PartOfDay = keyof typeof PARTS_OF_DAY;
export type PainId = keyof typeof PAINS;
export type HealthId = keyof typeof HEALTH;
export type Profile = {
	name: string;
	goal: GoalId; goal2: GoalId | null;
	sex: 'm' | 'f' | null; born: number | null; cm: number | null; kg: number | null;
	job: keyof typeof JOBS;
	exp: keyof typeof EXPS;
	/** Ô rảnh dạng "0-sang": thứ (0 là thứ hai) và buổi trong ngày */
	slots: string[];
	/** Mỗi tuần một khác: chỉ biết số buổi */
	flexible: boolean; flexDays: number;
	minutes: (typeof MINUTES)[number];
	place: keyof typeof PLACES; kit: string[];
	pain: PainId[]; health: HealthId[];
	/** Người dùng xác nhận đã được bác sĩ đồng ý cho tập */
	cleared: boolean;
	priority: Group[];
	split: SplitId;
	/** Ngày cam kết (0 là thứ hai), giờ tập, và cách xử lý khi bận */
	days: number[]; time: string; fallback: 'short' | 'move';
};
export const blankProfile = (): Profile => ({
	name: '', goal: 'health', goal2: null, sex: null, born: null, cm: null, kg: null, job: 'sit', exp: 'none', slots: [], flexible: false, flexDays: 3, minutes: 45,
	place: 'gym', kit: [], pain: [], health: [], cleared: false, priority: [], split: 'auto', days: [], time: '18:30', fallback: 'short'
});

export const ageOf = (p: Profile, year = new Date().getFullYear()) => (p.born ? year - p.born : null);
/** Có dấu hiệu cần hỏi bác sĩ trước khi tập */
export const needsDoctor = (p: Profile) => p.health.length > 0;
/** Lập kế hoạch nhẹ: có vấn đề sức khoẻ, dưới 18 hoặc từ 65 tuổi */
export const isGentle = (p: Profile) => { const a = ageOf(p); return needsDoctor(p) || (a !== null && (a < 18 || a >= 65)); };
export const equipOf = (p: Profile) => p.place === 'home' ? ['body only', ...p.kit.filter((k) => k !== 'bar')] : [...PLACES[p.place].equip];
export const hasBar = (p: Profile) => PLACES[p.place].bar || (p.place === 'home' && p.kit.includes('bar'));
export const freeDays = (p: Profile) => [...new Set(p.slots.map((s) => Number(s[0])))].sort();

const spread = (days: number[], n: number): number[] => {
	if (n >= days.length) return days;
	let best = days.slice(0, n), top = -Infinity;
	const walk = (i: number, pick: number[]) => {
		if (pick.length === n) {
			const gaps = pick.map((d, k) => (n === 1 ? 7 : ((pick[(k + 1) % n] - d + 7) % 7) || 7));
			const v = Math.min(...gaps) * 10 - gaps.reduce((s, g) => s + g * g, 0) / 10;
			if (v > top) { top = v; best = pick; }
			return;
		}
		for (let k = i; k < days.length; k++) walk(k + 1, [...pick, days[k]]);
	};
	walk(0, []);
	return best;
};
/** Đề xuất ngày tập: cách nhau xa nhất trong các ngày rảnh, người mới tối đa 3 buổi. */
export function suggestDays(p: Profile): number[] {
	const cap = p.exp === 'over2y' ? 5 : p.exp === 'to2y' ? 4 : 3;
	const free = p.flexible ? [0, 1, 2, 3, 4, 5, 6] : freeDays(p);
	return spread(free, Math.min(p.flexible ? p.flexDays : cap, free.length));
}
/** Giờ tập gợi ý theo buổi rảnh nhiều nhất trong các ngày đã chọn */
export function suggestTime(p: Profile): string {
	const n = new Map<string, number>();
	for (const s of p.slots) if (!p.days.length || p.days.includes(Number(s[0]))) n.set(s.slice(2), (n.get(s.slice(2)) ?? 0) + 1);
	const top = [...n].sort((a, b) => b[1] - a[1])[0]?.[0] as PartOfDay | undefined;
	return top ? PARTS_OF_DAY[top].time : '18:30';
}

export const STEPS = ['goal', 'you', 'job', 'exp', 'slots', 'minutes', 'place', 'health', 'priority', 'commit'] as const;
export type Step = (typeof STEPS)[number];
/** Lỗi của từng câu, chuỗi rỗng là hợp lệ */
export function problem(step: Step, p: Profile, year = new Date().getFullYear()): string {
	if (step === 'you') {
		if (!p.sex) return 'Chọn nam hoặc nữ.';
		if (!p.born || !Number.isInteger(p.born) || p.born < year - 100 || p.born > year - 13) return `Nhập năm sinh từ ${year - 100} tới ${year - 13}.`;
		if (p.cm !== null && !(p.cm >= 120 && p.cm <= 220)) return 'Chiều cao từ 120 tới 220 cm, hoặc để trống.';
		if (p.kg !== null && !(p.kg >= 30 && p.kg <= 250)) return 'Cân nặng từ 30 tới 250 kg, hoặc để trống.';
	}
	if (step === 'slots' && !p.flexible && !p.slots.length) return 'Chọn ít nhất một ô rảnh, hoặc bấm "Mỗi tuần một khác".';
	if (step === 'health' && needsDoctor(p) && !p.cleared) return 'Hỏi bác sĩ trước, rồi đánh dấu xác nhận để tiếp tục.';
	if (step === 'commit' && !p.days.length) return 'Chọn ít nhất một ngày tập.';
	return '';
}
