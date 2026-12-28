<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { ALLERGENS, DISH, eat, favourites, findDishes, KINDS, proteinIdeas, type Dish } from '#lib/data/foods.ts';
	import { advice, dayKey, eatenSum, mealName, MEALS, plus, targets, trend, weightNow, type Macro, type MealId, ZERO } from '#lib/data/nutrition.ts';
	import { recovery } from '#lib/data/progress.ts';
	import { looksLikeMeal, parseMeal } from '#lib/data/quickadd.ts';
	import { bedtime, ENERGY, readiness, SLEEP_REF, sleepGoal, sleepWeek, SORE } from '#lib/data/recovery.ts';
	import { shot } from '#lib/shot.svelte.ts';
	import { show } from '#lib/stage.svelte.ts';
	import Ask from '#lib/ui/Ask.svelte';
	import Snap from '#lib/ui/Snap.svelte';
	import { draft } from '#lib/workout.svelte.ts';

	const MEAL_KEYS = Object.keys(MEALS) as MealId[];
	const QTY = [0.5, 1, 1.5, 2];
	const n0 = (x: number) => Math.round(x).toLocaleString('vi-VN');
	const n1 = (x: number) => x.toLocaleString('vi-VN', { maximumFractionDigits: 1 });

	let ready = $state(false);
	let now = $state(0);
	let back = $state(0);
	let meal = $state<MealId>('trua');
	let q = $state('');
	let kind = $state('');
	let open = $state('');
	let qty = $state(1);
	let opts = $state<number[]>([]);
	let own = $state<{ vi: string; kcal: number | null; p: number | null }>({ vi: '', kcal: null, p: null });
	let body = $state<{ cm: number | null; kg: number | null }>({ cm: null, kg: null });
	let said = $state('');
	let view = $state<'eat' | 'rest'>('eat');

	const mealAt = (h: number): MealId => (h < 10 ? 'sang' : h < 15 ? 'trua' : h < 17 ? 'phu' : 'toi');
	onMount(() => {
		ready = true;
		now = Date.now();
		let usual = mealAt(new Date().getHours());
		meal = usual;
		body = { cm: draft.profile?.cm ?? null, kg: draft.profile?.kg ?? null };
		// Mở app từ sáng rồi trưa quay lại: đổi sang bữa của giờ này, trừ khi vẫn trong cùng bữa
		const refresh = () => { now = Date.now(); const m = mealAt(new Date().getHours()); if (m !== usual) meal = usual = m; };
		document.addEventListener('visibilitychange', refresh);
		return () => { document.removeEventListener('visibilitychange', refresh); };
	});

	// Trên máy tính, hình 3D tô những cơ còn đang hồi phục
	const tired = $derived(recovery(draft.history, now).loads);
	$effect(() => { if (ready) show(tired.length ? { kind: 'groups', loads: tired, rest: true } : { kind: 'map', focus: null }); });

	const key = $derived(dayKey(now, back));
	const log = $derived(draft.days[key]);
	const prefs = $derived(draft.prefs);
	const profile = $derived(draft.profile);
	const total = $derived(eatenSum(log));
	const goal = $derived(profile ? targets(profile, draft.days, prefs, now) : null);
	const set = $derived(goal && !('missing' in goal) ? goal : null);
	const tip = $derived(profile ? advice(profile, draft.days, prefs, now) : null);
	const move = $derived(trend(draft.days, now));
	const kgNow = $derived(profile ? weightNow(profile, draft.days, now) : null);
	const often = $derived(favourites(Object.values(draft.days)).filter((d) => findDishes(d.vi, prefs).includes(d)));
	const typing = $derived(!!q.trim() || !!kind);
	const lines = $derived(looksLikeMeal(q) ? parseMeal(q, prefs) : []);
	const known = $derived(lines.filter((l) => l.dish));
	const addLines = () => { for (const l of known) draft.addFood(key, eat(l.dish!, meal, l.qty)); said = `Đã thêm ${known.length} món vào ${mealName(meal)}.`; q = ''; };
	const found = $derived(typing ? findDishes(q, prefs, kind) : often);
	const ideas = $derived(set && back === 0 ? proteinIdeas(set.p - total[1], set.kcal - total[0], prefs) : []);
	const picked = $derived(DISH.get(open));
	const preview: Macro = $derived(picked ? eat(picked, meal, qty, opts).n : [0, 0, 0, 0]);
	const need = $derived(sleepGoal(profile));
	const recover = $derived(readiness(draft.days, now, need));
	const week = $derived(sleepWeek(draft.days, now));
	const dayName = $derived(back === 0 ? 'Hôm nay' : back === 1 ? 'Hôm qua' : new Date(now - back * 864e5).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' }));

	$effect(() => { if (shot.file || shot.live) { view = 'eat'; back = 0; } });
	const brief = (n: Macro) => (prefs.hideKcal ? `${n0(n[1])} g đạm` : `${n0(n[0])} kcal, ${n0(n[1])} g đạm`);
	const choose = (d: Dish) => { open = open === d.id ? '' : d.id; qty = 1; opts = []; };
	const add = (d: Dish, k = 1, o: number[] = []) => { draft.addFood(key, eat(d, meal, k, o)); said = `Đã thêm ${d.vi} vào ${mealName(meal)}.`; open = ''; q = ''; };
	const addOwn = () => {
		if (!own.vi.trim() || own.kcal === null || own.kcal < 0) return;
		draft.addFood(key, { id: '', vi: own.vi.trim(), meal, qty: 1, opts: [], n: [own.kcal, Math.max(0, own.p ?? 0), 0, 0] });
		said = `Đã thêm ${own.vi.trim()}.`;
		own = { vi: '', kcal: null, p: null };
	};
	const mark = (f: 'sore' | 'energy', v: number) => draft.setDay(key, { [f]: log?.[f] === v ? undefined : v });
	const number = (s: string, lo: number, hi: number) => { const v = Number(s.replace(',', '.')); return s.trim() && v >= lo && v <= hi ? v : undefined; };
	const bodyOk = $derived(!!body.cm && body.cm >= 120 && body.cm <= 230 && !!body.kg && body.kg >= 30 && body.kg <= 250);
	const apply = () => { if (!tip) return; prefs.adjust = Math.max(-400, Math.min(500, prefs.adjust + tip.change)); prefs.adjustedAt = now; draft.save(); };
</script>

<svelte:head><title>Dinh dưỡng | Proven Reps</title><meta name="description" content="Ghi bữa ăn Việt, giấc ngủ và độ mỏi, biết còn thiếu bao nhiêu đạm và hôm nay nên tập nặng hay nhẹ." /></svelte:head>

{#snippet bar(name: string, have: number, want: number, unit: string)}
	<div class="bar">
		<span class="name">{name}</span>
		<span class="track" aria-hidden="true"><span class="fill" style:width="{Math.min(100, (have / want) * 100)}%"></span></span>
		<span class="count">{n0(have)} / {n0(want)} {unit}</span>
	</div>
{/snippet}

{#snippet meals()}
	<div class="picks" role="group" aria-label="Bữa">
		{#each MEAL_KEYS as m (m)}<button aria-pressed={meal === m} onclick={() => (meal = m)}>{MEALS[m]}</button>{/each}
	</div>
{/snippet}

{#if ready}
	<div class="stack">
		<div class="date">
			<h1>{dayName}</h1>
			<div class="row">
				<button onclick={() => (back += 1)} disabled={back >= 60}>Ngày trước</button>
				{#if back > 0}<button onclick={() => (back -= 1)}>Ngày sau</button>{/if}
			</div>
		</div>

		<div class="tabs" role="group" aria-label="Phần xem">
			<button aria-pressed={view === 'eat'} onclick={() => (view = 'eat')}>Ăn uống</button>
			<button aria-pressed={view === 'rest'} onclick={() => (view = 'rest')}>Ngủ và cân nặng</button>
		</div>

		{#if view === 'eat'}
		<section class="photo">
			<h2>Chụp món, ra calo</h2>
			<p>Chụp đĩa đồ ăn, app đoán món và ước lượng kcal, đạm. Ảnh không rời khỏi máy bạn.</p>
			<Snap {meal} {prefs} onsave={(e) => { draft.addFood(key, e); said = `Đã thêm ${e.vi} vào ${mealName(meal)}.`; }} />
			{@render meals()}
		</section>
		<section class="card">
			{#if !profile}
				<p>Trả lời 10 câu để app tính lượng đạm và calo cho bạn. Chưa có hồ sơ vẫn ghi bữa ăn được.</p>
				<a class="button solid" href={resolve('/bat-dau')}>Lập hồ sơ</a>
			{:else if goal && 'missing' in goal}
				{#if goal.missing === 'body'}
					{#if profile.sex && profile.born}
						<p>Cần chiều cao và cân nặng để tính lượng đạm và calo.</p>
						<form class="two" onsubmit={(e) => { e.preventDefault(); if (bodyOk) draft.setBody(body.cm!, body.kg!); }}>
							<label>Chiều cao (cm)<input type="number" inputmode="decimal" min="120" max="230" step="any" bind:value={body.cm} /></label>
							<label>Cân nặng (kg)<input type="number" inputmode="decimal" min="30" max="250" step="any" bind:value={body.kg} /></label>
							<button class="solid" disabled={!bodyOk}>Tính cho tôi</button>
						</form>
					{:else}
						<p>Hồ sơ còn thiếu giới tính hoặc năm sinh. <a href={resolve('/bat-dau')}>Sửa câu trả lời</a></p>
					{/if}
				{:else if goal.missing === 'minor'}
					<p>Dưới 18 tuổi cơ thể còn lớn nên app không đặt mức calo. Hãy ăn đủ bữa, bữa nào cũng có món đạm và rau.</p>
				{:else}
					<p>{goal.text}</p>
				{/if}
				{#if total[0] > 0}<p>Đã ăn: {brief(total)}.</p>{/if}
			{:else if set}
				{@render bar('Đạm', total[1], set.p, 'g')}
				{#if !prefs.hideKcal}
					{@render bar('Calo', total[0], set.kcal, 'kcal')}
					<p class="note">Tinh bột {n0(total[2])} g, béo {n0(total[3])} g. Gợi ý khoảng {n0(set.c)} g tinh bột và {n0(set.f[0])}–{n0(set.f[1])} g béo.</p>
				{/if}
				{#each set.notes as t (t)}<p class="note">{t}</p>{/each}
			{/if}
		</section>

		<section>
			<h2>Hoặc gõ tên món</h2>
			{@render meals()}
			<div class="find">
				<input type="search" bind:value={q} placeholder="pho bo, hoặc: 2 bát cơm, 1 trứng luộc" aria-label="Tìm món hoặc gõ cả bữa" />
				{#if !lines.length}<select bind:value={kind} aria-label="Loại món"><option value="">Mọi loại</option>{#each Object.entries(KINDS) as [k, v] (k)}<option value={k}>{v}</option>{/each}</select>{/if}
			</div>
			<p class="said" role="status">{said}</p>
			{#if lines.length}
				<ul class="dishes">
					{#each lines as l, i (i)}<li>{#if l.dish}<span class="what"><b>{l.dish.vi}</b><span>{n1(l.qty)} × {l.dish.serving}, {brief(eat(l.dish, meal, l.qty).n)}</span></span>{:else}<span class="what"><b>{l.text}</b><span>Chưa có món này</span></span>{/if}</li>{/each}
				</ul>
				{#if known.length}<button class="solid" onclick={addLines}>Thêm {known.length} món vào {mealName(meal)}, {brief(known.reduce<Macro>((t, l) => plus(t, eat(l.dish!, meal, l.qty).n), ZERO))}</button>{/if}
			{/if}
			{#if !typing && often.length}<h3>Món bạn hay ăn</h3>{/if}
			{#if !lines.length}<ul class="dishes">
				{#each found as d (d.id)}
					<li>
						<button class="what plain" aria-expanded={open === d.id} onclick={() => choose(d)}><b>{d.vi}</b><span>{d.serving}, {brief(d.n)}</span></button>
						<button onclick={() => add(d)} aria-label="Thêm {d.vi}">Thêm</button>
						{#if open === d.id}
							<div class="tune">
								<div class="picks" role="group" aria-label="Khẩu phần">
									{#each QTY as k (k)}<button aria-pressed={qty === k} onclick={() => (qty = k)}>{n1(k)} phần</button>{/each}
								</div>
								{#each d.options as o, i (o.vi)}<label class="check"><input type="checkbox" value={i} bind:group={opts} />{o.vi}</label>{/each}
								<button class="solid" onclick={() => add(d, qty, opts)}>Thêm {brief(preview)}</button>
							</div>
						{/if}
					</li>
				{:else}
					{#if typing}<li class="none">Chưa có món này. Bạn tự nhập ở dưới.</li>{/if}
				{/each}
			</ul>{/if}
			<details>
				<summary>Tự nhập món khác</summary>
				<form class="two" onsubmit={(e) => { e.preventDefault(); addOwn(); }}>
					<label class="wide">Tên món<input type="text" bind:value={own.vi} maxlength="60" /></label>
					<label>Calo (kcal)<input type="number" inputmode="decimal" min="0" max="5000" step="any" bind:value={own.kcal} /></label>
					<label>Đạm (g)<input type="number" inputmode="decimal" min="0" max="400" step="any" bind:value={own.p} /></label>
					<button class="solid" disabled={!own.vi.trim() || own.kcal === null}>Thêm món</button>
				</form>
			</details>
		</section>

		{#if ideas.length && set}
			<section>
				<h2>Còn thiếu {n0(set.p - total[1])} g đạm</h2>
				<ul class="dishes">
					{#each ideas as d (d.id)}
						<li><span class="what"><b>{d.vi}</b><span>{d.serving}, {brief(d.n)}</span></span><button onclick={() => add(d)} aria-label="Thêm {d.vi}">Thêm</button></li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if log?.eaten.length}
			<section>
				<h2>Đã ăn</h2>
				{#each MEAL_KEYS as m (m)}
					{const rows = $derived(log.eaten.map((e, i) => ({ e, i })).filter((r) => r.e.meal === m))}
					{#if rows.length}
						<h3>{MEALS[m]}</h3>
						<ul class="dishes">
							{#each rows as { e, i } (i)}
								<li><span class="what"><b>{e.vi}{e.qty === 1 ? '' : `, ${n1(e.qty)} phần`}</b><span>{brief(e.n)}</span></span><button onclick={() => draft.removeFood(key, i)} aria-label="Xoá {e.vi}">Xoá</button></li>
							{/each}
						</ul>
					{/if}
				{/each}
			</section>
		{/if}

		<details>
			<summary>Kiểu ăn và dị ứng</summary>
			<div class="prefs">
				<label class="check"><input type="checkbox" bind:checked={prefs.veg} onchange={() => draft.save()} />Ăn chay (không thịt, cá, trứng)</label>
				<label class="check"><input type="checkbox" bind:checked={prefs.hideKcal} onchange={() => draft.save()} />Ẩn calo, chỉ xem đạm</label>
				<fieldset><legend>Không ăn được</legend><div class="checks">{#each Object.entries(ALLERGENS) as [k, v] (k)}<label class="check"><input type="checkbox" value={k} bind:group={prefs.avoid} onchange={() => draft.save()} />{v}</label>{/each}</div></fieldset>
				<p class="note">Lọc theo nguyên liệu thường gặp. Quán có thể nấu khác, nên người dị ứng nặng vẫn phải hỏi lại.</p>
			</div>
		</details>
		<p class="note">Số của mỗi món là ước tính từ nguyên liệu và khẩu phần thông thường, thực tế mỗi quán một khác. <a href={resolve('/nguon')}>Cách tính</a></p>
		<Ask place="an-ngu" />
		{:else}
		<section class="rest">
			<h2>Ngủ và hồi phục</h2>
			<label class="short">Đêm qua ngủ mấy tiếng?
				<input type="number" inputmode="decimal" min="0" max="24" step="0.5" value={log?.sleep ?? ''} onchange={(e) => draft.setDay(key, { sleep: number(e.currentTarget.value, 0, 24) })} />
			</label>
			<fieldset><legend>Cơ có mỏi không?</legend><div class="picks">{#each SORE as s, i (s)}<button aria-pressed={log?.sore === i} onclick={() => mark('sore', i)}>{s}</button>{/each}</div></fieldset>
			<fieldset><legend>Sức hôm nay?</legend><div class="picks">{#each ENERGY as s, i (s)}<button aria-pressed={log?.energy === i} onclick={() => mark('energy', i)}>{s}</button>{/each}</div></fieldset>
			{#if back === 0 && recover.level !== 'unknown'}
				<div class={['verdict', recover.level]} role="status"><p><b>{recover.text}</b></p>{#if recover.reasons.length}<p>{recover.reasons.map((r, i) => (i ? r.toLowerCase() : r)).join(', ')}.</p>{/if}</div>
			{/if}
			{#if week.avg !== null}<p>Trung bình 7 đêm gần nhất: {n1(week.avg)} giờ. Nên đạt ít nhất {need} giờ.</p>{/if}
			<label class="short">Giờ phải dậy<input type="time" value={prefs.wake} onchange={(e) => { if (e.currentTarget.value) { prefs.wake = e.currentTarget.value; draft.save(); } }} /></label>
			<p>Muốn ngủ đủ thì lên giường lúc <b>{bedtime(prefs.wake, need)}</b>. <a href={SLEEP_REF.url} rel="noreferrer">{SLEEP_REF.vi}</a></p>
		</section>

		<section class="rest">
			<h2>Cân nặng</h2>
			<label class="short">Cân sáng nay (kg)
				<input type="number" inputmode="decimal" min="25" max="300" step="0.1" value={log?.kg ?? ''} onchange={(e) => draft.setDay(key, { kg: number(e.currentTarget.value, 25, 300) })} />
			</label>
			{#if tip}
				<p>{tip.text}</p>
				{#if tip.change}<button onclick={apply}>Đổi mục tiêu {tip.change > 0 ? 'thêm' : 'bớt'} {n0(Math.abs(tip.change))} kcal</button>{/if}
			{:else if move}
				<p>Trung bình tuần này {n1(move.to)} kg, tuần trước {n1(move.from)} kg.</p>
			{:else}
				<p class="note">Cân 2–3 buổi sáng mỗi tuần. Đủ hai tuần thì app so trung bình và chỉnh calo cho đúng cơ thể bạn{kgNow ? `, hiện đang tính theo ${n1(kgNow)} kg` : ''}.</p>
			{/if}
		</section>
		<Ask place="ngu" />
		{/if}
	</div>
{/if}

<style>
	button, .button { min-height: 2.75rem; }
	h2 { margin-bottom: .6rem; }
	h3 { margin: .6rem 0 .1rem; }
	.date { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .6rem; }
	.tabs { display: grid; grid-template-columns: 1fr 1fr; }
	.tabs button + button { border-left: 0; }
	.row, .picks { display: flex; flex-wrap: wrap; gap: .4rem; }
	.card { background: var(--stock); padding: 1.2rem; display: grid; gap: .7rem; justify-items: start; }
	.card > :global(*) { width: 100%; }
	.card > .button { width: auto; }
	.bar { display: grid; grid-template-columns: 3rem minmax(0, 1fr) auto; gap: .7rem; align-items: center; font-weight: 600; }
	.track { display: block; height: 1.1rem; background: var(--paper); }
	.fill { display: block; height: 100%; background: var(--ink); }
	.count { font-variant-numeric: tabular-nums; }
	.two { display: grid; grid-template-columns: 1fr 1fr; gap: .7rem; }
	.two button, .wide { grid-column: 1 / -1; justify-self: start; }
	.wide { width: 100%; }
	label { font-weight: 600; display: grid; gap: .2rem; }
	.find { display: grid; grid-template-columns: minmax(0, 1fr) 9.5rem; gap: .5rem; margin-top: .6rem; }
	input, select { min-height: 2.75rem; }
	input[type='time'] { background: #fafbf0; border: 2px solid var(--ink); padding: .35rem .6rem; }
	input[type='checkbox'] { min-height: 0; flex: none; }
	.said { margin-top: .4rem; }
	.dishes { display: grid; }
	.dishes li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .2rem .8rem; align-items: center; padding: .3rem 0; border-bottom: 1px solid var(--stock-2); }
	.dishes .none { display: block; border: 0; }
	.what { display: grid; justify-content: start; justify-items: start; text-align: left; font-weight: 400; line-height: 1.35; }
	.what.plain { border: 0; background: none; padding: 0; }
	.what.plain:hover b { text-decoration: underline; }
	.tune { grid-column: 1 / -1; background: var(--stock); padding: .8rem; display: grid; gap: .5rem; justify-items: start; }
	.check { display: flex; align-items: center; gap: .6rem; font-weight: 400; min-height: 2.4rem; }
	button[aria-pressed='true'] { background: var(--ink); color: var(--paper); }
	fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
	legend { font-weight: 600; padding: 0 0 .3rem; }
	.rest { display: grid; gap: .8rem; justify-items: start; }
	.rest h2 { margin: 0; }
	.short { width: min(100%, 14rem); }
	.verdict { background: var(--stock); padding: .8rem 1rem; width: 100%; }
	.verdict.light { background: var(--ochre); }
	.verdict.rest { background: var(--red); color: #fff; display: block; }
	summary { cursor: pointer; padding: .6rem 0; min-height: 2.75rem; font-weight: 600; }
	.prefs { display: grid; gap: .5rem; }
	.checks { display: grid; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); }
</style>
