<script lang="ts">
	import { onMount } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { afterNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { watchAccount } from '#lib/account.svelte.ts';
	import { install, watchInstall } from '#lib/install.svelte.ts';
	import { shot } from '#lib/shot.svelte.ts';
	import { stage } from '#lib/stage.svelte.ts';
	import Help from '#lib/ui/Help.svelte';
	import Stage from '#lib/ui/Stage.svelte';
	import { draft } from '#lib/workout.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	let pane: HTMLElement;
	onMount(watchInstall);
	onMount(watchAccount);
	/** Trang không cần hình 3D trên điện thoại */
	const PLAIN = new Set(['/tuan', '/bai-tap', '/an-ngu', '/ho-so', '/hoi-dap', '/nguon', '/cai-dat', '/rieng-tu']);
	const narrow = new MediaQuery('max-width: 860px');
	const inWorkout = $derived(page.route.id === '/buoi-tap' && !!draft.active);
	const quiet = $derived(stage.quiet || PLAIN.has(page.route.id ?? '') || (page.route.id === '/buoi-tap' && !draft.active));
	/** Hình phẳng 24×24 cho thanh tab trên điện thoại */
	const ICON = {
		week: 'M3 5h18v16H3zM5.5 10.5v8h13v-8zM7 2.5h2.5V5H7zM14.5 2.5H17V5h-2.5z',
		lift: 'M1.5 9.5h3v5h-3zM5.5 6h4v12h-4zM14.5 6h4v12h-4zM19.5 9.5h3v5h-3zM9.5 11h5v2h-5z',
		meal: 'M2 11h20c0 4-2.300 7-6 8.200V21H8v-1.800C4.300 18 2 15 2 11zM7 3h2v6H7zM11 3h2v6h-2zM15 3h2v6h-2z',
		list: 'M3 4h4v4H3zM9 4.800h12v2.400H9zM3 10h4v4H3zM9 10.800h12v2.400H9zM3 16h4v4H3zM9 16.800h12v2.400H9z',
		body: 'M9.5 2h5v5h-5zM4 8h16v3h-4v11h-3v-6h-2v6H8V11H4z'
	};
	const nav = [
		{ href: resolve('/tuan'), label: 'Tuần này', icon: ICON.week, on: (r: string) => r.startsWith('/tuan') || r.startsWith('/tien-bo') || r.startsWith('/bat-dau') },
		{ href: resolve('/buoi-tap'), label: 'Buổi tập', icon: ICON.lift, on: (r: string) => r.startsWith('/buoi-tap') },
		{ href: resolve('/an-ngu'), label: 'Dinh dưỡng', icon: ICON.meal, on: (r: string) => r.startsWith('/an-ngu') },
		{ href: resolve('/bai-tap'), label: 'Bài tập', icon: ICON.list, on: (r: string) => r.startsWith('/bai-tap') },
		{ href: resolve('/'), label: 'Cơ thể', icon: ICON.body, on: (r: string) => r === '/' || r.startsWith('/co/') || r.startsWith('/khop') }
	];
	/** Điện thoại: mở thẳng camera của máy, chụp xong mới sang trang Dinh dưỡng. Máy tính: sang trang rồi bật webcam. */
	const snapped = (e: Event & { currentTarget: HTMLInputElement }) => { const f = e.currentTarget.files?.[0]; e.currentTarget.value = ''; if (f) { shot.file = f; void goto(resolve('/an-ngu')); } };
	const live = () => { shot.live = true; void goto(resolve('/an-ngu')); };
	afterNavigate(({ type, from, to }) => { if (type !== 'popstate' && from?.route.id !== null && from?.url.pathname !== to?.url.pathname) pane.scrollTop = 0; });
</script>

<svelte:head><link rel="icon" href={favicon} /></svelte:head>

<header>
	<a class="brand" href={resolve('/')}>Proven Reps</a>
	<a class="me list" href={resolve('/bai-tap')} aria-current={page.route.id?.startsWith('/bai-tap') ? 'page' : undefined}>Bài tập</a>
	<a class="me" href={resolve('/ho-so')} aria-current={page.route.id === '/ho-so' ? 'page' : undefined}>Hồ sơ</a>
	<Help />
	<nav aria-label="Trang chính">
		{#each nav as n (n.href)}<a href={n.href} class={{ wide: n.icon === ICON.list }} aria-current={n.on(page.route.id ?? '') ? 'page' : undefined}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={n.icon} fill-rule="evenodd" /></svg>{n.label}</a>{/each}
		<label class="cam touch"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M8 4h8v3h6v13H2V7h6zM12 9a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM12 11.3a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4z" /></svg>Chụp món<input type="file" accept="image/*" capture="environment" onchange={snapped} /></label>
		<button class="cam mouse" onclick={live}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M8 4h8v3h6v13H2V7h6zM12 9a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM12 11.3a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4z" /></svg>Chụp món</button>
	</nav>
</header>
<div class={["frame", { live: inWorkout && narrow.current }]}>
	<div class={["fig", { quiet, tall: page.route.id === '/bai-tap/[id]', mini: inWorkout && stage.mini && narrow.current }]}><Stage asleep={quiet && narrow.current} compact={inWorkout} /></div>
	<main bind:this={pane}>
		{#if !draft.saved}<p class="warn" role="alert">Trình duyệt không cho lưu dữ liệu nên nhật ký sẽ mất khi đóng trang. Tắt chế độ ẩn danh hoặc giải phóng bộ nhớ.</p>{/if}
		{@render children()}
		<footer><a href={resolve('/ho-so')}>Hồ sơ và sao lưu</a>{#if !install.done}<a href={resolve('/cai-dat')}>Cài lên điện thoại</a>{/if}<a href={resolve('/hoi-dap')}>Hỏi nhanh</a><a href={resolve('/nguon')}>Nguồn dữ liệu và giấy phép</a><a href={resolve('/rieng-tu')}>Quyền riêng tư</a></footer>
	</main>
</div>

<style>
	header { background: var(--ink); color: var(--paper); display: flex; align-items: stretch; gap: 1.5rem; padding: 0 1.4rem; height: 3.6rem; }
	.brand { font: 400 1.45rem/1 var(--slab); text-decoration: none; align-self: center; white-space: nowrap; }
	nav { display: flex; align-items: flex-end; gap: .25rem; margin-left: auto; }
	nav a { padding: .55rem 1.1rem .6rem; text-decoration: none; font-weight: 600; white-space: nowrap; clip-path: polygon(.55rem 0, calc(100% - .55rem) 0, 100% 100%, 0 100%); }
	nav a svg { display: none; }
	.cam { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: .45rem; align-self: center; min-height: 2.4rem; margin-left: .6rem; padding: 0 .9rem; border: 0; background: var(--red-ink); color: #fff; font-weight: 700; font-size: 1rem; white-space: nowrap; cursor: pointer; overflow: hidden; }
	.cam svg { width: 1.35rem; height: 1.35rem; fill: currentColor; flex: none; }
	.cam input { position: absolute; inset: 0; opacity: 0; font-size: 0; cursor: pointer; }
	.cam:focus-within, .cam:focus-visible { outline: 3px solid var(--ochre); outline-offset: 2px; }
	.touch, .list { display: none; }
	@media (pointer: coarse) { .touch { display: inline-flex; } .mouse { display: none; } }
	.me { order: 2; align-self: center; white-space: nowrap; font-weight: 600; text-decoration: none; padding: .5rem 0; }
	.me[aria-current] { text-decoration: underline; }
	nav a:hover { background: #34485c; }
	nav a[aria-current] { background: var(--paper); color: var(--ink); }
	.frame { display: grid; grid-template-columns: minmax(0, 1fr) minmax(25rem, 42%); height: calc(100dvh - 3.6rem); }
	main { overflow-y: auto; padding: 1.9rem 2rem 1.5rem; display: flex; flex-direction: column; gap: 2.5rem; scrollbar-gutter: stable; }
	.warn { background: var(--ochre); padding: .7rem 1rem; }
	footer { margin-top: auto; font-size: .95rem; display: flex; flex-wrap: wrap; gap: .3rem 1.5rem; }
	@media (max-width: 860px) {
		header { gap: .5rem; padding: env(safe-area-inset-top) 1rem 0; height: calc(3rem + env(safe-area-inset-top)); justify-content: space-between; }
		.brand { font-size: 1.15rem; }
		.me { padding: .6rem 0 .6rem 1rem; }
		nav { position: fixed; inset: auto 0 0; z-index: 5; margin: 0; gap: 0; align-items: stretch; background: var(--ink); padding-bottom: env(safe-area-inset-bottom); }
		nav a { flex: 1 1 0; min-width: 0; display: grid; justify-items: center; align-content: center; gap: .2rem; min-height: 3.6rem; padding: .3rem 0; font-size: .82rem; line-height: 1.1; clip-path: none; }
		.list { display: block; margin-left: auto; }
		nav a.wide { display: none; }
		nav a:nth-of-type(n + 3) { order: 2; }
		.cam { order: 1; flex: 1.15 1 0; min-width: 0; margin: 0; padding: .3rem 0; align-self: stretch; flex-direction: column; gap: .2rem; font-size: .82rem; line-height: 1.1; }
		.cam svg { width: 1.75rem; height: 1.75rem; }
		nav a svg { display: block; width: 1.5rem; height: 1.5rem; fill: currentColor; }
		.frame { display: block; height: auto; }
		.fig { position: sticky; top: 0; height: 46svh; z-index: 2; border-bottom: 2px solid var(--ink); }
		.fig.tall { height: 54svh; }
		.fig.mini { height: 20svh; }
		.fig.quiet { position: absolute; width: 100%; visibility: hidden; pointer-events: none; }
		main { overflow: visible; padding: 1.2rem 1rem calc(5rem + env(safe-area-inset-bottom)); gap: 1.8rem; }
		.frame.live main { padding-top: .55rem; }
	}
	@media (max-width: 345px) { header { gap: .1rem; } .brand { font-size: 1rem; } .me { padding-left: .6rem; } }
</style>
