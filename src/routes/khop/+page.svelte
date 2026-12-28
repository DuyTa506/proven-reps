<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { fullPose, lerpPose, type FullPose } from '#lib/body/rig.ts';
	import { describe, movesBetween } from '#lib/body/drag.ts';
	import { ACTIONS, JOINT_LIST } from '#lib/data/joints.ts';
	import { MUSCLE } from '#lib/data/muscles.ts';
	import { show, stage } from '#lib/stage.svelte.ts';

	// ── Tự kéo: nắm bất kỳ chỗ nào trên hình ──
	const STAND = fullPose({ elev: 9, plane: 60, elbow: 8, pron: 60 });
	let free = $state(false), both = $state(false), round = $state(0), pose = $state.raw<FullPose>(STAND), start = $state.raw<FullPose>(STAND), did = $state.raw<{ id: string; deg: number }[]>([]), past = $state.raw<FullPose[]>([]);
	const angles = $derived(describe(pose));
	const drag = $derived({ both, start: () => { start = pose; past = [...past.slice(-30), pose]; }, move: (p: FullPose) => { pose = p; did = movesBetween(start, p).slice(0, 3); } });
	/** Vừa rồi chỉ một bên tay chân đổi thì chỉ tô bên đó */
	const side = $derived.by(() => { const moved = (s: 'L' | 'R') => Object.keys(pose[s]).some((k) => Math.abs(pose[s][k as 'elev'] - start[s][k as 'elev']) > 3), l = moved('L'), r = moved('R'); return l === r ? undefined : l ? ('L' as const) : ('R' as const); });
	const pulls = $derived.by(() => {
		const top = did[0]?.deg ?? 1, lv = new Map<string, number>();
		for (const d of did) { const a = ACTIONS.get(d.id)!, k = 0.35 + 0.65 * (d.deg / top); for (const m of a.prime) lv.set(m, Math.max(lv.get(m) ?? 0, k)); for (const m of a.assist) lv.set(m, Math.max(lv.get(m) ?? 0, k * 0.42)); }
		return [...lv].map(([m, level]) => ({ muscle: MUSCLE.get(m)!, level })).sort((a, b) => b.level - a.level);
	});
	const put = (p: FullPose) => { pose = p; did = []; round++; };
	const undo = () => { const p = past.at(-1); if (p) { past = past.slice(0, -1); put(p); } };

	let id = $state('khuyu-gap');
	let t = $state(0);
	let auto = $state(true);
	const act = $derived(ACTIONS.get(id)!);
	const joint = $derived(JOINT_LIST.find((j) => j.actions.includes(act))!);
	const loads = $derived([...act.prime.map((m) => ({ muscle: MUSCLE.get(m)!, level: 1 })), ...act.assist.map((m) => ({ muscle: MUSCLE.get(m)!, level: 0.42 }))]);
	const from = $derived(fullPose(act.from)), to = $derived(fullPose(act.to));
	$effect(() => {
		if (free) {
			const key = `keo-${round}`, scene = { kind: 'pose' as const, pose, anchor: 'stand' as const, y: 0, cam: 30, key, loads: pulls, effort: 1, drag, side };
			if (prev !== key) { prev = key; show(scene); } else stage.scene = scene;
			return;
		}
		// Giữ thẻ cơ đang chọn khi chỉ kéo thanh trượt
		const scene = { kind: 'pose' as const, pose: lerpPose(from, to, t), anchor: act.anchor ?? ('ground' as const), y: act.y ?? 0, cam: act.cam, key: act.id, loads, effort: 0.25 + 0.75 * t };
		if (prev !== act.id) { prev = act.id; show(scene); } else stage.scene = scene;
	});
	let prev = '';
	const pick = (x: string) => { free = false; id = x; auto = !matchMedia('(prefers-reduced-motion: reduce)').matches; clock = 0; };
	let clock = 0;
	$effect(() => { const h = page.url.hash.slice(1); if (ACTIONS.has(h)) pick(h); });
	onMount(() => {
		auto = !matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (!auto) t = 1;
		let raf = 0, last = performance.now();
		const loop = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (auto && !free) { clock += dt; t = (1 - Math.cos((clock / 2.8) * Math.PI * 2)) / 2; } raf = requestAnimationFrame(loop); };
		raf = requestAnimationFrame(loop);
		return () => cancelAnimationFrame(raf);
	});
	const deg = $derived(Math.round(act.deg[0] + (act.deg[1] - act.deg[0]) * t));
</script>

<svelte:head><title>Khớp và cử động | Proven Reps</title><meta name="description" content="Kéo thanh trượt để cử động từng khớp và xem cơ nào hoạt động." /></svelte:head>

<div class="stack">
	<h1>Cử động một khớp, xem cơ nào kéo</h1>
	<div class="mode" role="group" aria-label="Cách xem"><button aria-pressed={!free} onclick={() => (free = false)}>Từng cử động</button><button aria-pressed={free} onclick={() => { if (!free) { free = true; round++; } }}>Tự kéo</button></div>
	{#if free}
	<div class="now">
		<h2>Nắm tay, chân, đầu hay hông rồi kéo</h2>
		<p>Khớp dừng lại ở tầm vận động bình thường của người lớn. Kéo chỗ trống để xoay hình.</p>
		<div class="drive"><button onclick={undo} disabled={!past.length}>Lùi một bước</button><button onclick={() => { past = [...past, pose]; put(STAND); }}>Đứng thẳng lại</button><label><input type="checkbox" bind:checked={both} />Hai bên cùng làm</label></div>
		<dl>
			<dt>Góc khớp</dt><dd>{#each angles as a (a.vi)}<span>{a.vi} {a.deg}°</span>{:else}<span>Đứng thẳng</span>{/each}</dd>
			<dt>Vừa làm</dt><dd>{#each did as d (d.id)}<span>{ACTIONS.get(d.id)!.vi} {d.deg}°</span>{:else}<span>Chưa kéo gì</span>{/each}</dd>
			{#if pulls.length}<dt>Cơ kéo</dt><dd>{#each pulls.slice(0, 7) as l (l.muscle.id)}<a class={{ p: l.level > 0.45 }} href={resolve('/co/[id]', { id: l.muscle.id })}>{l.muscle.vi}</a>{/each}</dd>{/if}
		</dl>
		<p class="note">Cơ tô đỏ là cơ tạo ra cử động theo hướng bạn vừa kéo. Khi hạ tay hay ngồi xuống chậm ngoài đời, cơ phía đối diện mới là cơ ghì lại trọng lực.</p>
	</div>
	{:else}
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
	{/if}
	<div class="joints" hidden={free}>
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
	.mode { display: flex; }
	.mode button + button { margin-left: -2px; }
	.drive label { display: flex; gap: .4rem; align-items: center; }
	.now:has(label) .drive { flex-wrap: wrap; }
	.joints[hidden] { display: none; }
	.joints { display: grid; gap: 1.1rem; }
	section { display: grid; grid-template-columns: 6.4rem 1fr; gap: .8rem; align-items: baseline; }
	section div { display: flex; flex-wrap: wrap; gap: .35rem; }
	button[aria-pressed='true'] { background: var(--ink); color: var(--paper); }
	@media (max-width: 480px) { section { grid-template-columns: 1fr; gap: .4rem; } }
</style>
