<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate, replaceState } from '$app/navigation';
	import { motionOf } from '#lib/body/moves.ts';
	import { CATEGORY, EQUIP, EXERCISES, KIND, LEVEL, search, type Exercise } from '#lib/data/exercises.ts';
	import { GROUPS, levelOf, loads, partsOf, pickable, type Group } from '#lib/data/muscles.ts';
	import { HEAD, STUDIES } from '#lib/data/heads.ts';
	import { show } from '#lib/stage.svelte.ts';
	import ExerciseRow from '#lib/ui/ExerciseRow.svelte';

	let q = $state(''), group = $state(''), part = $state(''), equip = $state(''), level = $state(''), cat = $state(''), kind = $state('');
	let limit = $state(40);
	let live = $state(false);
	/** Bài có dùng phần này làm cơ chính không; đầu cơ thì phải là đầu làm nhiều nhất */
	const inPart = (e: Exercise, id: string) => { const m = motionOf(e); return !m.stretch && e.c !== 'stretching' && levelOf(loads(e.p, e.s, m), id) >= (HEAD.has(id) ? 0.9 : id === 'ngang-bung' ? 0.4 : 0.55); };
	const list = $derived(search({ q, group, equip, level, cat, kind }).filter((e) => !part || inPart(e, part)));
	const parts = $derived(group ? pickable(group as Group).map((x) => ({ ...x, n: search({ group }).filter((e) => inPart(e, x.id)).length })).filter((x) => x.n) : []);
	const head = $derived(HEAD.get(part));
	const filters = { q: 'tim', nhom: 'nhom' };
	afterNavigate(() => {
		const u = new URL(location.href).searchParams;
		q = u.get(filters.q) ?? ''; group = u.get('nhom') ?? ''; part = u.get('phan') ?? ''; equip = u.get('dungcu') ?? ''; level = u.get('trinhdo') ?? ''; cat = u.get('loai') ?? ''; kind = u.get('kieu') ?? '';
		live = true;
	});
	// Lưu bộ lọc vào địa chỉ để bấm Quay lại không mất
	const sync = () => {
		limit = 40;
		const u = new URLSearchParams(Object.entries({ tim: q, nhom: group, phan: part, dungcu: equip, trinhdo: level, loai: cat, kieu: kind }).filter(([, v]) => v));
		if (live) replaceState(`${location.pathname}${u.size ? `?${u}` : ''}`, {});
	};
	const reset = () => { q = group = part = equip = level = cat = kind = ''; sync(); };
	const preview = (e: Exercise) => show({ kind: 'motion', exercise: e, loads: loads(e.p, e.s, motionOf(e)), stretch: !!motionOf(e).stretch || e.c === 'stretching' });
	onMount(() => show({ kind: 'groups', loads: [] }));
	$effect(() => { if (part && partsOf(part).length) show({ kind: 'map', focus: part }); else if (group) show({ kind: 'groups', loads: loads([group as Group], []) }); });
</script>

<svelte:head><title>Bài tập | Proven Reps</title><meta name="description" content="{EXERCISES.length} bài tập có hướng dẫn tiếng Việt và hình 3D tô cơ hoạt động." /></svelte:head>

{#snippet pick(label: string, get: () => string, set: (v: string) => void, opts: Record<string, string>)}
	<label>{label}<select value={get()} onchange={(e) => { set(e.currentTarget.value); sync(); }}><option value="">Tất cả</option>{#each Object.entries(opts) as [k, v] (k)}<option value={k}>{v}</option>{/each}</select></label>
{/snippet}

<div class="stack">
	<h1>{EXERCISES.length} bài tập, xem cơ nào làm việc</h1>
	<div class="filters">
		<input type="search" bind:value={q} oninput={sync} placeholder="Tìm bài, ví dụ: đẩy ngực, squat" aria-label="Tìm bài tập" />
		{@render pick('Nhóm cơ', () => group, (v) => { group = v; part = ''; }, GROUPS)}
		{#if parts.length > 1}<label>Phần cơ<select value={part} onchange={(e) => { part = e.currentTarget.value; sync(); }}><option value="">Tất cả</option>{#each parts as x (x.id)}<option value={x.id}>{x.sub ? '\u2003' : ''}{x.vi} ({x.n})</option>{/each}</select></label>{/if}
		{@render pick('Kiểu bài', () => kind, (v) => (kind = v), KIND)}
		{@render pick('Dụng cụ', () => equip, (v) => (equip = v), EQUIP)}
		{@render pick('Trình độ', () => level, (v) => (level = v), LEVEL)}
		{@render pick('Loại', () => cat, (v) => (cat = v), CATEGORY)}
	</div>
	<div>
		{#if head?.when}<p class="why">{head.when}{#if head.src}{' '}<a href={STUDIES[head.src].url}>{STUDIES[head.src].by}</a>{:else}{' '}<span class="note">Suy từ chỗ bám và hướng thớ cơ.</span>{/if}</p>{/if}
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
	.why { margin-bottom: .8rem; max-width: 62ch; }
	.count { font-weight: 700; margin-bottom: .4rem; }
	.more { margin-top: .8rem; width: 100%; }
</style>
