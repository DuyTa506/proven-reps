<script lang="ts">
	import { onMount } from 'svelte';
	import { fold } from '#lib/data/exercises.ts';
	import { FAQ, TOPICS } from '#lib/data/faq.ts';

	let q = $state('');
	const words = $derived(fold(q).split(/\s+/).filter(Boolean));
	const found = $derived(words.length ? FAQ.filter((x) => {
		const hay = fold(`${x.q} ${x.a} ${x.more ?? ''} ${x.topic}`);
		return words.every((w) => hay.includes(w));
	}) : FAQ);
	const groups = $derived(TOPICS.map((topic) => ({ topic, items: found.filter((x) => x.topic === topic) })).filter((g) => g.items.length));

	/** Mở câu hỏi khi vào bằng đường dẫn có #id */
	const open = () => {
		const id = decodeURIComponent(location.hash.slice(1));
		if (!id) return;
		const el = document.getElementById(id);
		if (el instanceof HTMLDetailsElement) {
			el.open = true;
			el.scrollIntoView({ block: 'start' });
		}
	};
	onMount(() => {
		open();
		addEventListener('hashchange', open);
		return () => removeEventListener('hashchange', open);
	});
</script>

<svelte:head><title>Hỏi nhanh | Proven Reps</title><meta name="description" content="Trả lời ngắn các câu hay hỏi về tập luyện và ăn uống, có nguồn đọc thêm." /></svelte:head>

<article class="stack">
	<h1>Hỏi nhanh</h1>
	<p class="note">Câu trả lời ngắn cho những điều hay hỏi về tập và ăn uống, kèm nguồn để bạn đọc thêm.</p>
	<div class="find">
		<label for="faq-q">Tìm câu hỏi</label>
		<input id="faq-q" type="search" bind:value={q} placeholder="gõ không dấu, ví dụ: whey, dau co" autocomplete="off" />
		{#if q}<button type="button" onclick={() => (q = '')}>Xoá tìm kiếm</button>{/if}
	</div>
	{#if !groups.length}
		<p>Không tìm thấy câu hỏi nào khớp. Bạn thử từ ngắn hơn xem.</p>
	{:else}
		{#each groups as g, i (g.topic)}
			<section class="topic" aria-labelledby={`topic-${i}`}>
				<h2 id={`topic-${i}`}>{g.topic}</h2>
				{#each g.items as x (x.id)}
					<details id={x.id}>
						<summary>{x.q}</summary>
						<p>{x.a}</p>
						{#if x.more}<p class="more">{x.more}</p>{/if}
						<ul class="refs" aria-label="Nguồn">{#each x.refs as r (r.url)}<li><a href={r.url} rel="noreferrer">{r.vi}</a></li>{/each}</ul>
					</details>
				{/each}
			</section>
		{/each}
	{/if}
</article>

<style>
	.find { display: flex; flex-wrap: wrap; align-items: end; gap: .5rem .8rem; }
	.find label { flex: 1 0 100%; font-weight: 600; }
	.find input { flex: 1 1 16rem; width: auto; min-width: 0; min-height: 2.75rem; }
	.find button { min-height: 2.75rem; }
	.topic { min-width: 0; display: grid; gap: .15rem; }
	.topic h2 { margin-bottom: .5rem; }
	details { min-width: 0; border-bottom: 1px solid var(--stock); }
	details:first-of-type { border-top: 1px solid var(--stock); }
	summary { cursor: pointer; min-height: 2.75rem; padding: .7rem 0; font-weight: 600; line-height: 1.35; overflow-wrap: break-word; }
	details p { margin: .1rem 0 .6rem; max-width: 66ch; }
	.more { padding-left: .7rem; border-left: 3px solid var(--stock); font-size: .95rem; }
	.refs { display: flex; flex-wrap: wrap; gap: .1rem 1rem; font-size: .92rem; padding-bottom: .55rem; overflow-wrap: anywhere; }
</style>
