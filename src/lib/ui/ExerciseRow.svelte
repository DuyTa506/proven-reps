<script lang="ts">
	import { resolve } from '$app/paths';
	import { EQUIP, LEVEL, lifts, type Exercise } from '#lib/data/exercises.ts';
	import { GROUPS } from '#lib/data/muscles.ts';
	let { e, onpreview }: { e: Exercise; onpreview?: (e: Exercise) => void } = $props();
	let timer: ReturnType<typeof setTimeout>;
	// Chờ một nhịp để lướt chuột qua danh sách không làm hình nhảy liên tục
	const enter = (ev: PointerEvent) => { if (ev.pointerType === 'mouse' && onpreview) timer = setTimeout(() => onpreview(e), 180); };
</script>

<a href={resolve('/bai-tap/[id]', { id: e.id })} onpointerenter={enter} onpointerleave={() => clearTimeout(timer)} onfocus={() => onpreview?.(e)}>
	<strong>{e.vi}</strong>
	<span class="en" lang="en">{e.en}</span>
	<span class="g">{e.p.map((g) => GROUPS[g]).join(', ')}</span>
	<span>{EQUIP[e.q]}</span>
	<span>{LEVEL[e.l]}{lifts(e) ? `, ${e.k}` : ''}</span>
</a>

<style>
	a { display: grid; grid-template-columns: 6.2rem 7rem 1fr; gap: 0 .8rem; padding: .6rem .7rem; margin: 0 -.7rem; text-decoration: none; content-visibility: auto; contain-intrinsic-size: auto 4rem; }
	a:hover { background: var(--stock); }
	strong { grid-column: 1 / -1; font-weight: 700; font-size: 1.1rem; line-height: 1.3; }
	span { font-size: .96rem; }
	.en { grid-column: 1 / -1; }
	.g { color: var(--red-ink); font-weight: 600; }
</style>
