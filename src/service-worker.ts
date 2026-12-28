/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { self } from '$app/service-worker';
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { resolve } from '$app/paths';

const CACHE = `pr-${version}`;
/** File nặng ít người cần ngay (bộ chạy AI, thân ngoài của hình 3D): giữ qua các bản cập nhật, chỉ tải khi dùng lần đầu */
const HEAVY = 'pr-heavy';
const link = resolve as (p: string) => string;
const all = [...immutable, ...assets].map((a) => link(a.path)).filter((p) => !p.endsWith('/_headers')); // Cloudflare đọc file này chứ không phát ra
/** File có ?v= là mã băm của nội dung: đổi file thì khoá đổi theo, không dùng nhầm bản cũ */
const hashed = (p: string) => p.includes('/ai/') || /\/model\/(body|skin|hair|face|relief)-/.test(p);
const lazy = (p: string) => p.endsWith('.wasm') || hashed(p);
const FILES = new Set(all), CORE = all.filter((p) => !lazy(p));
const PAGES = ['/tuan', '/tien-bo', '/buoi-tap', '/an-ngu', '/bai-tap', '/', '/khop', '/ho-so', '/bat-dau', '/hoi-dap', '/nguon', '/cai-dat', '/rieng-tu'].map((p) => link(p));

self.addEventListener('install', (e) => e.waitUntil((async () => {
	const c = await caches.open(CACHE);
	await c.addAll(CORE);
	await Promise.allSettled(PAGES.map((p) => c.add(p)));
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
	for (const k of await caches.keys()) if (k.startsWith('pr-') && k !== CACHE && k !== HEAVY) await caches.delete(k);
	const heavy = await caches.open(HEAVY);
	for (const r of await heavy.keys()) if (!FILES.has(new URL(r.url).pathname)) await heavy.delete(r);
	// Nhận trang đang mở ngay, để lần chụp ảnh đầu tiên cũng được lưu cho lúc mất mạng
	await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
	const url = new URL(e.request.url);
	if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
	const file = FILES.has(url.pathname);
	if (!file && e.request.mode !== 'navigate') return;
	e.respondWith((async () => {
		const c = await caches.open(lazy(url.pathname) ? HEAVY : CACHE);
		const ai = hashed(url.pathname), key = ai ? url.pathname + url.search : url.pathname;
		if (file) { const hit = await c.match(key); if (hit) return hit; }
		try {
			const r = await fetch(e.request);
			if (r.status === 200 && !r.redirected) {
				const copy = r.clone();
				e.waitUntil((async () => { await c.put(key, copy); if (ai) for (const k of await c.keys()) { const u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) await c.delete(k); } })());
			}
			return r;
		} catch (err) {
			const hit = await c.match(key);
			if (hit) return hit;
			throw err;
		}
	})());
});
