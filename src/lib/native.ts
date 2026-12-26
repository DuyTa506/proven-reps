/** Đang chạy trong app iOS (bọc bằng Capacitor) hay trong trình duyệt */
export const isNative = () => !!(globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
/** Bản cài trên Linux và Windows (Electron) */
export const isDesktop = () => globalThis.location?.protocol === 'app:';
/** Địa chỉ để trình duyệt hệ thống quay về app sau khi đăng nhập; khai báo trong Info.plist */
export const APP_LINK = 'app.provenreps.ios://ho-so';
/** Mở trang đăng nhập bằng trình duyệt hệ thống (Google chặn đăng nhập trong khung web của app), trả về mã đăng nhập hoặc null nếu người dùng đóng */
export async function browserLogin(url: string): Promise<string | null> {
	const [{ App }, { Browser }] = await Promise.all([import('@capacitor/app'), import('@capacitor/browser')]);
	let finish!: (code: string | null) => void;
	const wait = new Promise<string | null>((ok) => (finish = ok));
	const a = await App.addListener('appUrlOpen', (e) => { if (e.url.startsWith(APP_LINK)) { const q = new URL(e.url).searchParams; finish(q.get('code')); void Browser.close().catch(() => {}); } });
	const b = await Browser.addListener('browserFinished', () => finish(null));
	try { await Browser.open({ url }); return await wait; } finally { void a.remove(); void b.remove(); }
}
/** Lưu file: trong app iOS mở bảng Chia sẻ (khung web của app không tải file xuống được), ngoài web thì tải thẳng */
export async function saveFile(name: string, text: string): Promise<void> {
	const type = 'application/json';
	if (isNative()) {
		const files = [new File([text], name, { type })];
		try { await navigator.share({ files }); } catch (e) { if ((e as Error).name !== 'AbortError') throw e; }
		return;
	}
	const url = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a');
	a.href = url; a.download = name;
	document.body.append(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}
