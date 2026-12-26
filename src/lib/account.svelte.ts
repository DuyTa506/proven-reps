import { browser } from '$app/env';
import type { SupabaseClient } from '@supabase/supabase-js';
import { decide, sum, type Mark, type Remote } from '#lib/data/sync.ts';
import { APP_LINK, browserLogin, isDesktop, isNative } from '#lib/native.ts';
import { draft } from '#lib/workout.svelte.ts';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined, KEY = import.meta.env.VITE_SUPABASE_KEY as string | undefined;
const MARK = 'pr.sync', AUTH = 'pr.auth';
type State = 'idle' | 'busy' | 'ok' | 'offline' | 'ask' | 'error';

/** Tài khoản tuỳ chọn: sao lưu cả app lên một dòng dữ liệu riêng của người dùng. Không đăng nhập thì không có gì rời máy. */
class Account {
	/** Nút Google, Apple chỉ hiện khi đã cấu hình bên Supabase. Bản máy tính chưa có đường quay về từ Google. */
	readonly social = import.meta.env.VITE_SUPABASE_GOOGLE === '1' && !isDesktop();
	/** Mã qua email cần dịch vụ gửi thư riêng: thư có sẵn của Supabase chỉ tới được thành viên dự án */
	readonly byMail = import.meta.env.VITE_SUPABASE_EMAIL === '1';
	readonly on = !!URL_ && !!KEY && (this.social || this.byMail);
	/** Lý do chưa đăng nhập được bằng email */
	why = $state('');
	email = $state('');
	uid = $state('');
	state = $state<State>('idle');
	at = $state(0);
	private sb: SupabaseClient | null = null;
	private timer: ReturnType<typeof setTimeout> | undefined;
	private running: Promise<void> | null = null;

	private async client() {
		if (this.sb) return this.sb;
		const { createClient } = await import('@supabase/supabase-js');
		return (this.sb ??= createClient(URL_!, KEY!, { auth: { flowType: 'pkce', storageKey: AUTH, detectSessionInUrl: true } }));
	}
	/** Chỉ tải thư viện khi đã từng đăng nhập hoặc vừa quay về từ Google */
	start() {
		if (!this.on) return () => {};
		const back = new URLSearchParams(location.search), wake = () => { if (this.uid) void this.sync(); };
		const show = () => { if (document.visibilityState === 'visible') wake(); else if (this.timer) wake(); };
		draft.onsave = () => { if (!this.uid) return; clearTimeout(this.timer); this.timer = setTimeout(wake, 4000); };
		addEventListener('online', wake); document.addEventListener('visibilitychange', show);
		if (back.has('error')) this.state = 'error';
		if (back.has('code') || localStorage.getItem(AUTH)) void this.resume();
		return () => { draft.onsave = null; clearTimeout(this.timer); removeEventListener('online', wake); document.removeEventListener('visibilitychange', show); };
	}
	private async resume() {
		try {
			const { data } = await (await this.client()).auth.getSession();
			if (!data.session) return;
			this.uid = data.session.user.id; this.email = data.session.user.email ?? '';
			await this.sync();
		} catch { this.state = 'error'; }
	}
	/** Gửi mã về email; email mới thì Supabase tự tạo tài khoản */
	async sendCode(email: string) { return this.mail(async (auth) => (await auth.signInWithOtp({ email, options: { shouldCreateUser: true } })).error); }
	async enterCode(email: string, token: string) {
		const ok = await this.mail(async (auth) => (await auth.verifyOtp({ email, token, type: 'email' })).error);
		if (ok) await this.resume();
		return ok;
	}
	private async mail(call: (auth: SupabaseClient['auth']) => Promise<{ code?: string; status?: number } | null>) {
		this.state = 'busy'; this.why = '';
		let bad: { code?: string; status?: number } | null;
		try { bad = await call((await this.client()).auth); } catch { bad = {}; }
		this.state = 'idle';
		if (bad) this.why = !navigator.onLine ? 'Cần có mạng để đăng nhập.' : bad.code === 'otp_expired' || bad.status === 403 ? 'Mã sai hoặc đã hết hạn. Xem lại email mới nhất, hoặc gửi mã khác.' : bad.status === 429 ? 'Gửi quá nhiều lần. Đợi vài phút rồi thử lại.' : bad.code === 'email_address_invalid' || bad.code === 'validation_failed' ? 'Email này không dùng được. Kiểm tra lại giúp nhé.' : 'Chưa đăng nhập được. Thử lại sau ít phút.';
		return !bad;
	}
	async signIn(provider: 'google' | 'apple' = 'google') {
		this.state = 'busy'; this.why = '';
		try {
			const { auth } = await this.client(), app = isNative();
			const { data, error } = await auth.signInWithOAuth({ provider, options: app ? { redirectTo: APP_LINK, skipBrowserRedirect: true } : { redirectTo: `${location.origin}/ho-so` } });
			if (error) throw error;
			if (!app) return;
			const code = await browserLogin(data.url!);
			if (!code) { this.state = 'idle'; return; }
			const got = await auth.exchangeCodeForSession(code);
			if (got.error) throw got.error;
			await this.resume();
		} catch { this.state = navigator.onLine ? 'error' : 'offline'; }
	}
	/** Đăng xuất máy này; nhật ký trên máy vẫn còn */
	async signOut() { clearTimeout(this.timer); await (await this.client()).auth.signOut({ scope: 'local' }); this.uid = this.email = ''; this.state = 'idle'; }
	async remove() {
		const { error } = await (await this.client()).rpc('delete_me');
		if (error) { this.state = 'error'; return; }
		localStorage.removeItem(MARK); await this.signOut();
	}

	private remote(sb: SupabaseClient, uid: string): Remote {
		return {
			get: async () => { const { data, error } = await sb.from('saves').select('data, rev').eq('user_id', uid).maybeSingle(); if (error) throw error; return data && { text: JSON.stringify(data.data), rev: data.rev as number }; },
			put: async (text, from) => {
				const row = { data: JSON.parse(text), rev: from + 1, updated_at: new Date().toISOString() };
				const { data, error } = from ? await sb.from('saves').update(row).eq('user_id', uid).eq('rev', from).select('rev') : await sb.from('saves').insert(row).select('rev');
				if (error && error.code !== '23505') throw error;
				return !error && !!data?.length;
			}
		};
	}
	private mark(): Mark | null { try { return JSON.parse(localStorage.getItem(MARK) ?? 'null'); } catch { return null; } }
	/** keep: người dùng đã chọn giữ bản nào khi hai bên khác nhau */
	sync(keep?: 'here' | 'cloud') { return (this.running ??= this.run(keep).finally(() => { this.running = null; })); }
	private async run(keep?: 'here' | 'cloud') {
		if (!this.uid || (this.state === 'ask' && !keep)) return;
		clearTimeout(this.timer); this.timer = undefined;
		const uid = this.uid; this.state = 'busy';
		try {
			const far = this.remote(await this.client(), uid), got = await far.get(), text = draft.text(), rev = got?.rev ?? 0;
			const step = keep && got ? (keep === 'here' ? 'push' : 'pull') : decide({ uid, mark: this.mark(), now: sum(text), blank: draft.blank, rev });
			if (step === 'ask') { this.state = 'ask'; return; }
			if (step === 'pull' && draft.restore(got!.text, true)) { this.state = 'error'; return; }
			// Máy khác vừa ghi xong trước: đọc lại ở lượt sau rồi mới quyết
			if (step === 'push' && !(await far.put(text, rev))) { this.state = 'ok'; this.timer = setTimeout(() => void this.sync(), 1000); return; }
			if (step !== 'none') localStorage.setItem(MARK, JSON.stringify({ uid, rev: step === 'push' ? rev + 1 : rev, sum: step === 'push' ? sum(text) : sum(draft.text()) } satisfies Mark));
			this.state = 'ok'; this.at = Date.now();
			if (step === 'push' && sum(draft.text()) !== sum(text)) this.timer = setTimeout(() => void this.sync(), 4000);
		} catch { this.state = navigator.onLine ? 'error' : 'offline'; }
	}
}
export const account = new Account();
export const watchAccount = () => (browser ? account.start() : () => {});
