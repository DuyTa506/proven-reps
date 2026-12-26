import { isDesktop, isNative } from '#lib/native.ts';

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
/** Trạng thái cài app: iPhone chỉ cài bằng tay, Android và máy tính có hộp thoại của trình duyệt */
export const install = $state({ done: false, ios: false, ask: null as Prompt | null });
export function watchInstall() {
	install.done = isNative() || isDesktop() || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
	install.ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
	const ask = (e: Event) => { e.preventDefault(); install.ask = e as Prompt; };
	const done = () => { install.done = true; install.ask = null; };
	addEventListener('beforeinstallprompt', ask); addEventListener('appinstalled', done);
	return () => { removeEventListener('beforeinstallprompt', ask); removeEventListener('appinstalled', done); };
}
