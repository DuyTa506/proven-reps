<script lang="ts">
	import { resolve } from '$app/paths';
	import { mistakesOf, motionOf } from '#lib/body/moves.ts';
	import { BY_ID, EQUIP, EXERCISES, LEVEL, CATEGORY } from '#lib/data/exercises.ts';
	import { shortName } from '#lib/data/heads.ts';
	import { GROUPS, loads } from '#lib/data/muscles.ts';
	import { show, stage } from '#lib/stage.svelte.ts';
	import { jointMoves } from '#lib/data/analysis.ts';
	import { draft } from '#lib/workout.svelte.ts';
	import ExerciseRow from '#lib/ui/ExerciseRow.svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const e = $derived(BY_ID.get(data.id)!), motion = $derived(motionOf(e));
	const wrongs = $derived(mistakesOf(e));
	const list = $derived(loads(e.p, e.s, motion));
	const stretch = $derived(!!motion.stretch || e.c === 'stretching');
	const moves = $derived(jointMoves(motion));
	let english = $state(false);
	let broken = $state(false);
	let wrong = $state<number | undefined>(undefined);
	const steps = $derived(english || !data.steps ? data.en : data.steps);
	const similar = $derived(EXERCISES.filter((x) => x.id !== e.id && x.p[0] === e.p[0] && x.m === e.m).slice(0, 5));
	const added = $derived(draft.items.some((i) => i.id === e.id));
	const live = $derived(stage.scene.kind === 'motion' ? stage.effort : 0);
	$effect(() => { broken = false; stage.playing = true; wrong = undefined; show({ kind: 'motion', exercise: e, loads: list, stretch }); });
	const setWrong = (i: number | undefined) => {
		wrong = i;
		if (stage.scene.kind === 'motion' && stage.scene.exercise.id === e.id) stage.scene = { ...stage.scene, wrong: i };
	};
	const IMG = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';
</script>

<svelte:head><title>{e.vi} | Proven Reps</title><meta name="description" content="{e.vi} ({e.en}): cách tập và cơ hoạt động." /></svelte:head>

<article class="stack">
	<div>
		<a href={resolve('/bai-tap')}>Tất cả bài tập</a>
		<h1>{e.vi}</h1>
		<p lang="en">{e.en}</p>
	</div>
	<dl>
		<div><dt>Dụng cụ</dt><dd>{EQUIP[e.q]}</dd></div><div><dt>Trình độ</dt><dd>{LEVEL[e.l]}</dd></div><div><dt>Loại</dt><dd>{CATEGORY[e.c]}</dd></div>
	</dl>
	<div>{#if draft.active}<a class="button solid" href={resolve('/buoi-tap')}>Về buổi đang tập</a>{/if}{#if !draft.locked(e.id)}<button class={{ solid: !added && !draft.active }} onclick={() => draft.toggle(e.id)}>{added ? 'Bỏ khỏi buổi tập' : 'Thêm vào buổi tập'}</button>{/if}</div>

	{#if wrongs.length}
		<section>
			<h2>Lỗi hay gặp</h2>
			<div class="mistakes" role="group" aria-label="Chọn dáng đúng hay sai">
				<button aria-pressed={wrong === undefined} onclick={() => setWrong(undefined)}>Đúng</button>
				{#each wrongs as w, i (w.vi)}<button aria-pressed={wrong === i} onclick={() => setWrong(i)}>{wrongs.length === 1 ? 'Sai' : `Sai ${i + 1}`}</button>{/each}
			</div>
			{#if wrong !== undefined}
				{@const w = wrongs[wrong]}
				<div class="wrongnote">
					<p><strong>{w.vi}</strong></p>
					<p>{w.why}</p>
					<p>Sửa: {w.fix}</p>
				</div>
			{/if}
		</section>
	{/if}

	<section>
		<h2>{stretch ? 'Cơ được giãn' : 'Cơ hoạt động'}</h2>
		<ul class={["loads", { stretch }]}>
			{#each list as l (l.muscle.id)}
				<li><a href={resolve('/co/[id]', { id: l.muscle.id })}>{l.muscle.vi}</a><span class="track"><span style:transform="scaleX({l.level * live})"></span></span><span class="role">{l.level > 0.55 ? 'Chính' : 'Phụ'}</span></li>
				{#each l.heads ?? [] as h (h.head.id)}<li class="sub"><span>{shortName(h.head)}</span><span class="track"><span style:transform="scaleX({h.level * live})"></span></span><span class="role">{h.level >= 0.9 * l.level && h.level > 0.55 ? 'Chính' : 'Phụ'}</span></li>{/each}
			{/each}
		</ul>
		<p class="note">Thanh chạy theo từng pha của động tác. Mức này suy từ vai trò của cơ và khớp chuyển động, không phải số đo điện cơ.</p>
	</section>

	{#if moves.length}
		<section>
			<h2>{stretch ? 'Khớp di chuyển' : 'Khớp di chuyển ở pha gắng sức'}</h2>
			<ul class="moves">
				{#each moves as j (j.action.id)}<li><a href="{resolve('/khop')}#{j.action.id}">{j.action.vi}</a><span>{Math.abs(j.to - j.from)}°</span></li>{/each}
			</ul>
			<p class="note">{stretch ? 'Biên độ' : 'Pha hạ đi ngược lại, chính các cơ đó vẫn làm việc để hãm tải. Biên độ'} đo trên mẫu “{motion.vi.toLowerCase()}”, người thật có thể khác. Bấm vào tên để tập riêng cử động đó trên hình.</p>
		</section>
	{/if}

	<section>
		<h2>Cách tập</h2>
		{#if data.emphasis}<p class="emph">{data.emphasis}</p>{/if}
		<ol lang={english ? 'en' : 'vi'}>{#each steps as s, i (i)}<li>{s}</li>{/each}</ol>
		{#if data.steps}<button onclick={() => (english = !english)}>{english ? 'Đọc bản tiếng Việt' : 'Đọc bản gốc tiếng Anh'}</button>{/if}
	</section>

	{#if data.open}
		<section>
			<h2>Ảnh chụp</h2>
			<div class="photos one"><img src={`${resolve("/")}${data.open.src}`} alt={data.open.what} loading="lazy" /></div>
			<p class="note">{data.open.what}. Ảnh: {data.open.by}, <a href={data.open.page}>Wikimedia Commons</a>, {data.open.license}.</p>
		</section>
	{:else if data.images.length && !broken}
		{@const like = data.like ? BY_ID.get(data.like) : null}
		<section>
			<h2>{like ? 'Ảnh bài gần giống' : 'Ảnh chụp'}</h2>
			<div class="photos">{#each data.images as src, i (src)}<img src={IMG + src} alt="{(like ?? e).vi}, {i ? 'cuối' : 'đầu'} động tác" loading="lazy" onerror={() => (broken = true)} />{/each}</div>
			{#if like}<p class="note">Chưa có ảnh thật của bài này. Đây là <a href={resolve('/bai-tap/[id]', { id: like.id })}>{like.vi}</a>, tư thế gần giống; làm theo hình 3D và phần hướng dẫn.</p>{/if}
			{#if !motion.own}<p class="note">Hình 3D diễn mẫu “{motion.vi.toLowerCase()}” chung cho các bài cùng kiểu.</p>{/if}
		</section>
	{/if}
	{#if similar.length}<section><h2>Bài tương tự</h2>{#each similar as x (x.id)}<ExerciseRow e={x} />{/each}</section>{/if}
</article>

<style>
	h1 { margin-top: .5rem; }
	.emph { margin-bottom: .7rem; max-width: 62ch; }
	h2 { margin-bottom: .6rem; }
	dl { display: flex; flex-wrap: wrap; gap: .5rem 2rem; }
	dt { font-size: .95rem; }
	dd { font-weight: 700; }
	.loads { display: grid; gap: .3rem; margin-bottom: .6rem; }
	.loads li { display: grid; grid-template-columns: minmax(0, 13rem) 1fr 3.2rem; gap: .8rem; align-items: center; }
	.sub { font-size: .95rem; }
	.sub > span:first-child { padding-left: 1.2rem; }
	.sub .track { height: .45rem; }
	.track { height: .8rem; background: var(--stock); overflow: hidden; }
	.track span { display: block; height: 100%; background: var(--red); transform-origin: left; }
	.stretch .track span { background: var(--ochre); }
	.moves { margin-bottom: .6rem; max-width: 24rem; }
	.moves li { display: flex; justify-content: space-between; align-items: baseline; padding: .15rem 0; }
	.moves span { font: 400 1.15rem/1.4 var(--slab); }
	.role { font-weight: 600; }
	ol { counter-reset: s; display: grid; gap: .75rem; max-width: 62ch; margin-bottom: 1rem; }
	ol li { counter-increment: s; display: grid; grid-template-columns: 2rem 1fr; }
	ol li::before { content: counter(s); font: 400 1.25rem/1.2 var(--slab); }
	.mistakes { display: flex; flex-wrap: wrap; gap: .4rem; }
	.mistakes button { min-height: 2.75rem; min-width: 4.5rem; }
	.mistakes button[aria-pressed='true'] { background: var(--ink); color: var(--paper); }
	.wrongnote { display: grid; gap: .25rem; margin-top: .7rem; max-width: 62ch; }
	.wrongnote strong { color: var(--red-ink); }
	.wrongnote p:last-child { font-weight: 600; }
	.photos { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; margin-bottom: .6rem; background: var(--stock); }
	.one { grid-template-columns: 1fr; max-width: 32rem; }
	img { width: 100%; aspect-ratio: 3 / 2; object-fit: cover; filter: grayscale(1) contrast(1.15); mix-blend-mode: multiply; display: block; }
</style>
