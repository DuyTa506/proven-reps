<script lang="ts">
	import { resolve } from '$app/paths';
	import { EXERCISES } from '#lib/data/exercises.ts';
	import { actionsOf } from '#lib/data/joints.ts';
	import { GROUPS, MUSCLE } from '#lib/data/muscles.ts';
	import { show } from '#lib/stage.svelte.ts';
	import ExerciseRow from '#lib/ui/ExerciseRow.svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const m = $derived(MUSCLE.get(data.id)!);
	const acts = $derived(actionsOf(m.id));
	const all = $derived(m.group ? EXERCISES.filter((e) => e.p.includes(m.group!)) : []);
	const top = $derived([...all.filter((e) => e.c === 'strength' && e.l === 'beginner'), ...all].filter((e, i, a) => a.indexOf(e) === i).slice(0, 6));
	$effect(() => show({ kind: 'map', focus: data.id }));
</script>

<svelte:head><title>{m.vi} | Proven Reps</title><meta name="description" content={m.act} /></svelte:head>

<article class="stack">
	<div>
		<a href={resolve('/')}>Tất cả các cơ</a>
		<h1>{m.vi}</h1>
		<p lang="en">{m.en}</p>
		{#if m.la !== m.en}<p class="note" lang="la"><em>{m.la}</em></p>{/if}
	</div>
	<p class="act">{m.act}</p>
	<dl><dt>Bám từ</dt><dd>{m.o}</dd><dt>Bám tới</dt><dd>{m.i}</dd></dl>
	{#if acts.length}
		<section><h2>Hoạt động khi</h2>
			<ul class="acts">{#each acts as a (a.id)}<li><a href="{resolve('/khop')}#{a.id}">{a.vi}</a>{a.prime.includes(m.id) ? ', là cơ chính' : ', hỗ trợ'}</li>{/each}</ul>
		</section>
	{/if}
	{#if m.group}
		<section><h2>Bài tập cho nhóm {GROUPS[m.group].toLowerCase()}</h2>
			{#each top as e (e.id)}<ExerciseRow {e} />{/each}
			<a class="button solid" href="{resolve('/bai-tap')}?nhom={encodeURIComponent(m.group)}">Xem cả {all.length} bài</a>
		</section>
	{/if}
</article>

<style>
	h1 { margin-top: .5rem; }
	.act { font-size: 1.3rem; line-height: 1.42; max-width: 42ch; }
	dl { display: grid; grid-template-columns: 5rem 1fr; gap: .4rem 1rem; }
	dt { font-weight: 700; }
	h2 { margin-bottom: .5rem; }
	.acts { display: grid; gap: .25rem; }
	.button { margin-top: .8rem; }
</style>
