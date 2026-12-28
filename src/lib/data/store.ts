import type { Item, Options, Session, SetLog, Template } from './plan.ts';
import { PREFS, type DayLog, type Days, type Eaten, type Prefs } from './nutrition.ts';
import { blankProfile, type Profile } from './profile.ts';
import type { Program } from './program.ts';

export type Active = { startedAt: number; index: number; logs: Record<string, SetLog[]>; restUntil: number; plan?: number; made?: number };
export type Person = { id: string; profile: Profile | null; program: Program | null; items: Item[]; history: Session[]; active: Active | null; options: Options; days: Days; prefs: Prefs; /** Buổi tự soạn đã lưu */ saved: Template[]; /** Ghi nhớ theo bài, ví dụ nấc ghế */ notes: Record<string, string> };
export type Db = { v: 1; me: string; people: Person[] };

const OPTIONS: Options = { focus: 'full', goal: 'muscle', equip: ['body only', 'dumbbell', 'barbell'], level: 'beginner', count: 6 };
export const blankPerson = (id: string): Person => ({ id, profile: null, program: null, items: [], history: [], active: null, options: { ...OPTIONS }, days: {}, prefs: { ...PREFS, avoid: [] }, saved: [], notes: {} });
const arr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const json = (s: string | null): unknown => { try { return JSON.parse(s ?? 'null'); } catch { return null; } };

const num = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && v >= lo && v <= hi ? v : undefined);
/** Bỏ những dòng hỏng thay vì bỏ cả bản sao lưu */
function readDays(v: unknown): Days {
	const out: Days = {};
	if (!v || typeof v !== 'object') return out;
	for (const [k, d] of Object.entries(v as Record<string, Partial<DayLog> | null>)) {
		if (!/^\d{4}-\d\d-\d\d$/.test(k) || !d) continue;
		const log: DayLog = { eaten: arr<Eaten>(d.eaten).filter((e) => e && typeof e.vi === 'string' && Array.isArray(e.n) && e.n.length === 4 && e.n.every(Number.isFinite)) };
		const kg = num(d.kg, 25, 300), sleep = num(d.sleep, 0, 24), sore = num(d.sore, 0, 3), energy = num(d.energy, 0, 3);
		if (kg !== undefined) log.kg = kg; if (sleep !== undefined) log.sleep = sleep; if (sore !== undefined) log.sore = sore; if (energy !== undefined) log.energy = energy;
		out[k] = log;
	}
	return out;
}

export function parseBackup(text: string | null): Db | null {
	const d = json(text) as Partial<Db> | null;
	if (!d || d.v !== 1 || !Array.isArray(d.people)) return null;
	const people = d.people.filter((p) => p && typeof p.id === 'string').map((p): Person => ({
		...blankPerson(p.id),
		profile: p.profile ? { ...blankProfile(), ...p.profile } : null,
		program: p.program && Array.isArray(p.program.days) ? p.program : null,
		items: arr<Item>(p.items), history: arr<Session>(p.history).filter((s) => s && Number.isFinite(s.at) && Array.isArray(s.items)), active: p.active ?? null, options: { ...OPTIONS, ...p.options },
		days: readDays(p.days), prefs: { ...PREFS, ...p.prefs, avoid: arr<string>(p.prefs?.avoid) },
		saved: arr<Template>(p.saved).filter((t) => t && typeof t.id === 'string' && typeof t.name === 'string' && Array.isArray(t.items)),
		notes: p.notes && typeof p.notes === 'object' ? Object.fromEntries(Object.entries(p.notes).filter(([, v]) => typeof v === 'string')) : {}
	}));
	if (!people.length) return null;
	return { v: 1, me: people.some((p) => p.id === d.me) ? d.me! : people[0].id, people };
}
/** Đọc dữ liệu; bản cũ (cx.*) chuyển vào người đầu tiên, khoá cũ để nguyên làm bản dự phòng. */
export function migrate(get: (k: string) => string | null): Db {
	const db = parseBackup(get('pr.db'));
	if (db) return db;
	const p = blankPerson('a');
	p.items = arr(json(get('cx.items'))); p.history = arr(json(get('cx.history')));
	p.active = (json(get('cx.active')) as Active | null) ?? null; p.options = { ...OPTIONS, ...(json(get('cx.options')) as object | null) };
	return { v: 1, me: 'a', people: [p] };
}
