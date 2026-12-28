<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { resolve } from '$app/paths';
	import { motionOf } from '#lib/body/moves.ts';
	import { BY_ID, EQUIP, LEVEL } from '#lib/data/exercises.ts';
	import { GROUPS, loads, type Group, type Load } from '#lib/data/muscles.ts';
	import { isGentle } from '#lib/data/profile.ts';
	import { alternatives, isHold, minutesOf, nextTarget, weightStep } from '#lib/data/program.ts';
	import { again, FOCUS, GOAL, nextItem, suggest, swap, volume, type Focus, type Goal, type Session } from '#lib/data/plan.ts';
	import { weeklySets } from '#lib/data/analysis.ts';
	import { show, stage } from '#lib/stage.svelte.ts';
	import { draft } from '#lib/workout.svelte.ts';
	import { plates, warmups, wins } from '#lib/data/progress.ts';
	import { awake, beep, cue, loadCue, setCue, unlock } from '#lib/cue.svelte.ts';
	import Ask from '#lib/ui/Ask.svelte';

	let ready = $state(false);
	let skipped = $state<Group[]>([]);
	let empty = $state(false);
	let now = $state(0);
	let kg = $state(0), reps = $state(10), rir = $state<number | null>(null);
	const RIR = ['0', '1', '2', '3', '4+'];
	onMount(() => {
		ready = true; now = Date.now(); loadCue();
		const t = setInterval(() => (now = Date.now()), 250), back = () => { if (draft.active) void awake(true); };
		document.addEventListener('visibilitychange', back);
		return () => { clearInterval(t); document.removeEventListener('visibilitychange', back); void awake(false); stage.mini = false; };
	});

	const o = $derived(draft.options), active = $derived(draft.active);
	const narrow = new MediaQuery('max-width: 860px');
	$effect(() => { stage.mini = narrow.current && !!active; });
	const cur = $derived(active ? draft.items[active.index] : undefined);
	const curEx = $derived(cur ? BY_ID.get(cur.id) : undefined);
	const done = $derived(cur && active ? (active.logs[cur.id] ?? []) : []);
	const rest = $derived(active ? Math.max(0, Math.ceil((active.restUntil - now) / 1000)) : 0);
	$effect(() => { void awake(!!active); });
	let summary = $state.raw<Session | null>(null), asking = $state(false);
	const allDone = $derived(!!active && draft.items.length > 0 && nextItem(draft.items, active.logs, active.index) < 0);
	const total = $derived(draft.items.reduce((n, i) => n + i.sets, 0)), logged = $derived(active ? draft.items.reduce((n, i) => n + Math.min(i.sets, active.logs[i.id]?.length ?? 0), 0) : 0);
	const finish = () => { asking = false; summary = draft.finish(); scrollTo({ top: 0 }); };
	const begin = () => { summary = null; unlock(); draft.start(); scrollTo({ top: 0 }); };
	// Đếm lùi ba tiếng rồi báo hết giờ; mở lại trang giữa chừng thì không kêu
	let last = 0, skippedRest = false;
	$effect(() => { const r = rest; untrack(() => { if (last > 0 && r < last) { if (r > 0 && r <= 3) beep(1); else if (r === 0 && active && now - active.restUntil < 2000 && !skippedRest) beep(2); } if (r > 0) skippedRest = false; last = r; }); });
	const skipRest = () => { skippedRest = true; if (draft.active) { draft.active.restUntil = 0; draft.save(); } };
	const sumGroups = $derived.by(() => { const m = new Map<Group, number>(); for (const i of summary?.items ?? []) for (const g of BY_ID.get(i.id)?.p ?? []) m.set(g, (m.get(g) ?? 0) + i.sets.length); return [...m].sort((a, b) => b[1] - a[1]); });
	const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

	const build = () => {
		const r = suggest($state.snapshot(o), String(Date.now()), $state.snapshot(draft.history));
		draft.items = r.items; skipped = r.skipped; empty = !r.items.length; draft.save();
	};
	const change = (id: string, i: number) => { const n = swap(id, $state.snapshot(o), draft.items.map((x) => x.id), String(Date.now())); if (n) { draft.items[i].id = n.id; draft.save(); } };
	const remove = (i: number) => { draft.items.splice(i, 1); draft.save(); };
	const toggleEquip = (k: string) => { o.equip = o.equip.includes(k) ? o.equip.filter((x) => x !== k) : [...o.equip, k]; draft.save(); };
	const go = (i: number) => { if (draft.active) { draft.active.index = i; draft.save(); scrollTo({ top: 0, behavior: 'smooth' }); } };

	const coverage = $derived.by(() => {
		const best = new Map<string, Load>();
		for (const it of draft.items) { const e = BY_ID.get(it.id); if (e) for (const l of loads(e.p, e.s, motionOf(e))) if ((best.get(l.muscle.id)?.level ?? 0) < l.level) best.set(l.muscle.id, l); }
		return [...best.values()];
	});
	$effect(() => { if (!active) show({ kind: 'groups', loads: coverage }); });
	const curId = $derived(curEx?.id);
	$effect(() => {
		if (!curId) return;
		const e = BY_ID.get(curId)!;
		stage.playing = true;
		show({ kind: 'motion', exercise: e, loads: loads(e.p, e.s, motionOf(e)), stretch: e.c === 'stretching' });
	});
	const gentle = $derived(draft.profile ? isGentle(draft.profile) : false);
	const target = $derived(curEx && cur ? nextTarget(curEx, cur, draft.history, gentle) : null);
	$effect(() => { if (curId && target) untrack(() => { const last = done.at(-1); kg = last?.kg ?? target.kg; reps = last?.reps ?? target.reps; rir = null; }); });
	// Đổi bài giữa buổi: buổi của kế hoạch thì theo hồ sơ, buổi tự soạn thì theo dụng cụ đã chọn
	let swapFor = $state('');
	const others = $derived(active && curId && swapFor === curId ? alternatives(curId, $state.snapshot(draft.profile), active.plan === undefined ? $state.snapshot(o) : null, draft.items.map((x) => x.id)) : []);
	const trade = (id: string) => { if (draft.active) { draft.replace(draft.active.index, id); swapFor = ''; } };
	let tplName = $state(''), dropping = $state('');
	const clash = $derived(draft.templates.some((t) => t.name === tplName.trim()));
	const keep = () => { const n = tplName.trim(); if (n) { draft.saveTemplate(n); tplName = ''; } };
	const reuse = (items: typeof draft.items) => { draft.items = $state.snapshot(items); skipped = []; empty = false; draft.save(); document.getElementById('buoi')?.scrollIntoView({ block: 'start' }); };
	let fixing = $state(0), erasing = $state(0);
	const fix = (at: number, i: number, k: number, f: 'kg' | 'reps', el: HTMLInputElement) => { const v = el.valueAsNumber; if (Number.isFinite(v) && (f === 'kg' ? v >= 0 : Number.isInteger(v) && v > 0)) draft.fixSet(at, i, k, { [f]: v }); else el.value = String(draft.history.find((s) => s.at === at)?.items[i].sets[k][f] ?? ''); };
	const week = $derived(ready ? weeklySets(draft.history, Date.now()) : []);
	const day = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' });
	const bar = $derived(curEx?.q === 'barbell');
	const warm = $derived(active && active.index === 0 && !done.length && curEx && !isHold(curEx) && curEx.q !== 'body only' ? warmups(kg, bar ? 20 : 0) : []);
	const load = $derived(bar && kg >= 20 ? plates(kg) : null);
	const won = $derived(summary ? wins(summary, draft.history.filter((h) => h.at < summary!.at)) : []);
	const num = (x: number) => x.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
	const valid = $derived(Number.isFinite(kg) && kg >= 0 && Number.isInteger(reps) && reps > 0);
	const stepKg = (d: number) => { if (!curEx) return; const base = Number.isFinite(kg) ? kg : 0; kg = Math.max(0, Math.round((base + d * weightStep(curEx)) * 100) / 100); };
	const stepReps = (d: number) => { const base = Number.isFinite(reps) ? Math.round(reps) : 0; reps = Math.max(1, base + d); };
</script>

<svelte:head><title>Buổi tập | Proven Reps</title><meta name="description" content="Lập buổi tập theo mục tiêu và dụng cụ, ghi từng hiệp, đếm giờ nghỉ." /></svelte:head>

{#if ready}
<div class={["stack", { live: !!active && narrow.current }]}>
	{#if active && cur && curEx}
		<div class="top">
			<p>{logged} trên {total} hiệp, {Math.max(0, Math.floor((now - active.startedAt) / 6e4))} phút</p>
			<label class="chk"><input type="checkbox" checked={cue.on} onchange={(e) => setCue(e.currentTarget.checked)} />Báo hết giờ nghỉ</label>
			<div class="all" aria-hidden="true"><span style:width="{(logged / Math.max(1, total)) * 100}%"></span></div>
		</div>
		{#if allDone}
			<div class="card donecard"><h1>Xong hết các bài</h1><p>Bạn đã làm đủ {total} hiệp. Kết thúc để lưu vào nhật ký, hoặc chọn một bài bên dưới để tập thêm.</p><button class="solid wide" onclick={finish}>Kết thúc và lưu</button></div>
		{:else}
			<div class="head">
				<p>{rest > 0 && !done.length ? 'Bài tiếp theo' : `Bài ${active.index + 1} trên ${draft.items.length}`}</p>
				<h1>{curEx.vi}</h1>
				<p class="en" lang="en">{curEx.en}</p>
			</div>
		{/if}
		{#if !allDone || done.length > cur.sets}
		<div class="card maincard">
			{#if rest > 0}
				<p class="rest" role="timer">Nghỉ <b>{clock(rest)}</b></p>
				<div class="left" aria-hidden="true"><span style:width="{Math.min(100, (rest / Math.max(1, cur.rest)) * 100)}%"></span></div>
				<p class="nextup">Tiếp theo: hiệp {done.length + 1} trên {cur.sets}{target ? `, ${kg ? `${kg} kg × ` : ''}${reps} ${isHold(curEx) ? 'nhịp thở' : 'lần'}` : ''}</p>
				<div class="row restrow"><button onclick={() => draft.extend(-15)}>Bớt 15 giây</button><button onclick={() => draft.extend(15)}>Thêm 15 giây</button><button class="solid" onclick={skipRest}>Tập luôn</button></div>
			{:else}
				<p class="big">{done.length < cur.sets ? `Hiệp ${done.length + 1} trên ${cur.sets}` : `Đã xong ${done.length} hiệp`}</p>
				{#if target && !done.length}<p class="note">{target.note}</p>{/if}
				<p class="hint"><span class="long">Tập xong hiệp thì ghi lại, app sẽ đếm {clock(cur.rest)} nghỉ.</span><span class="short">Ghi xong, app đếm {clock(cur.rest)} nghỉ.</span></p>
				{#if warm.length}<p class="warm">Khởi động trước: {warm.map((w) => `${num(w.kg)} kg × ${w.reps}`).join(', ')}. Không cần ghi lại.</p>{/if}
				<form class="setform" onsubmit={(e) => { e.preventDefault(); if (valid) { unlock(); draft.log(cur.id, { kg, reps, ...(rir === null ? {} : { rir }) }, cur.rest); now = Date.now(); rir = null; } }}>
					<div class="field">
						<label for="set-kg">Tạ (kg)</label>
						<div class="stepper">
							<button type="button" aria-label="Giảm tạ" onclick={() => stepKg(-1)}>−</button>
							<input id="set-kg" type="number" min="0" step="0.5" inputmode="decimal" bind:value={kg} />
							<button type="button" aria-label="Tăng tạ" onclick={() => stepKg(1)}>+</button>
						</div>
					</div>
					<div class="field">
						<label for="set-reps">{isHold(curEx) ? 'Nhịp thở' : 'Số lần'}</label>
						<div class="stepper">
							<button type="button" aria-label="Giảm số lần" onclick={() => stepReps(-1)}>−</button>
							<input id="set-reps" type="number" min="1" step="1" inputmode="numeric" bind:value={reps} />
							<button type="button" aria-label="Tăng số lần" onclick={() => stepReps(1)}>+</button>
						</div>
					</div>
					{#if load}<p class="plates">{load.each.length ? `Mỗi bên đòn 20 kg lắp ${load.each.map(num).join(' + ')} kg` : 'Chỉ đòn 20 kg, không lắp bánh'}{load.left ? `, còn lẻ ${num(load.left)} kg` : ''}.</p>{/if}
					<fieldset class="rir"><legend>Còn làm được mấy lần nữa?</legend>{#each RIR as r, n (r)}<label><input type="radio" name="rir" value={n} bind:group={rir} />{r}</label>{/each}</fieldset>
					<button class="solid submit" disabled={!valid}>Xong hiệp này</button>
				</form>
			{/if}
			{#if done.length}
				<ol>{#each done as s, i (i)}<li>Hiệp {i + 1}: {s.kg ? `${s.kg} kg × ` : ''}{s.reps} {isHold(curEx) ? 'nhịp thở' : 'lần'}{s.rir === undefined ? '' : `, còn ${RIR[s.rir]} lần`}</li>{/each}</ol>
				<button onclick={() => draft.undo(cur.id)}>Xoá hiệp cuối</button>
			{/if}
			<label class="memo">Ghi nhớ cho bài này<input type="text" maxlength="200" placeholder="Ví dụ: ghế nấc 4" value={draft.notes[cur.id] ?? ''} onchange={(e) => draft.noteExercise(cur.id, e.currentTarget.value)} /></label>
			<div class="row">
				<a class="button" href={resolve('/bai-tap/[id]', { id: curEx.id })}>Xem cách tập</a>
				{#if done.length < cur.sets}<button aria-expanded={swapFor === cur.id} onclick={() => (swapFor = swapFor === cur.id ? '' : cur.id)}>Đổi bài khác</button>{/if}
			</div>
			{#if swapFor === cur.id && done.length < cur.sets}
				{#if others.length}
					<p class="swapdesc">Cùng tập {GROUPS[curEx.p[0]].toLowerCase()}{done.length ? `, làm tiếp ${cur.sets - done.length} hiệp còn lại` : ''}:</p>
					<ul class="queue swap">{#each others as x (x.id)}<li><button onclick={() => trade(x.id)}><span>{x.vi}</span><b>{EQUIP[x.q]}</b></button></li>{/each}</ul>
				{:else}<p class="swapdesc">Không còn bài nào cùng nhóm cơ hợp với dụng cụ và trình độ của bạn.</p>{/if}
			{/if}
		</div>
		{/if}
		<section class="today">
			<h2>Các bài hôm nay</h2>
			<ol class="queue">{#each draft.items as it, i (it.id)}
				{const e = $derived(BY_ID.get(it.id))}{const n = $derived(active.logs[it.id]?.length ?? 0)}
				{#if e}<li><button aria-current={i === active.index && !allDone ? 'step' : undefined} class={{ full: n >= it.sets }} onclick={() => go(i)}><span>{e.vi}</span><b>{n >= it.sets ? 'Xong' : `${n}/${it.sets}`}</b></button></li>{/if}
			{/each}</ol>
		</section>
		{#if asking}
			<div class="card" role="alert"><p>Còn {total - logged} hiệp chưa tập. Kết thúc luôn?</p><div class="row"><button class="solid" onclick={finish}>{logged ? 'Kết thúc và lưu' : 'Bỏ buổi này'}</button><button onclick={() => (asking = false)}>Tập tiếp</button></div></div>
		{:else if !allDone}<button class="finish" onclick={() => (asking = true)}>Kết thúc buổi tập</button>{/if}
	{:else}
		{#if summary}
			<div class="card" role="status">
				<h1>Xong buổi tập</h1>
				<dl class="sum"><div><dt>Thời gian</dt><dd>{summary.min} phút</dd></div><div><dt>Số hiệp</dt><dd>{summary.items.reduce((n, i) => n + i.sets.length, 0)}</dd></div>{#if volume(summary)}<div><dt>Tổng tạ</dt><dd>{Math.round(volume(summary)).toLocaleString('vi-VN')} kg</dd></div>{/if}</dl>
				<p>{sumGroups.map(([g, n]) => `${GROUPS[g]} ${n} hiệp`).join(', ')}.</p>
				{#if won.length}<h2>Kỷ lục mới</h2><ul>{#each won as w (w.id)}<li><b>{BY_ID.get(w.id)?.vi}</b>: {w.text}</li>{/each}</ul>{/if}
				<label class="memo">Ghi chú buổi này<input type="text" maxlength="300" placeholder="Ví dụ: vai phải hơi nhói" onchange={(e) => draft.noteSession(summary!.at, e.currentTarget.value)} /></label>
				<div class="row"><a class="button solid" href={resolve('/an-ngu')}>Ghi bữa ăn</a><a class="button" href={resolve('/tien-bo')}>Xem tiến bộ</a><button onclick={() => (summary = null)}>Đóng</button></div>
			</div>
		{/if}
		<h1>Tự soạn một buổi</h1>
		<p>Muốn có lịch cả tuần theo giờ rảnh thì vào <a href={resolve('/tuan')}>Tuần này</a>.</p>
		{#if draft.templates.length}
			<section>
				<h2>Buổi đã lưu</h2>
				<ul class="items">{#each draft.templates as t (t.id)}
					<li><div><b>{t.name}</b><span>{t.items.length} bài, khoảng {minutesOf(t.items)} phút</span></div>
						{#if dropping === t.id}<button class="solid" onclick={() => { draft.removeTemplate(t.id); dropping = ''; }}>Xoá hẳn</button><button onclick={() => (dropping = '')}>Giữ lại</button>
						{:else}<button onclick={() => reuse(t.items)} aria-label="Dùng {t.name}">Dùng</button><button onclick={() => (dropping = t.id)} aria-label="Xoá {t.name}">Xoá</button>{/if}
					</li>
				{/each}</ul>
			</section>
		{/if}
		<div class="card form">
			<label>Trọng tâm<select value={o.focus} onchange={(e) => { o.focus = e.currentTarget.value as Focus; draft.save(); }}>{#each Object.entries(FOCUS) as [k, v] (k)}<option value={k}>{v.vi}</option>{/each}</select></label>
			<label>Mục tiêu<select value={o.goal} onchange={(e) => { o.goal = e.currentTarget.value as Goal; draft.save(); }}>{#each Object.entries(GOAL) as [k, v] (k)}<option value={k}>{v.vi}, {v.sets} hiệp × {v.reps}</option>{/each}</select></label>
			<label>Trình độ<select bind:value={o.level} onchange={() => draft.save()}>{#each Object.entries(LEVEL) as [k, v] (k)}<option value={k}>{v}</option>{/each}</select></label>
			<label>Số bài<select bind:value={o.count} onchange={() => draft.save()}>{#each [4, 5, 6, 7, 8] as n (n)}<option value={n}>{n}</option>{/each}</select></label>
			<fieldset><legend>Dụng cụ bạn có</legend>{#each Object.entries(EQUIP).filter(([k]) => k !== 'foam roll') as [k, v] (k)}<label class="chk"><input type="checkbox" checked={o.equip.includes(k)} onchange={() => toggleEquip(k)} />{v}</label>{/each}</fieldset>
			<button class="solid" disabled={!o.equip.length} onclick={build}>{draft.items.length ? 'Lập buổi khác' : 'Lập buổi tập'}</button>
		</div>
		{#if skipped.length}<p class="note">Đã bỏ qua {skipped.map((g) => GROUPS[g].toLowerCase()).join(', ')} vì bạn vừa tập trong 48 giờ qua.</p>{/if}
		{#if empty}<p>Không có bài nào hợp dụng cụ và trình độ này. Chọn thêm dụng cụ hoặc nâng trình độ.</p>{/if}
		{#if draft.items.length}
			<section id="buoi">
				<h2>Buổi tập</h2>
				<ol class="items">
					{#each draft.items as it, i (it.id)}
						{const e = $derived(BY_ID.get(it.id))}
						{#if e}<li>
							<div><a href={resolve('/bai-tap/[id]', { id: e.id })}>{e.vi}</a><span>{it.sets} hiệp × {it.reps}, nghỉ {clock(it.rest)}. {e.p.map((g) => GROUPS[g]).join(', ')}</span></div>
							<button onclick={() => change(it.id, i)} aria-label="Đổi bài {e.vi}">Đổi</button><button onclick={() => remove(i)} aria-label="Bỏ bài {e.vi}">Bỏ</button>
						</li>{/if}
					{/each}
				</ol>
				<button class="solid start" onclick={begin}>Bắt đầu tập</button>
				<form class="tpl" onsubmit={(e) => { e.preventDefault(); keep(); }}>
					<label>Lưu để lần sau dùng lại<input type="text" maxlength="60" placeholder="Ví dụ: Ngực vai thứ hai" bind:value={tplName} /></label>
					<button disabled={!tplName.trim()}>{clash ? 'Lưu đè' : 'Lưu'}</button>
				</form>
				<p class="note">Hình bên tô các cơ mà buổi này chạm tới.</p>
			</section>
		{/if}
		{#if week.length}
			<section>
				<h2>Số hiệp trong 7 ngày qua</h2>
				<ul class="week">{#each week as [g, n] (g)}<li><span>{GROUPS[g]}</span><span class="track"><span style:width="{Math.min(100, n * 5)}%"></span></span><b>{n.toLocaleString('vi-VN')}</b></li>{/each}</ul>
				<p class="note">Vạch đứng là mốc 10 hiệp. Phân tích gộp của <a href="https://doi.org/10.1080/02640414.2016.1210197">Schoenfeld và cộng sự (2017)</a> thấy từ 10 hiệp mỗi tuần cho một nhóm cơ thì cơ tăng nhiều hơn so với ít hiệp. Cơ phụ được tính nửa hiệp.</p>
			</section>
		{/if}
		<section>
			<h2>Nhật ký</h2>
			{#if draft.history.length}<p><a href={resolve('/tien-bo')}>Xem tiến bộ và cơ đã hồi phục</a></p>{/if}
			{#each draft.history as s (s.at)}
				<details><summary>{day.format(s.at)}: {s.items.length} bài,{s.min ? ` ${s.min} phút,` : ''} {s.items.reduce((n, i) => n + i.sets.length, 0)} hiệp{volume(s) ? `, tổng ${Math.round(volume(s)).toLocaleString('vi-VN')} kg` : ''}</summary>
					{#if fixing === s.at}
						<ul class="fix">{#each s.items as i, n (i.id)}<li><b>{BY_ID.get(i.id)?.vi ?? i.id}</b>{#each i.sets as x, k (k)}<div><span>Hiệp {k + 1}</span><label>kg<input type="number" min="0" step="0.5" inputmode="decimal" value={x.kg} onchange={(e) => fix(s.at, n, k, 'kg', e.currentTarget)} /></label><label>lần<input type="number" min="1" step="1" inputmode="numeric" value={x.reps} onchange={(e) => fix(s.at, n, k, 'reps', e.currentTarget)} /></label></div>{/each}</li>{/each}</ul>
					{:else}<ul>{#each s.items as i (i.id)}<li>{BY_ID.get(i.id)?.vi ?? i.id}: {i.sets.map((x) => (x.kg ? `${x.kg}×${x.reps}` : x.reps)).join(', ')}</li>{/each}</ul>{/if}
					{#if s.note}<p>Ghi chú: {s.note}</p>{/if}
					{#if erasing === s.at}
						<p>Xoá buổi này? Kỷ lục và mức tạ gợi ý sẽ tính lại, không lấy lại được.</p>
						<div class="row"><button class="solid" onclick={() => { draft.removeSession(s.at); erasing = 0; }}>Xoá hẳn</button><button onclick={() => (erasing = 0)}>Giữ lại</button></div>
					{:else}
						<div class="row"><button onclick={() => reuse(again(s, BY_ID))}>Dùng lại buổi này</button><button onclick={() => (fixing = fixing === s.at ? 0 : s.at)}>{fixing === s.at ? 'Sửa xong' : 'Sửa số'}</button><button onclick={() => (erasing = s.at)}>Xoá</button></div>
					{/if}
				</details>
			{:else}<p>Chưa có buổi nào. Ghi xong hiệp đầu tiên rồi kết thúc buổi, nhật ký sẽ hiện ở đây.</p>{/each}
		</section>
		{#if !active}<Ask place="buoi-tap" />{/if}
	{/if}
</div>
{/if}

<style>
	.card { background: var(--stock); padding: 1.2rem; display: grid; gap: .9rem; justify-items: start; }
	.form { grid-template-columns: 1fr 1fr; justify-items: stretch; }
	.form fieldset, .form > button { grid-column: 1 / -1; }
	label { font-weight: 600; display: grid; gap: .15rem; }
	select, input { font-weight: 400; }
	fieldset { border: 0; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: .35rem 1.2rem; }
	legend { font-weight: 600; margin-bottom: .3rem; }
	.chk { display: flex; align-items: center; gap: .4rem; font-weight: 400; min-height: 1.8rem; }
	.big, .rest b { font: 400 1.6rem/1.2 var(--slab); }
	.field { font-weight: 600; display: grid; gap: .15rem; min-width: 0; }
	.field > label { font-weight: inherit; display: block; }
	.stepper { display: contents; }
	.stepper button { display: none; }
	.short { display: none; }
	.rest { font-size: 1.2rem; }
	.rest b { font-size: 3.4rem; display: block; font-variant-numeric: tabular-nums; }
	form { display: grid; grid-template-columns: 1fr 1fr; width: min(100%, 20rem); gap: .7rem; align-items: end; }
	form button { min-height: 2.75rem; grid-column: 1 / -1; }
	.rir { grid-column: 1 / -1; display: grid; grid-template-columns: repeat(5, 1fr); gap: .4rem; }
	.rir label { display: flex; align-items: center; justify-content: center; gap: .3rem; min-height: 2.75rem; border: 2px solid var(--ink); background: var(--paper); cursor: pointer; }
	.rir label:has(:checked) { background: var(--ink); color: var(--paper); }
	.rir label:focus-within { outline: 3px solid var(--red); outline-offset: 2px; }
	.rir input { position: absolute; opacity: 0; pointer-events: none; }
	.fix { list-style: none; display: grid; gap: .8rem; }
	.fix div { display: grid; grid-template-columns: 3.6rem 1fr 1fr; gap: .6rem; align-items: center; margin-top: .35rem; max-width: 24rem; }
	.fix label { display: flex; flex-direction: row-reverse; align-items: center; gap: .4rem; font-weight: 400; }
	.fix input { min-width: 0; }
	.memo { width: 100%; max-width: 26rem; }
	.swap { width: 100%; }
	.tpl { grid-template-columns: 1fr auto; width: 100%; max-width: 26rem; margin: .8rem 0; }
	.tpl button { grid-column: auto; }
	.row { display: flex; flex-wrap: wrap; gap: .5rem; }
	.card h1 { margin: 0; }
	.plates { grid-column: 1 / -1; }
	.wide { width: 100%; min-height: 3rem; }
	.top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: .2rem 1rem; }
	.all, .left { flex-basis: 100%; width: 100%; height: .6rem; background: var(--stock); }
	.left { background: var(--paper); }
	.all span, .left span { display: block; height: 100%; background: var(--ink); }
	.left span { background: var(--red); }
	.queue { display: grid; gap: .3rem; }
	.queue button { width: 100%; display: flex; justify-content: space-between; gap: 1rem; text-align: left; min-height: 2.75rem; align-items: center; }
	.queue button[aria-current] { background: var(--ink); color: var(--paper); }
	.queue .full span { text-decoration: line-through; }
	.sum { display: flex; flex-wrap: wrap; gap: .4rem 2rem; }
	.sum dd { font: 400 1.5rem/1.2 var(--slab); }
	h2 { margin-bottom: .6rem; }
	.items { display: grid; gap: .8rem; }
	.items li { display: grid; grid-template-columns: 1fr auto auto; gap: .4rem; align-items: center; }
	.items a { font-weight: 700; font-size: 1.1rem; }
	.items span { display: block; font-size: .96rem; }
	.start { margin: 1.2rem 0 .5rem; width: 100%; min-height: 3rem; font-size: 1.15rem; }
	.week { display: grid; gap: .3rem; margin-bottom: .6rem; }
	.week li { display: grid; grid-template-columns: 6rem 1fr 2.4rem; gap: .8rem; align-items: center; }
	.track { height: 1rem; background: linear-gradient(var(--ink), var(--ink)) 50% 0 / 2px 100% no-repeat, var(--stock); }
	.track span { display: block; height: 100%; background: var(--red); mix-blend-mode: multiply; }
	summary { cursor: pointer; padding: .35rem 0; }
	details ul { padding: .2rem 0 .7rem 1.1rem; }
	@media (max-width: 480px) { form:not(.tpl) { grid-template-columns: 1fr 1fr; } form:not(.tpl) button { grid-column: 1 / -1; } }
	@media (max-width: 860px) {
		.live { display: flex; flex-direction: column; gap: .45rem; }
		.live > .top { order: 0; gap: .15rem .5rem; }
		.live > .top > p { font-size: .95rem; line-height: 1.25; }
		.live > .top > .all { flex: 1 0 100%; height: .45rem; }
		.live > .top > .chk { font-size: .95rem; min-height: 1.8rem; }
		.live > .head { order: 2; display: grid; gap: .05rem; }
		.live > .head > p:first-child { font-size: .9rem; line-height: 1.2; }
		.live > .head h1 { font-size: 1.5rem; line-height: 1.08; }
		.live > .head .en { display: none; }
		.live > .maincard, .live > .donecard { order: 3; }
		.live > .card:not(.maincard):not(.donecard) { order: 4; }
		.live > .today { order: 6; }
		.live > .finish { order: 7; }
		.live button, .live .button { min-height: 2.75rem; }
		.live .maincard { padding: .65rem .7rem; display: flex; flex-direction: column; gap: .35rem; align-items: stretch; justify-items: stretch; }
		.live .maincard > * { min-width: 0; }
		.live .maincard > .big { order: 0; font-size: 1.3rem; line-height: 1.15; }
		.live .maincard > .note { order: 1; font-size: .95rem; line-height: 1.3; max-width: none; }
		.live .maincard > .hint { order: 2; font-size: .95rem; line-height: 1.3; }
		.live .maincard > .hint .long { display: none; }
		.live .maincard > .hint .short { display: inline; }
		.live .maincard > form { order: 3; }
		.live .maincard > .warm { order: 4; font-size: .9rem; line-height: 1.3; }
		.live .maincard > ol { order: 5; font-size: .95rem; display: grid; gap: .1rem; }
		.live .maincard > button { order: 6; }
		.live .maincard > .memo { order: 7; }
		.live .maincard > .row { order: 8; gap: .4rem; }
		.live .maincard > .row.restrow { order: 4; }
		.live .maincard > .swapdesc, .live .maincard > .swap { order: 9; }
		.live .maincard > .rest { font-size: 1rem; line-height: 1.25; }
		.live .maincard > .rest b { font-size: 2.8rem; line-height: 1.05; }
		.live .maincard > .left { flex: 0 0 auto; height: .5rem; }
		.live .maincard > .nextup { font-size: .95rem; line-height: 1.3; }
		.live .maincard > .row button { padding-inline: .55rem; }
		.live .setform { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); width: 100%; gap: .35rem .45rem; align-items: end; }
		.live .setform .field { gap: .1rem; }
		.live .setform .field > label { font-size: .95rem; line-height: 1.2; }
		.live .setform .stepper { display: grid; grid-template-columns: 2.75rem minmax(0, 1fr) 2.75rem; gap: .25rem; align-items: center; }
		.live .setform .stepper button { display: inline-flex; grid-column: auto; width: 2.75rem; min-width: 2.75rem; height: 2.75rem; min-height: 2.75rem; padding: 0; font-size: 1.3rem; line-height: 1; }
		.live .setform .stepper input { min-height: 2.75rem; min-width: 0; width: 100%; padding: .2rem .15rem; text-align: center; font-weight: 600; appearance: textfield; }
		.live .setform .stepper input::-webkit-inner-spin-button, .live .setform .stepper input::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
		.live .setform .plates { order: 4; font-size: .9rem; line-height: 1.3; }
		.live .setform .rir { order: 2; gap: .25rem; }
		.live .setform .rir legend { font-size: .95rem; line-height: 1.25; margin-bottom: .05rem; }
		.live .setform .submit { order: 3; }
		.live > .donecard { padding: .75rem; gap: .5rem; }
		.live > .donecard h1 { font-size: 1.5rem; }
	}
	@media (max-width: 350px) { .live .setform { grid-template-columns: minmax(0, 1fr); } }
</style>
