<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { fullPose, lerpPose } from '#lib/body/rig.ts';
	import { ACTIONS, JOINT_LIST } from '#lib/data/joints.ts';
	import { MUSCLE } from '#lib/data/muscles.ts';
	import { show, stage } from '#lib/stage.svelte.ts';

	let id = $state('khuyu-gap');
	let t = $state(0);
	let auto = $state(true);
	const act = $derived(ACTIONS.get(id)!);
	const joint = $derived(JOINT_LIST.find((j) => j.actions.includes(act))!);
	const loads = $derived([...act.prime.map((m) => ({ muscle: MUSCLE.get(m)!, level: 1 })), ...act.assist.map((m) => ({ muscle: MUSCLE.get(m)!, level: 0.42 }))]);
	const from = $derived(fullPose(act.from)), to = $derived(fullPose(act.to));
	$effect(() => {
		// Giữ thẻ cơ đang chọn khi chỉ kéo thanh trượt
		const scene = { kind: 'pose' as const, pose: lerpPose(from, to, t), anchor: act.anchor ?? ('ground' as const), y: act.y ?? 0, cam: act.cam, key: act.id, loads, effort: 0.25 + 0.75 * t };
		if (prev !== act.id) { prev = act.id; show(scene); } else stage.scene = scene;
	});
	let prev = '';
	const pick = (x: string) => { id = x; auto = !matchMedia('(prefers-reduced-motion: reduce)').matches; clock = 0; };
	let clock = 0;
	$effect(() => { const h = page.url.hash.slice(1); if (ACTIONS.has(h)) pick(h); });
	onMount(() => {
		auto = !matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (!auto) t = 1;
		let raf = 0, last = performance.now();
		const loop = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (auto) { clock += dt; t = (1 - Math.cos((clock / 2.8) * Math.PI * 2)) / 2; } raf = requestAnimationFrame(loop); };
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	});
	const deg = $derived(Math.round(act.deg[0] + (act.deg[1] - act.deg[0]) * t));
</script>

<svelte:head><title>Khớp và cử động | Proven Reps</title><meta name="description" content="Kéo thanh trượt để cử động từng khớp và xem cơ nào hoạt động." /></svelte:head>

<div class="stack">
	<h1>Cử động một khớp, xem cơ nào kéo</h1>
	<div class="now">
		<h2>{act.vi}</h2>
		<p lang="en">{act.en}</p>
		<p>{joint.vi}. {joint.kind}.</p>
		<div class="drive">
			<button class="solid" onclick={() => (auto = !auto)}>{auto ? 'Dừng' : 'Chạy'}</button>
			<input type="range" min="0" max="1" step="0.01" bind:value={t} oninput={() => (auto = false)} aria-label="Biên độ {act.vi}" aria-valuetext="{deg} độ" />
			<output>{deg}°</output>
		</div>
		<dl>
			<dt>Cơ chính</dt><dd>{#each act.prime as m (m)}<a class="p" href={resolve('/co/[id]', { id: m })}>{MUSCLE.get(m)!.vi} <span lang="en">({MUSCLE.get(m)!.en})</span></a>{/each}</dd>
			{#if act.assist.length}<dt>Cơ phụ</dt><dd>{#each act.assist as m (m)}<a href={resolve('/co/[id]', { id: m })}>{MUSCLE.get(m)!.vi} <span lang="en">({MUSCLE.get(m)!.en})</span></a>{/each}</dd>{/if}
		</dl>
	</div>
	<div class="joints">
		{#each JOINT_LIST as j (j.id)}
			<section><h3>{j.vi}<small lang="en">{j.en}</small></h3>
				<div>{#each j.actions as a (a.id)}<button id={a.id} aria-pressed={a.id === id} onclick={() => pick(a.id)}>{a.vi}</button>{/each}</div>
			</section>
		{/each}
	</div>
</div>

<style>
	.now { background: var(--stock); padding: 1.1rem 1.2rem 1.2rem; display: grid; gap: .7rem; }
	.drive { display: flex; align-items: center; gap: .8rem; }
	.drive button { min-width: 4.4rem; }
	small { display: block; font: 400 .95rem/1.3 var(--body, inherit); }
	output { font: 400 1.5rem/1 var(--slab); min-width: 3.6rem; text-align: right; }
	dl { display: grid; grid-template-columns: 4.6rem 1fr; gap: .3rem .8rem; min-height: 5.5rem; align-content: start; }
	dt { font-weight: 700; }
	dd { display: flex; flex-wrap: wrap; gap: .1rem .9rem; }
	.p { color: var(--red-ink); font-weight: 700; }
	.joints { display: grid; gap: 1.1rem; }
	section { display: grid; grid-template-columns: 6.4rem 1fr; gap: .8rem; align-items: baseline; }
	section div { display: flex; flex-wrap: wrap; gap: .35rem; }
	button[aria-pressed='true'] { background: var(--ink); color: var(--paper); }
	@media (max-width: 480px) { section { grid-template-columns: 1fr; gap: .4rem; } }
</style>
