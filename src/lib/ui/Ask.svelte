<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { pickFaq, type Faq, type Place } from '#lib/data/faq.ts';
	let { place }: { place: Place } = $props();
	let item = $state<Faq>();
	onMount(() => { item = pickFaq(place); });
</script>

{#if item}
	<section class="ask" aria-label="Hỏi nhanh">
		<details>
			<summary>{item.q}</summary>
			<p>{item.a}</p>
			{#if item.more}<p class="more">{item.more}</p>{/if}
			<ul class="refs">{#each item.refs as r (r.url)}<li><a href={r.url} rel="noreferrer">{r.vi}</a></li>{/each}</ul>
		</details>
		<a class="all" href={resolve('/hoi-dap')}>Xem các câu khác</a>
	</section>
{/if}

<style>
	.ask { border-top: 1px solid var(--stock); padding-top: .2rem; max-width: 62ch; font-size: .95rem; overflow-wrap: break-word; }
	summary { cursor: pointer; min-height: 2.75rem; padding: .55rem 0; font-weight: 600; line-height: 1.35; }
	p { margin: .1rem 0 .55rem; }
	.more { padding-left: .65rem; border-left: 3px solid var(--stock); }
	.refs { display: flex; flex-wrap: wrap; gap: .1rem 1rem; font-size: .9rem; margin-bottom: .2rem; }
	.all { display: inline-flex; align-items: center; min-height: 2.75rem; font-size: .92rem; }
</style>
