<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { deload, stalls, volumeAdvice, type Stall } from '#lib/data/coach.ts';
	import { BY_ID } from '#lib/data/exercises.ts';
	import { GROUPS } from '#lib/data/muscles.ts';
	import { weekStart } from '#lib/data/program.ts';
	import { records, recovery, review, series, streak } from '#lib/data/progress.ts';
	import { show } from '#lib/stage.svelte.ts';
	import Ask from '#lib/ui/Ask.svelte';
	import { draft } from '#lib/workout.svelte.ts';

	let ready = $state(false), now = $state(0), chosen = $state('');
	onMount(() => { ready = true; now = Date.now(); });
	const n0 = (x: number) => Math.round(x).toLocaleString('vi-VN'), n1 = (x: number) => x.toLocaleString('vi-VN', { maximumFractionDigits: 1 });
	const day = (t: number) => new Date(t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' });
	const rest = $derived(recovery(draft.history, now));
	$effect(() => { if (ready) show({ kind: 'groups', loads: rest.loads, rest: true }); });
	const start = $derived(weekStart(now));
	const cur = $derived(review(draft.history, draft.days, start)), prev = $derived(review(draft.history, draft.days, weekStart(start - 3 * 864e5)));
	const weeks = $derived(streak(draft.history, now));
	const profile = $derived(draft.profile);
	const stalled = $derived(stalls(draft.history, now));
	const volumes = $derived(volumeAdvice(draft.history, profile, now, draft.program?.days).slice(0, 4).map((v) => ({
		...v,
		text: v.kind === 'high'
			? `${GROUPS[v.group]}: trung bình ${n1(v.avg)} hiệp mỗi tuần, khá nhiều. Nếu mỏi lâu hoặc chững tạ thì bớt vài hiệp.`
			: !v.avg ? `${GROUPS[v.group]}: mấy tuần nay chưa tập, nên khoảng ${n0(v.goal)} hiệp mỗi tuần.`
			: `${GROUPS[v.group]}: trung bình ${n1(v.avg)} hiệp mỗi tuần, nên khoảng ${n0(v.goal)}.`
	})));
	const stallText = (s: Stall) => s.unit === 'kg'
		? `${s.sessions} buổi liền chưa vượt ${n1(Math.round(s.best * 2) / 2)} kg (ước 1 lần), đã ${s.days} ngày.`
		: `${s.sessions} buổi liền chưa vượt ${n1(s.best)} lần, đã ${s.days} ngày.`;
	const best = $derived([...records(draft.history)].flatMap(([id, b]) => { const e = BY_ID.get(id); return e ? [{ id, e, b }] : []; }).sort((a, b) => b.b.at - a.b.at));
	const pick = $derived(chosen || best.find((x) => series(x.id, draft.history).length > 1)?.id || best[0]?.id || '');
	const line = $derived(pick ? series(pick, draft.history).slice(-20) : []);
	const heavy = $derived((best.find((x) => x.id === pick)?.b.one ?? 0) > 0);
	const W = 340, HGT = 150;
	const plot = $derived.by(() => {
		if (line.length < 2) return null;
		const v = line.map((p) => p.v), lo = Math.min(...v), hi = Math.max(...v), pad = Math.max(1, (hi - lo) * 0.15), a = lo - pad, b = hi + pad, t0 = line[0].at, t1 = line.at(-1)!.at;
		return line.map((p) => ({ ...p, x: 8 + ((p.at - t0) / Math.max(1, t1 - t0)) * (W - 16), y: 8 + (1 - (p.v - a) / (b - a)) * (HGT - 16) }));
	});
	const rows = $derived([
		['Buổi tập', cur.sessions, prev.sessions, n0], ['Số hiệp', cur.sets, prev.sets, n0], ['Tổng tạ (kg)', cur.tons, prev.tons, n0],
		['Đạm mỗi ngày (g)', cur.protein, prev.protein, n0], ['Ngủ mỗi đêm (giờ)', cur.sleep, prev.sleep, n1]
	] as [string, number | null, number | null, (x: number) => string][]);
</script>

<svelte:head><title>Tiến bộ | Proven Reps</title></svelte:head>
<article class="stack">
	<h1>Tiến bộ</h1>
	{#if ready}
		{#if !draft.history.length}
			<p>Chưa có buổi tập nào. Tập xong một buổi, bạn sẽ thấy ở đây cơ nào đã hồi phục, kỷ lục từng bài và so sánh giữa các tuần.</p>
			<div><a class="button solid" href={resolve('/buoi-tap')}>Bắt đầu một buổi</a></div>
		{:else}
			<section>
				<h2>Cơ đang hồi phục</h2>
				{#if rest.groups.length}
					<ul class="rows">{#each rest.groups as g (g.group)}<li><span>{GROUPS[g.group]}</span><span class="track" aria-hidden="true"><span style:width="{(g.hours / 72) * 100}%"></span></span><b>{g.hours} giờ</b></li>{/each}</ul>
					<p>Các nhóm còn lại đã nghỉ đủ, tập được.</p>
				{:else}<p>Tất cả đã nghỉ đủ, tập nhóm nào cũng được.</p>{/if}
				<p class="note">Ước theo số hiệp đã tập: nghỉ 24 giờ cộng 6 giờ mỗi hiệp, tối đa 72 giờ. Đây là quy tắc thực hành, không đo cơ thể bạn. Còn đau hay mỏi thì nghỉ thêm.</p>
			</section>
			{#if stalled.length || volumes.length}
				<section>
					<h2>Nên chỉnh gì</h2>
					{#if stalled.length}
						<ul class="tips">{#each stalled.slice(0, 3) as s (s.id)}<li><a href={resolve('/bai-tap/[id]', { id: s.id })}>{BY_ID.get(s.id)?.vi}</a>: {stallText(s)}</li>{/each}</ul>
						<p>{profile?.goal === 'fat' ? 'Giữ được mức tạ khi đang giảm cân đã là tốt, bạn cứ tập đều như vậy.' : 'Bạn thử thêm 1 lần mỗi hiệp trước khi tăng tạ, nghỉ giữa hiệp lâu hơn, xem lại giấc ngủ và ăn đủ đạm.'}</p>
						{#if deload(stalled, weeks)}
							<p>Nhiều bài cùng chững. Thử một tuần nhẹ: giữ mức tạ, bớt khoảng một nửa số hiệp, rồi tập lại như cũ.</p>
							<p class="note">Đây là kinh nghiệm thực hành, nghiên cứu chưa cho thấy tuần nhẹ giúp tăng cơ hơn.</p>
						{/if}
					{/if}
					{#if volumes.length}
						<ul class="tips">{#each volumes as v (v.group)}<li>{v.text}</li>{/each}</ul>
						<p class="note">Tính trên các tuần đã trọn gần đây.</p>
					{/if}
				</section>
			{/if}
			<section>
				<h2>Tuần này so với tuần trước</h2>
				<table><thead><tr><th></th><th>Tuần này</th><th>Tuần trước</th></tr></thead><tbody>{#each rows as [name, a, b, f] (name)}<tr><th scope="row">{name}</th><td>{a === null ? 'Chưa ghi' : f(a)}</td><td>{b === null ? 'Chưa ghi' : f(b)}</td></tr>{/each}</tbody></table>
				{#if weeks > 1}<p>Bạn đã tập đều {weeks} tuần liền.</p>{/if}
				{#if cur.wins.length}<h3>Kỷ lục mới trong tuần</h3><ul>{#each cur.wins as w (w.id)}<li><b>{BY_ID.get(w.id)?.vi}</b>: {w.text}</li>{/each}</ul>{/if}
			</section>
			<section>
				<h2>Từng bài</h2>
				<label class="pick">Bài tập<select value={pick} onchange={(e) => (chosen = e.currentTarget.value)}>{#each best as x (x.id)}<option value={x.id}>{x.e.vi}</option>{/each}</select></label>
				{#if plot}
					<figure>
						<svg viewBox="0 0 {W} {HGT}" role="img" aria-label="{BY_ID.get(pick)?.vi}: từ {n1(line[0].v)} tới {n1(line.at(-1)!.v)} {heavy ? 'kg' : 'lần'}"><polyline points={plot.map((p) => `${p.x},${p.y}`).join(' ')} />{#each plot as p (p.at)}<rect x={p.x - 4} y={p.y - 4} width="8" height="8"><title>{day(p.at)}: {n1(p.v)} {heavy ? 'kg' : 'lần'}</title></rect>{/each}</svg>
						<figcaption><span>{day(line[0].at)}: {n1(line[0].v)} {heavy ? 'kg' : 'lần'}</span><span>{day(line.at(-1)!.at)}: {n1(line.at(-1)!.v)} {heavy ? 'kg' : 'lần'}</span></figcaption>
					</figure>
					<p class="note">{heavy ? 'Mức tạ nâng được đúng một lần, ước theo công thức Epley từ các hiệp tới 12 lần. Không cần thử thật.' : 'Số lần nhiều nhất trong một hiệp.'}</p>
				{:else}<p>Cần ít nhất hai buổi có bài này để vẽ đường tiến bộ.</p>{/if}
			</section>
			<section>
				<h2>Kỷ lục</h2>
				<ul class="best">{#each best as { id, e, b } (id)}<li><a href={resolve('/bai-tap/[id]', { id })}>{e.vi}</a><span>{b.kg ? `${n1(b.kg)} kg${b.one ? `, 1 lần ước ${n1(Math.round(b.one * 2) / 2)} kg` : ''}` : `${b.reps} lần`}, {day(b.at)}</span></li>{/each}</ul>
			</section>
		{/if}
	{/if}
	<Ask place="tien-bo" />
</article>

<style>
	h2 { margin-bottom: .6rem; }
	h3 { margin-top: .8rem; }
	.note { margin-top: .5rem; }
	.tips { display: grid; gap: .5rem; margin-bottom: .6rem; }
	.tips li { background: var(--stock); padding: .45rem .65rem; }
	.rows { display: grid; gap: .35rem; margin-bottom: .6rem; }
	.rows li { display: grid; grid-template-columns: 7rem 1fr 4rem; gap: .8rem; align-items: center; }
	.track { height: .8rem; background: var(--stock); }
	.track span { display: block; height: 100%; background: var(--red); }
	table { border-collapse: collapse; width: 100%; max-width: 30rem; margin-bottom: .6rem; }
	th { text-align: left; font-weight: 400; padding: .3rem .6rem .3rem 0; }
	td { font-weight: 700; font-variant-numeric: tabular-nums; padding: .3rem .6rem .3rem 0; }
	.pick { display: grid; gap: .2rem; max-width: 24rem; margin-bottom: .8rem; }
	figure { margin: 0; max-width: 34rem; }
	svg { display: block; width: 100%; background: var(--stock); }
	polyline { fill: none; stroke: var(--ink); stroke-width: 2.5; }
	rect { fill: var(--red); }
	figcaption { display: flex; justify-content: space-between; font-weight: 600; margin-top: .3rem; }
	.best { display: grid; gap: .5rem; }
	.best span { display: block; }
</style>
