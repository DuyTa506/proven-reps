<script lang="ts">
	import { resolve } from '$app/paths';
	import { GROUPS, GROUPS_EN, GROUP_IDS, MUSCLES } from '#lib/data/muscles.ts';
	import { HEADS, headsOf, shortName } from '#lib/data/heads.ts';
	import { BONES } from '#lib/body/own/skeleton.ts';
	import { STRUCTURES } from '#lib/body/structures.ts';
	import { fold } from '#lib/data/exercises.ts';
	import { show, stage } from '#lib/stage.svelte.ts';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { draft } from '#lib/workout.svelte.ts';
	const SEEN = 'pr.seen';
	onMount(() => {
		show({ kind: 'map', focus: null });
		// Lần đầu mở app thì vào phần hỏi; đã chọn "chỉ xem hình" hoặc đã có dữ liệu thì thôi
		const view = new URLSearchParams(location.search).has('xem');
		try { if (view) localStorage.setItem(SEEN, '1'); if (view || localStorage.getItem(SEEN)) return; } catch { return; }
		if (!draft.profile && !draft.history.length) goto(resolve('/bat-dau'), { replaceState: true });
	});
	let q = $state('');
	const hits = $derived(MUSCLES.filter((m) => fold(`${m.vi} ${m.en} ${m.la} ${headsOf(m.id).map((h) => `${h.vi} ${h.en}`).join(' ')} ${m.group ? `${GROUPS[m.group]} ${GROUPS_EN[m.group]}` : ''}`).includes(fold(q.trim()))));
	const sections = $derived([...GROUP_IDS.map((g) => ({ title: GROUPS[g] as string, en: GROUPS_EN[g], items: hits.filter((m) => m.group === g) })), { title: 'Nhóm khác', en: 'Other', items: hits.filter((m) => !m.group && !m.tie) }, { title: 'Dây chằng, sụn, gân', en: 'Ligaments, cartilage, tendon', items: hits.filter((m) => m.tie) }].filter((s) => s.items.length));
	/** Gõ từ hai chữ thì chỉ thẳng tới từng phần nhỏ và từng xương */
	const key = $derived(fold(q.trim())), deep = $derived(key.length > 1);
	const parts = $derived(deep ? HEADS.filter((h) => fold(`${h.vi} ${h.en} ${h.la ?? ''}`).includes(key)).slice(0, 8) : []);
	const bones = $derived(deep ? BONES.filter(([, vi, en]) => fold(`${vi} ${en}`).includes(key)).slice(0, 8) : []);
	const pickBone = (id: string) => { stage.picked = stage.aim = STRUCTURES.findIndex((s) => s.l === 0 && s.id === id); };
</script>

<svelte:head><title>Bản đồ cơ | Proven Reps</title><meta name="description" content="Bấm vào từng cơ trên hình 3D để biết tên, chỗ bám, tác dụng và bài tập." /></svelte:head>

<div class="stack">
	<h1>Bấm vào một cơ trên hình để biết nó làm gì</h1>
	<p class="note">Kéo để xoay, cuộn hoặc chụm tay để phóng to. Tắt lớp cơ nông để nhìn xuống cơ sâu và xương. <a href={resolve('/khop')}>Xem các khớp</a></p>
	<input type="search" bind:value={q} placeholder="Tìm cơ, xương, dây chằng" aria-label="Tìm cơ, xương, dây chằng" />
	{#if parts.length}
		<section>
			<h2>Từng phần<small lang="en">Parts</small></h2>
			<ul>{#each parts as h (h.id)}<li><a href="{resolve('/co/[id]', { id: h.muscle })}#{h.id}">{h.vi}<span lang="en">{h.en}</span></a></li>{/each}</ul>
		</section>
	{/if}
	{#if bones.length}
		<section>
			<h2>Xương<small lang="en">Bones</small></h2>
			<ul>{#each bones as [id, vi, en] (id)}<li><button class="bone" onclick={() => pickBone(id)}>{vi}<span lang="en">{en}</span></button></li>{/each}</ul>
		</section>
	{/if}
	{#each sections as s (s.title)}
		<section>
			<h2>{s.title}<small lang="en">{s.en}</small></h2>
			<ul>{#each s.items as m (m.id)}<li><a href={resolve('/co/[id]', { id: m.id })}>{m.vi}<span lang="en">{m.en}</span></a>{#if headsOf(m.id).some((h) => h.act)}<span class="sub">{headsOf(m.id).map(shortName).join(', ')}</span>{/if}</li>{/each}</ul>
		</section>
	{:else}
		{#if !parts.length && !bones.length}<p>Không có tên nào khớp “{q}”. Thử tên nhóm như “đùi” hoặc tên tiếng Anh như “chest”.</p>{/if}
	{/each}
</div>

<style>
	section { display: grid; grid-template-columns: 8.5rem 1fr; gap: .2rem 1rem; align-items: baseline; }
	h2 { font-size: 1.1rem; }
	small { display: block; font: 400 .95rem/1.3 var(--body, inherit); }
	li span { display: block; font-size: .92rem; font-weight: 400; }
	ul { display: grid; gap: .1rem; }
	.bone { border: 0; background: none; text-align: left; min-height: 0; font-weight: 600; text-decoration: underline; text-underline-offset: .2em; }
	li a, .bone { display: block; padding: .18rem 0; }
	@media (max-width: 420px) { section { grid-template-columns: 1fr; } }
</style>
