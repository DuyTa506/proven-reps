<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { Viewer } from '#lib/body/viewer.ts';
	import { kitOf } from '#lib/body/kit.ts';
	import { MOTIONS } from '#lib/body/motions.ts';
	import { activation, muscleOf, nameOf, PARTS, type Load } from '#lib/data/muscles.ts';
	import { stage } from '#lib/stage.svelte.ts';

	let { asleep = false }: { asleep?: boolean } = $props();
	let host: HTMLElement;
	let viewer = $state.raw<Viewer>();
	let progress = $state(0);
	let status = $state<'loading' | 'ready' | 'error'>('loading');
	let hover = $state({ sid: -1, x: 0, y: 0 });
	let coarse = false;

	const scene = $derived(stage.scene);
	const motion = $derived(scene.kind === 'motion' ? MOTIONS[scene.exercise.m] : null);
	const loadList = $derived<Load[]>(scene.kind === 'map' ? [] : scene.loads);
	const picked = $derived(stage.picked >= 0 ? { ...nameOf(stage.picked), muscle: muscleOf(stage.picked) } : null);
	const role = $derived.by(() => {
		const l = loadList.find((x) => x.muscle === picked?.muscle);
		if (!picked || scene.kind === 'map') return '';
		if (scene.kind === 'groups' && scene.rest) return !l ? 'Đã nghỉ đủ, tập được' : l.level > 0.5 ? 'Mới tập, nên nghỉ thêm' : 'Sắp hồi phục';
		if (!l) return 'Không phải cơ chính hay phụ của động tác này';
		if (scene.kind === 'motion' && scene.stretch) return l.level > 0.6 ? 'Đang được giãn' : 'Giãn nhẹ kèm theo';
		return l.level > 0.6 ? 'Cơ chính của động tác này' : 'Cơ phụ, hỗ trợ động tác';
	});

	async function load(v: Viewer) {
		status = 'loading';
		try { await v.load(resolve('/') + 'model/bones.bin', (f) => (progress = f)); status = 'ready'; }
		catch { status = 'error'; }
	}
	onMount(() => {
		let v: Viewer | undefined, gone = false;
		coarse = matchMedia('(pointer: coarse)').matches;
		import('#lib/body/viewer.ts').then(({ Viewer }) => {
			if (gone) return;
			try { v = new Viewer(host); } catch { status = 'error'; return; }
			v.onframe = (e, p) => { stage.effort = e; stage.progress = p; };
			viewer = v;
			load(v);
		}).catch(() => (status = 'error'));
		return () => { gone = true; v?.dispose(); };
	});

	$effect(() => { if (viewer) viewer.idle = asleep; });
	$effect(() => { viewer?.setLayers({ ...stage.layers }); });
	$effect(() => { if (viewer) { viewer.playing = stage.playing; viewer.speed = stage.speed; } });
	$effect(() => { viewer?.setActivation(scene.kind === 'map' ? new Map((scene.focus ? PARTS.get(scene.focus)! : []).map((p) => [p, 1])) : activation(scene.loads.map((l) => scene.kind === 'pose' ? { ...l, level: l.level * scene.effort } : l)), scene.kind === 'motion' && scene.stretch); });
	const motionKey = $derived(scene.kind === 'motion' ? scene.exercise.id : '');
	$effect(() => {
		if (!viewer) return;
		if (motionKey && scene.kind === 'motion') { viewer.setMotion(MOTIONS[scene.exercise.m], scene.exercise.g, true, kitOf(scene.exercise)); }
		else if (scene.kind === 'map' || scene.kind === 'groups') viewer.setMotion(null, null, scene.kind === 'map' ? !scene.focus : true);
	});
	let poseKey = '';
	$effect(() => {
		if (!viewer || scene.kind !== 'pose') { poseKey = ''; return; }
		if (poseKey !== scene.key) viewer.setMotion(null, null, false);
		viewer.setPose(scene.pose, scene.anchor, scene.y);
		if (poseKey !== scene.key) { poseKey = scene.key; viewer.fit(scene.cam); viewer.setPose(scene.pose, scene.anchor, scene.y); }
	});
	const focus = $derived(scene.kind === 'map' ? scene.focus : null);
	$effect(() => { if (viewer && focus) viewer.focus(PARTS.get(focus) ?? []); });
	$effect(() => {
		const m = stage.picked >= 0 ? muscleOf(stage.picked) : null;
		viewer?.select(focus ? PARTS.get(focus)! : m ? PARTS.get(m.id)! : stage.picked >= 0 ? [stage.picked] : []);
	});

	// Phân biệt click với kéo xoay
	let down = { x: 0, y: 0, n: 0 };
	const press = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, n: down.n + 1 }; hover.sid = -1; };
	const release = (e: PointerEvent) => {
		down.n = Math.max(0, down.n - 1);
		if (!viewer || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
		const sid = viewer.pick(e.clientX, e.clientY), m = sid >= 0 ? muscleOf(sid) : null;
		if (scene.kind === 'map' && m) { stage.picked = -1; goto(resolve('/co/[id]', { id: m.id })); }
		else stage.picked = sid;
	};
	let queued = false;
	const move = (e: PointerEvent) => {
		if (!viewer || coarse || e.buttons || queued) return;
		queued = true;
		const { clientX: x, clientY: y } = e;
		requestAnimationFrame(() => { queued = false; const r = host.getBoundingClientRect(); hover = { sid: viewer!.pick(x, y), x: x - r.left, y: y - r.top }; });
	};
	const layers = [['outer', 'Cơ nông'], ['deep', 'Cơ sâu'], ['bone', 'Xương']] as const;
</script>

<section class="stage" aria-label="Mô hình 3D cơ xương">
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class={["canvas", { hit: hover.sid >= 0 }]} bind:this={host} onpointerdown={press} onpointerup={release} onpointermove={move} onpointercancel={() => (down.n = 0)} onpointerleave={() => (hover.sid = -1)}></div>

	{#if status !== 'ready'}
		<div class="status" role="status">
			{#if status === 'loading'}Đang tải mô hình {Math.round(progress * 100)}%<progress value={progress}></progress>
			{:else}<p>Không dựng được hình 3D. Kiểm tra mạng và WebGL2 của trình duyệt rồi thử lại.</p><button onclick={() => (viewer ? load(viewer) : location.reload())}>Tải lại mô hình</button>{/if}
		</div>
	{/if}

	{#if hover.sid >= 0}{const n = $derived(nameOf(hover.sid))}<div class="tip" style:left="{hover.x}px" style:top="{hover.y}px">{n.vi}<span lang="en">{n.en}</span></div>{/if}

	<div class="views">
		<button onclick={() => viewer?.zoom(0.75)} aria-label="Phóng to">+</button>
		<button onclick={() => viewer?.zoom(1.33)} aria-label="Thu nhỏ">−</button>
		<button onclick={() => viewer?.turn(90)}>Xoay 90°</button>
		<button onclick={() => viewer?.fit()}>Toàn thân</button>
	</div>

	{#if picked}
		<div class="picked" aria-live="polite">
			<div><strong>{picked.vi}</strong><span lang="en">{picked.en}</span>{#if role}<span>{role}</span>{/if}</div>
			{#if picked.muscle}<a href={resolve('/co/[id]', { id: picked.muscle.id })}>Xem cơ này</a>{/if}
			<button onclick={() => (stage.picked = -1)} aria-label="Bỏ chọn">×</button>
		</div>
	{/if}

	<div class="bar">
		{#if motion}
			<div class="play">
				<button class="solid" onclick={() => (stage.playing = !stage.playing)}>{stage.playing ? 'Dừng' : 'Chạy'}</button>
				<input type="range" min="0" max="1" step="0.005" value={stage.progress} aria-label="Vị trí trong động tác" oninput={(e) => { stage.playing = false; viewer?.seek(+e.currentTarget.value); }} />
				<button onclick={() => (stage.speed = stage.speed === 1 ? 0.5 : stage.speed === 0.5 ? 0.25 : 1)} aria-label="Tốc độ {stage.speed} lần">{stage.speed}×</button>
			</div>
		{/if}
		<div class="layers">
			{#each layers as [k, label] (k)}<label><input type="checkbox" bind:checked={stage.layers[k]} />{label}</label>{/each}
			{#if scene.kind !== 'map'}
				<span class="key">{#if scene.kind === 'motion' && scene.stretch}<i class="o"></i>Đang giãn{:else if scene.kind === 'groups' && scene.rest}<i></i>Cần nghỉ <i class="s"></i>Sắp hồi phục{:else}<i></i>Cơ chính <i class="s"></i>Cơ phụ{/if}</span>
			{/if}
		</div>
	</div>
</section>

<style>
	.stage { position: relative; background: var(--stock); overflow: hidden; height: 100%; }
	.canvas { position: absolute; inset: 0; cursor: grab; touch-action: none; }
	.canvas.hit { cursor: pointer; }
	.canvas:active { cursor: grabbing; }
	.canvas :global(canvas) { display: block; }
	.status { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: .75rem; text-align: center; padding: 2rem; pointer-events: none; }
	.status button { pointer-events: auto; }
	.status p { max-width: 34ch; }
	progress { accent-color: var(--ink); width: 12rem; }
	.tip { position: absolute; translate: 14px -130%; background: var(--ink); color: var(--paper); padding: .2rem .55rem; font-weight: 600; white-space: nowrap; pointer-events: none; }
	.tip span { display: block; font-weight: 400; font-size: .9rem; }
	.views { position: absolute; top: .9rem; right: .9rem; display: flex; gap: .35rem; }
	.picked { position: absolute; top: .9rem; left: .9rem; max-width: min(24rem, calc(100% - 1.8rem)); display: flex; align-items: center; gap: .9rem; background: var(--paper); border: 2px solid var(--ink); padding: .55rem .5rem .55rem .85rem; }
	.picked span { display: block; font-size: .92rem; }
	.picked a { white-space: nowrap; font-weight: 600; }
	.picked button { border: 0; font-size: 1.3rem; padding: 0 .5rem; background: none; color: var(--ink); }
	.bar { position: absolute; left: .9rem; right: .9rem; bottom: .8rem; display: grid; gap: .55rem; pointer-events: none; }
	.bar > * { pointer-events: auto; }
	.play { display: flex; gap: .6rem; align-items: center; max-width: 34rem; }
	.play input { flex: 1; min-width: 0; }
	.play button { min-width: 4.2rem; }
	.layers { display: flex; flex-wrap: wrap; gap: .3rem 1.1rem; width: fit-content; background: var(--stock); padding: 0 .5rem; margin-left: -.5rem; }
	.layers label { display: flex; gap: .4rem; align-items: center; cursor: pointer; min-height: 1.75rem; }
	.key { display: flex; align-items: center; gap: .4rem; }
	i { width: 1rem; height: 1rem; background: var(--red); display: inline-block; }
	i.s { background: color-mix(in srgb, var(--red) 58%, #b7c4b4); margin-left: .5rem; }
	i.o { background: var(--ochre); }
	@media (max-width: 860px) {
		.views { flex-direction: column; align-items: stretch; top: .6rem; right: .6rem; }
		.views button { padding: .2rem .5rem; }
		.picked { top: .6rem; left: .6rem; max-width: calc(100% - 7.5rem); flex-wrap: wrap; gap: .2rem .8rem; }
	}
</style>
