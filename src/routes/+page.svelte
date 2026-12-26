<script lang="ts">
	import { resolve } from '$app/paths';
	import { GROUPS, GROUPS_EN, GROUP_IDS, MUSCLES } from '#lib/data/muscles.ts';
	import { headsOf, shortName } from '#lib/data/heads.ts';
	import { fold } from '#lib/data/exercises.ts';
	import { show } from '#lib/stage.svelte.ts';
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
	const sections = $derived([...GROUP_IDS.map((g) => ({ title: GROUPS[g] as string, en: GROUPS_EN[g], items: hits.filter((m) => m.group === g) })), { title: 'Nhóm khác', en: 'Other', items: hits.filter((m) => !m.group) }].filter((s) => s.items.length));
</script>

<svelte:head><title>Bản đồ cơ | Proven Reps</title><meta name="description" content="Bấm vào từng cơ trên hình 3D để biết tên, chỗ bám, tác dụng và bài tập." /></svelte:head>

<div class="stack">
	<h1>Bấm vào một cơ trên hình để biết nó làm gì</h1>
	<p class="note">Kéo để xoay, cuộn hoặc chụm tay để phóng to. Tắt lớp cơ nông để nhìn xuống cơ sâu và xương. <a href={resolve('/khop')}>Xem các khớp</a></p>
	<input type="search" bind:value={q} placeholder="Tìm cơ, ví dụ: xô, mông, biceps" aria-label="Tìm cơ" />
	{#each sections as s (s.title)}
		<section>
			<h2>{s.title}<small lang="en">{s.en}</small></h2>
			<ul>{#each s.items as m (m.id)}<li><a href={resolve('/co/[id]', { id: m.id })}>{m.vi}<span lang="en">{m.en}</span></a>{#if headsOf(m.id).some((h) => h.act)}<span class="sub">{headsOf(m.id).map(shortName).join(', ')}</span>{/if}</li>{/each}</ul>
		</section>
	{:else}
		<p>Không có cơ nào khớp “{q}”. Thử tên nhóm như “đùi” hoặc tên tiếng Anh như “chest”.</p>
	{/each}
</div>

<style>
	section { display: grid; grid-template-columns: 8.5rem 1fr; gap: .2rem 1rem; align-items: baseline; }
	h2 { font-size: 1.1rem; }
	small { display: block; font: 400 .95rem/1.3 var(--body, inherit); }
	li span { display: block; font-size: .92rem; font-weight: 400; }
	ul { display: grid; gap: .1rem; }
	li a { display: block; padding: .18rem 0; }
	@media (max-width: 420px) { section { grid-template-columns: 1fr; } }
</style>
