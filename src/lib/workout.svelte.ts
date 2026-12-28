import { browser } from '$app/env';
import type { DayLog, Eaten } from '#lib/data/nutrition.ts';
import { nextItem, replaceItem, type Item, type Options, type Session, type SetLog } from '#lib/data/plan.ts';
import type { Profile } from '#lib/data/profile.ts';
import { buildProgram, carryOver, type Program } from '#lib/data/program.ts';
import { blankPerson, migrate, parseBackup, type Active, type Db, type Person } from '#lib/data/store.ts';

const KEY = 'pr.db';
/** Nhiều người trên một máy, mỗi người có hồ sơ, kế hoạch và nhật ký riêng. Mọi thứ nằm trong trình duyệt. */
class Draft {
	db = $state<Db>({ v: 1, me: 'a', people: [blankPerson('a')] });
	saved = $state(true);
	loaded = false;
	/** Gọi sau mỗi lần lưu, để tài khoản biết mà đồng bộ */
	onsave: (() => void) | null = null;
	get me(): Person { return this.db.people.find((p) => p.id === this.db.me) ?? this.db.people[0]; }
	get people() { return this.db.people; }
	get profile() { return this.me.profile; }
	get program() { return this.me.program; }
	get items() { return this.me.items; } set items(v: Item[]) { this.me.items = v; }
	get history() { return this.me.history; } set history(v: Session[]) { this.me.history = v; }
	get active() { return this.me.active; } set active(v: Active | null) { this.me.active = v; }
	get options() { return this.me.options; } set options(v: Options) { this.me.options = v; }

	get templates() { return this.me.saved; }
	get notes() { return this.me.notes; }
	get days() { return this.me.days; }
	get prefs() { return this.me.prefs; }

	load() {
		if (this.loaded) return;
		this.loaded = true;
		this.read();
		// Thẻ khác vừa ghi: đọc lại để không đè mất nhật ký
		window.addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) this.read(); });
	}
	private read() { try { this.db = migrate((k) => localStorage.getItem(k)); } catch { this.saved = false; } }
	save() { try { localStorage.setItem(KEY, JSON.stringify(this.db)); this.saved = true; } catch { this.saved = false; } this.onsave?.(); }

	/** Ghi hồ sơ và lập lại kế hoạch. Nhật ký giữ nguyên. */
	setProfile(p: Profile, program: Program) {
		this.me.history = carryOver(this.me.history, this.me.program, program);
		this.me.profile = p; this.me.program = program; this.save();
	}
	rebuild() { const p = this.me.profile; if (p) { const plain = $state.snapshot(p) as Profile; this.setProfile(plain, buildProgram(plain, String(Date.now()))); } }
	switchTo(id: string) { if (this.db.people.some((p) => p.id === id)) { this.db.me = id; this.save(); } }
	/** Thêm một người trống và chuyển sang người đó */
	addPerson() { const id = Date.now().toString(36); this.db.people = [...this.db.people, blankPerson(id)]; this.db.me = id; this.save(); }
	removePerson(id: string) {
		const rest = this.db.people.filter((p) => p.id !== id);
		this.db.people = rest.length ? rest : [blankPerson('a')];
		if (!this.db.people.some((p) => p.id === this.db.me)) this.db.me = this.db.people[0].id;
		this.save();
	}
	text() { return JSON.stringify(this.db); }
	/** Chưa ghi gì đáng giữ */
	get blank() { return this.db.people.every((p) => !p.profile && !p.items.length && !p.history.length && !p.active && !Object.keys(p.days).length && !p.saved.length && !Object.keys(p.notes).length); }
	backup() { return JSON.stringify(this.db, null, '\t'); }
	/** Trả về lỗi, chuỗi rỗng là đã nhập xong. Thay toàn bộ dữ liệu hiện có. */
	restore(text: string, quiet = false) { const db = parseBackup(text); if (!db) return 'File này không phải bản sao lưu của Proven Reps, hoặc đã hỏng.'; const tell = this.onsave; if (quiet) this.onsave = null; this.db = db; this.save(); this.onsave = tell; return this.saved ? '' : 'Trình duyệt không cho lưu dữ liệu.'; }

	/** Sửa nhật ký ăn ngủ của một ngày; ngày chưa có thì tạo mới */
	setDay(key: string, patch: Partial<DayLog>) { this.me.days[key] = { ...(this.me.days[key] ?? { eaten: [] }), ...patch }; this.save(); }
	addFood(key: string, e: Eaten) { this.setDay(key, { eaten: [...(this.me.days[key]?.eaten ?? []), e] }); }
	removeFood(key: string, i: number) { this.setDay(key, { eaten: (this.me.days[key]?.eaten ?? []).filter((_, j) => j !== i) }); }
	/** Số đo chỉ dùng cho phần ăn uống nên không cần lập lại lịch tập */
	setBody(cm: number, kg: number) { if (this.me.profile) { this.me.profile.cm = cm; this.me.profile.kg = kg; this.save(); } }

	/** Bài đang nằm trong buổi tập dở và đã ghi hiệp, hoặc là bài duy nhất: bỏ ra là mất buổi */
	locked(id: string) { return !!this.active && this.items.some((i) => i.id === id) && (!!this.active.logs[id]?.length || this.items.length === 1); }
	toggle(id: string) {
		if (this.locked(id)) return;
		const at = this.items.findIndex((i) => i.id === id);
		if (this.active && at >= 0 && (at < this.active.index || this.active.index === this.items.length - 1)) this.active.index = Math.max(0, this.active.index - 1);
		this.items = this.items.some((i) => i.id === id) ? this.items.filter((i) => i.id !== id) : [...this.items, { id, sets: 3, reps: 10, rest: 90 }];
		this.save();
	}
	start(plan?: number) { this.active = { startedAt: Date.now(), index: 0, logs: {}, restUntil: 0, ...(plan === undefined ? {} : { plan, made: this.me.program?.made }) }; this.save(); }
	/** Bắt đầu một buổi của kế hoạch tuần */
	startPlan(plan: number, items: Item[]) { this.items = items; this.start(plan); }
	log(id: string, set: SetLog, rest: number) {
		if (!this.active) return;
		this.active.logs[id] = [...(this.active.logs[id] ?? []), set];
		this.active.restUntil = Date.now() + rest * 1000;
		// Vừa đủ số hiệp thì chuyển sang bài còn thiếu, để hình và tên bài kế hiện ngay trong lúc nghỉ
		const it = this.items.find((x) => x.id === id);
		if (it && this.active.logs[id].length === it.sets) {
			const n = nextItem(this.items, this.active.logs, this.active.index);
			if (n >= 0) this.active.index = n; else this.active.restUntil = 0;
		}
		this.save();
	}
	/** Đổi bài đang tập sang bài khác, giữ các hiệp đã ghi */
	replace(i: number, id: string) {
		if (!this.active) return;
		const r = replaceItem(this.items, this.active.logs, i, id);
		this.items = r.items; this.active.index = r.index; this.save();
	}
	/** Lưu danh sách bài hiện tại thành mẫu; trùng tên thì ghi đè */
	saveTemplate(name: string) {
		const items = $state.snapshot(this.items), old = this.me.saved.find((t) => t.name === name);
		if (old) old.items = items; else this.me.saved = [...this.me.saved, { id: Date.now().toString(36), name, items }];
		this.save();
	}
	removeTemplate(id: string) { this.me.saved = this.me.saved.filter((t) => t.id !== id); this.save(); }
	noteExercise(id: string, text: string) { const t = text.trim(); if (t) this.me.notes[id] = t; else delete this.me.notes[id]; this.save(); }
	removeSession(at: number) { this.history = this.history.filter((x) => x.at !== at); this.save(); }
	/** Sửa số của một hiệp đã lưu, khi gõ nhầm */
	fixSet(at: number, item: number, set: number, patch: Partial<SetLog>) { const s = this.history.find((x) => x.at === at)?.items[item]?.sets[set]; if (s) { Object.assign(s, patch); this.save(); } }
	noteSession(at: number, text: string) { const s = this.history.find((x) => x.at === at), t = text.trim(); if (!s) return; if (t) s.note = t; else delete s.note; this.save(); }
	/** Thêm hoặc bớt giờ nghỉ, tính bằng giây */
	extend(s: number) { if (this.active) { this.active.restUntil = Math.max(Date.now(), this.active.restUntil + s * 1000); this.save(); } }
	undo(id: string) { this.active?.logs[id]?.pop(); if (this.active) this.active.restUntil = 0; this.save(); }
	finish() {
		const a = this.active;
		if (!a) return null;
		const items = this.items.map((i) => ({ id: i.id, sets: a.logs[i.id] ?? [] })).filter((i) => i.sets.length);
		const done: Session | null = items.length ? { at: Date.now(), min: Math.max(1, Math.round((Date.now() - a.startedAt) / 6e4)), items: $state.snapshot(items), ...(a.plan === undefined ? {} : { plan: a.plan, made: a.made }) } : null;
		if (done) this.history = [done, ...this.history].slice(0, 3000);
		this.active = null;
		this.save();
		return done;
	}
}
export const draft = new Draft();
if (browser) draft.load();
