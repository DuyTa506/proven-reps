<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { EXERCISES } from '#lib/data/exercises.ts';
	import { actionsOf } from '#lib/data/joints.ts';
	import { familyOf, headsOf, shortName, STUDIES } from '#lib/data/heads.ts';
	import { GROUPS, MUSCLE } from '#lib/data/muscles.ts';
	import { show } from '#lib/stage.svelte.ts';
	import ExerciseRow from '#lib/ui/ExerciseRow.svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const m = $derived(MUSCLE.get(data.id)!);
	const acts = $derived(actionsOf(m.id));
	const all = $derived(m.group ? EXERCISES.filter((e) => e.p.includes(m.group!)) : []);
	const top = $derived([...all.filter((e) => e.c === 'strength' && e.l === 'beginner'), ...all].filter((e, i, a) => a.indexOf(e) === i).slice(0, 6));
	const heads = $derived(headsOf(data.id)), family = $derived(familyOf(data.id));
	let open = $state<string | null>(null);
	// Tới từ ô tìm kiếm thì mở sẵn đúng phần, ví dụ /co/day-chang-goi#acl
	$effect(() => { const h = page.url.hash.slice(1); open = headsOf(data.id).some((x) => x.id === h) ? h : null; });
	$effect(() => show({ kind: 'map', focus: open ?? data.id }));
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
	{#if heads.length}
		<section><h2>{heads.length} phần{m.tie ? '' : ' của cơ này'}</h2>
			<p class="note">Bấm tên để tô riêng phần đó trên hình.</p>
			<ul class="heads">
				{#each heads as h (h.id)}
					<li>
						<button aria-pressed={open === h.id} onclick={() => (open = open === h.id ? null : h.id)}>{shortName(h)}</button>
						<p lang="en" class="note">{h.en}{#if h.la}, <em lang="la">{h.la}</em>{/if}</p>
						{#if h.act}<p>{h.act}</p>{/if}
						{#if h.when}<p><b>Ăn nhiều khi:</b> {h.when} {#if h.src}<a href={STUDIES[h.src].url}>{STUDIES[h.src].by}</a>{:else}<span class="note">Suy từ chỗ bám và hướng thớ cơ.</span>{/if}</p>{/if}
						{#if h.zone}<p class="note">Danh pháp giải phẫu không tách phần này; ở đây chia theo chức năng.</p>{/if}
						{#if h.when && m.group}<a href="{resolve('/bai-tap')}?nhom={encodeURIComponent(m.group)}&phan={h.id}">Bài ăn vào phần này</a>{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}
	{#if family}
		<section><h2>{family.vi}</h2>
			<p>{family.note}</p>
			<ul class="acts">{#each family.members as id (id)}<li>{#if id === m.id}<b>{m.vi}</b>{:else}<a href={resolve('/co/[id]', { id })}>{MUSCLE.get(id)!.vi}</a>{/if}</li>{/each}</ul>
		</section>
	{/if}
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
	.heads { display: grid; gap: 1.2rem; margin-top: .6rem; }
	.heads li { display: grid; gap: .2rem; justify-items: start; max-width: 62ch; }
	.button { margin-top: .8rem; }
</style>
