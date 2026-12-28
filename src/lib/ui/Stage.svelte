<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { Viewer } from '#lib/body/viewer.ts';
	import { mistakesOf, played, wrongPlayed } from '#lib/body/moves.ts';
	import { anglesOf, stepAt, stepsOf } from '#lib/body/steps.ts';
	import { jointMoves } from '#lib/data/analysis.ts';
	import { activation, muscleOf, nameOf, PARTS, partsOf, type Load } from '#lib/data/muscles.ts';
	import { STRUCTURES } from '#lib/body/structures.ts';
	import { stage } from '#lib/stage.svelte.ts';
	import { draft } from '#lib/workout.svelte.ts';

	let { asleep = false, compact = false }: { asleep?: boolean; compact?: boolean } = $props();
	let host: HTMLElement;
	let viewer = $state.raw<Viewer>();
	let progress = $state(0);
	let status = $state<'loading' | 'ready' | 'error'>('loading');
	let hover = $state({ sid: -1, x: 0, y: 0 });
	let coarse = false;

	const scene = $derived(stage.scene);
	const playedNow = $derived(scene.kind === 'motion' ? (scene.wrong !== undefined ? wrongPlayed(scene.exercise, scene.wrong) : played(scene.exercise)) : null);
	const motion = $derived(playedNow?.motion ?? null);
	const wrongMistake = $derived(scene.kind === 'motion' && scene.wrong !== undefined ? mistakesOf(scene.exercise)[scene.wrong] : null);
	const steps = $derived(motion ? stepsOf(motion) : []), angles = $derived(motion ? anglesOf(motion) : []);
	const step = $derived(stepAt(steps, stage.progress));
	/** Khớp nào đang làm gì ở mốc này */
	const doing = $derived.by(() => {
		const s = steps[step];
		if (!motion || !s?.pull) return '';
		const list = jointMoves(motion).slice(0, 3).map((j) => j.action.vi.toLowerCase()).join(', ');
		return !list ? '' : s.pull === 'up' ? `Phát lực: ${list}` : 'Hạ chậm: chính các cơ đó hãm lại';
	});
	let barH = $state(0), narrow = $state(false);
	$effect(() => { const q = matchMedia('(max-width: 860px)'), f = () => (narrow = q.matches); f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f); });
	const mini = $derived(compact && narrow && stage.mini);
	const go = (at: number) => { stage.playing = false; viewer?.stepTo(at, () => {}); };
	const loadList = $derived<Load[]>(scene.kind === 'map' ? [] : scene.loads);
	const picked = $derived(stage.picked >= 0 ? { ...nameOf(stage.picked), muscle: muscleOf(stage.picked) } : null);
	const role = $derived.by(() => {
		const l = loadList.find((x) => x.muscle === picked?.muscle);
		if (!picked || scene.kind === 'map') return '';
		if (scene.kind === 'groups' && scene.rest) return !l ? 'Đã nghỉ đủ, tập được' : l.level > 0.5 ? 'Mới tập, nên nghỉ thêm' : 'Sắp hồi phục';
		if (!l) return 'Không phải cơ chính hay phụ';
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
	$effect(() => {
		if (!viewer) return;
		viewer.controls.enabled = !mini;
		// Trong hình thu nhỏ, kéo trên hình phải cuộn được trang; OrbitControls đặt touch-action: none lên canvas con
		viewer.renderer.domElement.style.touchAction = mini ? 'pan-y' : 'none';
	});
	// Hình phải nằm lọt giữa hàng nút trên và cụm nút dưới. Luôn chừa sẵn chỗ cho dòng chữ hiện lúc dừng.
	$effect(() => { if (viewer) viewer.inset = !mini && motion && barH ? [narrow ? 48 : 62, untrack(() => barH + (stage.playing && steps.length ? 30 : 0)) + 2] : null; });
	$effect(() => { viewer?.setLayers({ ...stage.layers }); });
	const sex = $derived(stage.sex ?? draft.profile?.sex ?? 'm');
	$effect(() => { viewer?.setSex(sex); });
	$effect(() => { if (viewer && status === 'ready' && stage.layers.skin) viewer.loadBody(resolve('/') + 'model/', sex).catch(() => { stage.layers.skin = false; }); });
	$effect(() => { if (viewer) viewer.only = stage.alone; });
	$effect(() => { if (viewer) { viewer.playing = stage.playing; viewer.speed = stage.speed; } });
	$effect(() => { viewer?.setActivation(oneSide(scene.kind === 'map' ? new Map((scene.focus ? partsOf(scene.focus) : []).map((p) => [p, 1])) : activation(scene.loads.map((l) => scene.kind === 'pose' ? { ...l, heads: undefined, level: l.level * scene.effort } : l))), scene.kind === 'motion' && scene.stretch); });
	/** Chỉ một tay hay một chân làm việc thì không tô bên kia */
	const oneSide = (m: Map<number, number>) => { const side = scene.kind === 'pose' ? scene.side : undefined; return side ? new Map([...m].filter(([p]) => STRUCTURES[p].s === 'M' || STRUCTURES[p].s === side)) : m; };
	let shown = '', shownViewer: Viewer | undefined;
	$effect(() => {
		if (!viewer) return;
		if (scene.kind === 'motion') {
			const key = `${scene.exercise.id}:${scene.wrong ?? ''}`;
			if (key === shown && viewer === shownViewer) return;
			const prev = shown, v0 = shownViewer;
			shown = key; shownViewer = viewer;
			const own = scene.wrong !== undefined ? mistakesOf(scene.exercise)[scene.wrong] : null;
			const same = !!v0 && prev.startsWith(`${scene.exercise.id}:`);
			const prevCam = same && scene.wrong === undefined ? mistakesOf(scene.exercise)[Number(prev.slice(prev.indexOf(':') + 1))]?.cam : undefined;
			const refit = !same || own?.cam !== undefined || prevCam !== undefined;
			const { motion: m, gear, kit } = playedNow!;
			viewer.setMotion(m, gear, refit, kit);
		} else {
			shown = ''; shownViewer = undefined;
			if (scene.kind === 'map' || scene.kind === 'groups') viewer.setMotion(null, null, scene.kind === 'map' ? !scene.focus : true);
		}
	});
	let poseKey = '';
	$effect(() => {
		if (!viewer || scene.kind !== 'pose') { poseKey = ''; return; }
		if (scene.drag && poseKey === scene.key) return; // hình tự giữ tư thế trong lúc kéo
		if (poseKey !== scene.key) viewer.setMotion(null, null, false);
		viewer.setPose(scene.pose, scene.anchor, scene.y);
		if (poseKey !== scene.key) { poseKey = scene.key; viewer.fit(scene.cam); viewer.setPose(scene.pose, scene.anchor, scene.y); }
	});
	const focus = $derived(scene.kind === 'map' ? scene.focus : null);
	$effect(() => { if (viewer && focus) viewer.focus(partsOf(focus)); });
	$effect(() => { if (viewer && status === 'ready' && stage.aim >= 0) viewer.focus([stage.aim]); });
	$effect(() => {
		const m = stage.picked >= 0 ? muscleOf(stage.picked) : null;
		viewer?.select(focus ? partsOf(focus) : m ? PARTS.get(m.id)! : stage.picked >= 0 ? [stage.picked] : []);
	});

	// Phân biệt click với kéo xoay
	let down = { x: 0, y: 0, n: 0 };
	const free = $derived(scene.kind === 'pose' && !mini ? scene.drag : undefined);
	let hold = $state(false), next: [number, number] | null = null;
	/** Bắt trước điều khiển xoay: trúng người thì kéo người, trúng nền thì xoay hình */
	const seize = (e: PointerEvent) => { if (!free || !viewer || !e.isPrimary || e.button) return; if (viewer.grab(e.clientX, e.clientY, e.pointerType === 'touch')) { hold = true; free.start(); host.setPointerCapture(e.pointerId); } };
	const pull = (e: PointerEvent) => {
		if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4 && !next) return;
		const wait = !!next; next = [e.clientX, e.clientY]; if (wait) return;
		requestAnimationFrame(() => { const n = next; next = null; const p = hold && n && viewer?.drag(n[0], n[1], !!free?.both); if (p) free?.move(p); });
	};
	const letGo = () => { if (hold) { hold = false; next = null; viewer?.drop(); } };
	const press = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY, n: down.n + 1 }; hover.sid = -1; };
	const release = (e: PointerEvent) => {
		letGo();
		down.n = Math.max(0, down.n - 1);
		if (!viewer || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
		if (mini) { stage.mini = false; return; }
		const sid = viewer.pick(e.clientX, e.clientY), m = sid >= 0 ? muscleOf(sid) : null;
		if (scene.kind === 'map' && m) { stage.picked = -1; goto(resolve('/co/[id]', { id: m.id })); }
		else stage.picked = sid;
	};
	let queued = false;
	const move = (e: PointerEvent) => {
		if (hold) { pull(e); return; }
		if (!viewer || coarse || e.buttons || queued) return;
		queued = true;
		const { clientX: x, clientY: y } = e;
		requestAnimationFrame(() => { queued = false; const r = host.getBoundingClientRect(); hover = { sid: viewer!.pick(x, y), x: x - r.left, y: y - r.top }; });
	};
	const layers = [['skin', 'Da'], ['outer', 'Cơ nông'], ['deep', 'Cơ sâu'], ['joint', 'Dây chằng'], ['bone', 'Xương']] as const;
</script>

{#snippet lone()}<button class="lone" aria-pressed={stage.alone} onclick={() => (stage.alone = !stage.alone)}>Tách riêng</button>{/snippet}

<section class={["stage", { mini }]} aria-label="Mô hình 3D cơ xương">
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class={["canvas", { hit: hover.sid >= 0, free, hold }]} bind:this={host} onpointerdowncapture={seize} onpointerdown={press} onpointerup={release} onpointermove={move} onpointercancel={() => { down.n = 0; letGo(); }} onpointerleave={() => (hover.sid = -1)}></div>

	{#if status !== 'ready'}
		<div class="status" role="status">
			{#if status === 'loading'}Đang tải mô hình {Math.round(progress * 100)}%<progress value={progress}></progress>
			{:else}<p>Không dựng được hình 3D. Kiểm tra mạng và WebGL2 của trình duyệt rồi thử lại.</p><button onclick={() => (viewer ? load(viewer) : location.reload())}>Tải lại mô hình</button>{/if}
		</div>
	{/if}

	{#if mini}
		<button class="fold" onclick={() => { stage.mini = false; }}>Xem to</button>
	{/if}

	{#if !mini}
		{#if hover.sid >= 0}{const n = $derived(nameOf(hover.sid))}<div class="tip" style:left="{hover.x}px" style:top="{hover.y}px">{n.vi}<span lang="en">{n.en}</span></div>{/if}

		<div class={["views", { film: !!motion, compact: compact && narrow }]}>
			<button class="z" onclick={() => viewer?.zoom(0.75)} aria-label="Phóng to">+</button>
			<button class="z" onclick={() => viewer?.zoom(1.33)} aria-label="Thu nhỏ">−</button>
			{#if motion}{#each angles as a (a.vi)}<button onclick={() => viewer?.look(a.yaw, a.top)}>{a.vi}</button>{/each}
			{:else}<button onclick={() => viewer?.turn(90)}>Xoay 90°</button>{/if}
			<button class="z" onclick={() => viewer?.fit()}>Toàn thân</button>
			{#if focus}{@render lone()}{/if}
			{#if compact && narrow}<button class="shrink" onclick={() => { stage.mini = true; stage.picked = -1; }}>Thu nhỏ</button>{/if}
		</div>

		{#if picked}
			<div class="picked" aria-live="polite">
				<div><strong>{picked.vi}</strong><span lang="en">{picked.en}</span>{#if role}<span>{role}</span>{/if}</div>
				{#if picked.muscle}<a href={resolve('/co/[id]', { id: picked.muscle.id })}>Xem cơ này</a>{/if}
				{@render lone()}
				<button class="x" onclick={() => { stage.picked = -1; stage.alone = false; }} aria-label="Bỏ chọn">×</button>
			</div>
		{/if}

		<div class={["bar", { film: !!motion }]} bind:clientHeight={barH}>
			{#if wrongMistake}<p class="wrong">Sai: {wrongMistake.vi}</p>{/if}
			{#if motion}
				{#if steps.length}
					{#if !stage.playing}<p class={["doing", { brief: !doing }]}><span>{doing || steps[step]?.vi}</span></p>{/if}
					<div class="steps" role="group" aria-label="Dừng ở từng bước">{#each steps as s, i (s.vi)}<button aria-pressed={i === step} aria-label="{i + 1}. {s.vi}" onclick={() => go(s.at)}><b>{i + 1}</b>{#if !s.vi.startsWith('Nhịp')}<span>{s.vi}</span>{/if}</button>{/each}</div>
				{/if}
				<div class="play">
					<button class="solid" onclick={() => (stage.playing = !stage.playing)}>{stage.playing ? 'Dừng' : 'Chạy'}</button>
					<input type="range" min="0" max="1" step="0.005" value={stage.progress} aria-label="Vị trí trong động tác" oninput={(e) => { stage.playing = false; viewer?.seek(+e.currentTarget.value); }} />
					<button onclick={() => (stage.speed = stage.speed === 1 ? 0.5 : stage.speed === 0.5 ? 0.25 : 1)} aria-label="Tốc độ {stage.speed} lần">{stage.speed}×</button>
				</div>
			{/if}
			<div class="layers">
				{#each layers as [k, label] (k)}<label><input type="checkbox" bind:checked={stage.layers[k]} />{label}</label>{#if k === 'skin' && stage.layers.skin}<button class="sex" onclick={() => (stage.sex = sex === 'm' ? 'f' : 'm')}>{sex === 'm' ? 'Xem nữ' : 'Xem nam'}</button>{/if}{/each}
				{#if scene.kind !== 'map'}
					<span class="key">{#if scene.kind === 'motion' && scene.stretch}<i class="o"></i>Đang giãn{:else if scene.kind === 'groups' && scene.rest}<i></i>Cần nghỉ <i class="s"></i>Sắp hồi phục{:else}<i></i>Cơ chính <i class="s"></i>Cơ phụ{/if}</span>
				{/if}
			</div>
		</div>
	{/if}
</section>

<style>
	.stage { position: relative; background: var(--stock); overflow: hidden; height: 100%; }
	.canvas { position: absolute; inset: 0; cursor: grab; touch-action: none; }
	.stage.mini .canvas { touch-action: pan-y; cursor: pointer; }
	.fold { position: absolute; z-index: 2; top: .6rem; right: .6rem; min-height: 2.75rem; padding: .2rem .55rem; background: var(--paper); }
	.canvas.hit { cursor: pointer; }
	.canvas.free.hit { cursor: grab; }
	.canvas.free.hold { cursor: grabbing; }
	.canvas:active { cursor: grabbing; }
	.canvas :global(canvas) { display: block; }
	.status { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: .75rem; text-align: center; padding: 2rem; pointer-events: none; }
	.status button { pointer-events: auto; }
	.status p { max-width: 34ch; }
	progress { accent-color: var(--ink); width: 12rem; }
	.tip { position: absolute; translate: 14px -130%; background: var(--ink); color: var(--paper); padding: .2rem .55rem; font-weight: 600; white-space: nowrap; pointer-events: none; }
	.tip span { display: block; font-weight: 400; font-size: .9rem; }
	.views { position: absolute; top: .9rem; right: .9rem; display: flex; gap: .35rem; }
	/* opacity dưới 1: Chrome bỏ vẽ phần hình nằm sau khối đục, nhưng có lúc tính ngược chiều dọc nên mất nhầm chỗ khác */
	.picked { opacity: .999; position: absolute; top: .9rem; left: .9rem; max-width: min(24rem, calc(100% - 1.8rem)); display: flex; align-items: center; gap: .9rem; background: var(--paper); border: 2px solid var(--ink); padding: .55rem .5rem .55rem .85rem; }
	.picked span { display: block; font-size: .92rem; }
	.picked a { white-space: nowrap; font-weight: 600; }
	.lone[aria-pressed='true'] { background: var(--ink); color: var(--paper); }
	.picked .x { border: 0; font-size: 1.3rem; padding: 0 .5rem; background: none; color: var(--ink); }
	.bar { position: absolute; left: .9rem; right: .9rem; bottom: .8rem; display: grid; gap: .55rem; pointer-events: none; }
	.bar > * { pointer-events: auto; }
	.steps { display: flex; gap: .35rem; max-width: 34rem; }
	.steps button { flex: 1; min-width: 0; min-height: 2.75rem; padding: .2rem .3rem; display: flex; flex-wrap: wrap; gap: 0 .4rem; align-items: center; justify-content: center; line-height: 1.15; }
	.steps b { font: 400 1.15rem/1 var(--slab); }
	.steps button[aria-pressed='true'] { background: var(--ink); color: var(--paper); }
	.wrong { width: fit-content; max-width: 100%; color: var(--red-ink); background: var(--paper); border: 2px solid var(--red-ink); padding: .2rem .55rem; font-weight: 700; line-height: 1.25; }
	.doing { font-weight: 600; pointer-events: none; }
	.doing span { display: inline-block; max-width: 100%; background: var(--paper); padding: .25rem .6rem; }
	.brief { display: none; }
	.play { display: flex; gap: .6rem; align-items: center; max-width: 34rem; }
	.play input { flex: 1; min-width: 0; }
	.play button { min-width: 4.2rem; }
	.layers { display: flex; flex-wrap: wrap; gap: .3rem 1.1rem; width: fit-content; background: var(--stock); padding: 0 .5rem; margin-left: -.5rem; }
	.layers label { display: flex; gap: .4rem; align-items: center; cursor: pointer; min-height: 1.75rem; }
	.sex { min-height: 1.75rem; padding: 0 .5rem; }
	.key { display: flex; align-items: center; gap: .4rem; }
	i { width: 1rem; height: 1rem; background: var(--red); display: inline-block; }
	i.s { background: color-mix(in srgb, var(--red) 58%, #b7c4b4); margin-left: .5rem; }
	i.o { background: var(--ochre); }
	@media (max-width: 860px) {
		.views { flex-direction: column; align-items: stretch; top: .6rem; right: .6rem; }
		.views button { padding: .2rem .5rem; }
		/* Đang diễn bài: chụm ngón để phóng, nên chỉ giữ một hàng góc nhìn */
		.views.film { flex-direction: row; left: .6rem; }
		.views.film.compact button { font-size: clamp(.82rem, 3.4vw, .95rem); padding-inline: .1rem; }
		.views.film .shrink { min-height: 2.75rem; }
		.film .z { display: none; }
		.views.film button { flex: 1; padding-inline: .2rem; }
		.film ~ .picked { top: auto; bottom: 7.6rem; z-index: 1; right: .6rem; max-width: none; flex-wrap: wrap; gap: .1rem .5rem; padding: .3rem .3rem .4rem .6rem; line-height: 1.25; }
		/* Hai hàng: tên và nút ở trên, vai trò và đường dẫn ở dưới */
		.film ~ .picked > div { display: contents; }
		.film ~ .picked strong { flex: 1; min-width: 0; }
		.film ~ .picked span { order: 1; flex: 1 1 55%; min-width: 0; font-size: .88rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
		.film ~ .picked a { order: 2; padding-right: .5rem; }
		.film ~ .picked [lang='en'] { display: none; }
		.bar { gap: .35rem; bottom: .3rem; left: .6rem; right: .6rem; }
		/* Một hàng: Chạy, các mốc, tốc độ. Thanh trượt nằm riêng hàng dưới. */
		.bar.film { display: flex; flex-wrap: wrap; }
		.film .play, .film .steps { display: contents; }
		.film .play button { min-width: 3.4rem; min-height: 2.5rem; flex: 0 0 auto; padding-inline: .4rem; order: 1; }
		.film .steps button { order: 2; flex: 1 0 1.9rem; pointer-events: auto; }
		.film .play button:last-child { order: 3; min-width: 3rem; }
		.film .play input { order: 4; flex: 1 0 100%; height: 1.5rem; }
		.film .play > * { pointer-events: auto; }
		.layers { gap: .2rem .6rem; font-size: .92rem; padding: 0 .3rem; margin-left: -.3rem; }
		.layers label { gap: .25rem; white-space: nowrap; }
		.film .layers { order: 5; }
		.film .wrong { order: 0; flex: 1 0 100%; }
		.film .doing { order: 0; flex: 1 0 100%; min-width: 0; }
		.film .doing span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; vertical-align: top; }
		.steps span, .steps + .play ~ .layers .key { display: none; }
		.steps button { min-height: 2.5rem; }
		.brief { display: block; }
		.doing { font-size: .95rem; line-height: 1.3; }
		.doing span { padding: .1rem .5rem; }
		.picked { top: .6rem; left: .6rem; max-width: calc(100% - 7.5rem); flex-wrap: wrap; gap: .2rem .8rem; }
	}
</style>
