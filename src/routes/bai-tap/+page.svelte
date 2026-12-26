<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate, replaceState } from '$app/navigation';
	import { MOTIONS } from '#lib/body/motions.ts';
	import { CATEGORY, EQUIP, EXERCISES, KIND, LEVEL, search, type Exercise } from '#lib/data/exercises.ts';
	import { GROUPS, loads, type Group } from '#lib/data/muscles.ts';
	import { show } from '#lib/stage.svelte.ts';
	import ExerciseRow from '#lib/ui/ExerciseRow.svelte';

	let q = $state(''), group = $state(''), equip = $state(''), level = $state(''), cat = $state(''), kind = $state('');
	let limit = $state(40);
	let live = $state(false);
	const list = $derived(search({ q, group, equip, level, cat, kind }));
	const filters = { q: 'tim', nhom: 'nhom' };
	afterNavigate(() => {
		const u = new URL(location.href).searchParams;
		q = u.get(filters.q) ?? ''; group = u.get('nhom') ?? ''; equip = u.get('dungcu') ?? ''; level = u.get('trinhdo') ?? ''; cat = u.get('loai') ?? ''; kind = u.get('kieu') ?? '';
		live = true;
	});
	// Lưu bộ lọc vào địa chỉ để bấm Quay lại không mất
	const sync = () => {
		limit = 40;
		const u = new URLSearchParams(Object.entries({ tim: q, nhom: group, dungcu: equip, trinhdo: level, loai: cat, kieu: kind }).filter(([, v]) => v));
		if (live) replaceState(`${location.pathname}${u.size ? `?${u}` : ''}`, {});
	};
	const reset = () => { q = group = equip = level = cat = kind = ''; sync(); };
	const preview = (e: Exercise) => show({ kind: 'motion', exercise: e, loads: loads(e.p, e.s, MOTIONS[e.m]), stretch: !!MOTIONS[e.m].stretch || e.c === 'stretching' });
	onMount(() => show({ kind: 'groups', loads: [] }));
	$effect(() => { if (group) show({ kind: 'groups', loads: loads([group as Group], []) }); });
</script>

<svelte:head><title>Bài tập | Proven Reps</title><meta name="description" content="{EXERCISES.length} bài tập có hướng dẫn tiếng Việt và hình 3D tô cơ hoạt động." /></svelte:head>

{#snippet pick(label: string, get: () => string, set: (v: string) => void, opts: Record<string, string>)}
	<label>{label}<select value={get()} onchange={(e) => { set(e.currentTarget.value); sync(); }}><option value="">Tất cả</option>{#each Object.entries(opts) as [k, v] (k)}<option value={k}>{v}</option>{/each}</select></label>
{/snippet}

<div class="stack">
	<h1>{EXERCISES.length} bài tập, xem cơ nào làm việc</h1>
	<div class="filters">
		<input type="search" bind:value={q} oninput={sync} placeholder="Tìm bài, ví dụ: đẩy ngực, squat" aria-label="Tìm bài tập" />
		{@render pick('Nhóm cơ', () => group, (v) => (group = v), GROUPS)}
		{@render pick('Kiểu bài', () => kind, (v) => (kind = v), KIND)}
		{@render pick('Dụng cụ', () => equip, (v) => (equip = v), EQUIP)}
		{@render pick('Trình độ', () => level, (v) => (level = v), LEVEL)}
		{@render pick('Loại', () => cat, (v) => (cat = v), CATEGORY)}
	</div>
	<div>
		<p class="count" role="status">{list.length} bài phù hợp</p>
		{#each list.slice(0, limit) as e (e.id)}<ExerciseRow {e} onpreview={preview} />{:else}<p>Bộ lọc này không có bài nào.</p><button onclick={reset}>Xoá bộ lọc</button>{/each}
		{#if list.length > limit}<button class="more" onclick={() => (limit += 60)}>Xem thêm {Math.min(60, list.length - limit)} bài</button>{/if}
	</div>
</div>

<style>
	.filters { display: grid; grid-template-columns: 1fr 1fr; gap: .7rem; }
	.filters input { grid-column: 1 / -1; }
	label { font-weight: 600; display: grid; gap: .15rem; }
	select { font-weight: 400; }
	.count { font-weight: 700; margin-bottom: .4rem; }
	.more { margin-top: .8rem; width: 100%; }
</style>
