<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { motionOf } from '#lib/body/moves.ts';
	import { BY_ID } from '#lib/data/exercises.ts';
	import { GROUPS, loads, type Group, type Load } from '#lib/data/muscles.ts';
	import type { Item, Session } from '#lib/data/plan.ts';
	import { DAYS, DAYS_SHORT, isGentle } from '#lib/data/profile.ts';
	import { dayIndex, isHold, isStale, minutesOf, nextTarget, plannedSets, REFS, repRange, shorten, thisWeek, weekStart, type Slot } from '#lib/data/program.ts';
	import { dayKey } from '#lib/data/nutrition.ts';
	import { lighten, readiness, sleepGoal } from '#lib/data/recovery.ts';
	import { show } from '#lib/stage.svelte.ts';
	import Ask from '#lib/ui/Ask.svelte';
	import { draft } from '#lib/workout.svelte.ts';

	let ready = $state(false);
	let now = $state(0);
	onMount(() => {
		ready = true;
		now = Date.now();
		const refresh = () => { now = Date.now(); };
		document.addEventListener('visibilitychange', refresh);
		return () => document.removeEventListener('visibilitychange', refresh);
	});

	const profile = $derived(draft.profile);
	const program = $derived(draft.program);
	const history = $derived(draft.history);
	const active = $derived(draft.active);
	const slots: Slot[] = $derived(profile && program ? thisWeek(profile, program, history, now) : []);
	const todaySlot = $derived(slots.find((s) => s.state === 'today'));
	const nextSlot = $derived(slots.find((s) => s.state === 'next'));
	const todayPlan = $derived(todaySlot && program ? program.days[todaySlot.plan] : undefined);
	const nextPlan = $derived(nextSlot && program ? program.days[nextSlot.plan] : undefined);
	const recover = $derived(readiness(draft.days, now, sleepGoal(profile)));
	const items: Item[] = $derived(todayPlan ? todayPlan.items : []);
	const doneToday = $derived(slots.some((s) => s.state === 'done' && s.day === dayIndex(now)));
	const weekFinished = $derived(slots.some((s) => s.state === 'done') && !slots.some((s) => s.state === 'dropped'));

	const todayRows = $derived.by(() => {
		const p = profile;
		const plan = todayPlan;
		if (!p || !plan) return [];
		return plan.items.flatMap((item) => {
			const e = BY_ID.get(item.id);
			if (!e) return [];
			const [lo, hi] = repRange(item.reps);
			const target = nextTarget(e, item, history, isGentle(p));
			const detail = isHold(e)
				? `${item.sets.toLocaleString('vi-VN')} hiệp × ${item.reps.toLocaleString('vi-VN')} nhịp thở`
				: `${item.sets.toLocaleString('vi-VN')} hiệp × ${lo.toLocaleString('vi-VN')}–${hi.toLocaleString('vi-VN')} lần`;
			return [{ e, detail: target.kg > 0 ? `${detail}, gợi ý ${target.kg.toLocaleString('vi-VN')} kg × ${target.reps.toLocaleString('vi-VN')}` : detail }];
		});
	});

	const weekRows = $derived.by(() => {
		const todayIdx = dayIndex(now);
		return DAYS.map((name, d) => {
			const slot = slots.find((s) => s.day === d && s.state !== 'dropped');
			if (!slot || !program) return { d, name, title: 'Nghỉ', status: '', current: d === todayIdx };
			const plan = program.days[slot.plan];
			const status = slot.state === 'done' ? 'Đã tập' : slot.state === 'today' ? 'Hôm nay' : slot.moved ? `Dời từ ${DAYS_SHORT[slot.from ?? 0]}` : '';
			return { d, name, title: plan.title, status, current: d === todayIdx };
		});
	});

	const droppedTitles = $derived.by(() => {
		const prog = program;
		if (!prog) return [];
		return slots.filter((s) => s.state === 'dropped').map((s) => prog.days[s.plan].title);
	});

	function doneSets(sessions: Session[], from: number): Map<Group, number> {
		const out = new Map<Group, number>();
		for (const s of sessions) if (s.at >= from) for (const it of s.items) {
			const e = BY_ID.get(it.id);
			if (!e) continue;
			const n = it.sets.length;
			for (const g of e.p) out.set(g, (out.get(g) ?? 0) + n);
			for (const g of e.s) out.set(g, (out.get(g) ?? 0) + n / 2);
		}
		return out;
	}

	const volumeRows = $derived.by(() => {
		const prog = program;
		if (!prog) return [];
		const done = doneSets(history, weekStart(now));
		// Lập lịch giữa tuần thì tuần này chỉ có vài buổi: chỉ đếm những buổi thật sự có trong lịch
		return plannedSets(slots.length ? slots.map((s) => prog.days[s.plan]).filter(Boolean) : prog.days)
			.filter(([, planned]) => planned >= 2)
			.map(([group, planned]) => {
				const d = done.get(group) ?? 0;
				return { group, planned, done: d, width: Math.min(100, (d / planned) * 100) };
			});
	});

	const shownItems: Item[] = $derived.by(() => {
		if (todayPlan) return todayPlan.items;
		if (nextPlan) return nextPlan.items;
		return program ? program.days.flatMap((d) => d.items) : [];
	});

	const coverage: Load[] = $derived.by(() => {
		const best = new Map<string, Load>();
		for (const it of shownItems) { const e = BY_ID.get(it.id); if (e) for (const l of loads(e.p, e.s, motionOf(e))) if ((best.get(l.muscle.id)?.level ?? 0) < l.level) best.set(l.muscle.id, l); }
		return [...best.values()];
	});

	$effect(() => {
		if (!ready) return;
		show({ kind: 'groups', loads: coverage });
	});

	const begin = (plan: number, list: Item[]) => {
		draft.startPlan(plan, $state.snapshot(list));
		void goto(resolve('/buoi-tap'));
	};
	const beginToday = (list: Item[]) => {
		if (!todaySlot) return;
		begin(todaySlot.plan, list);
	};
	const beginNext = () => {
		if (!nextSlot || !nextPlan) return;
		begin(nextSlot.plan, nextPlan.items);
	};
</script>

<svelte:head><title>Tuần này | Proven Reps</title></svelte:head>

{#if ready}
	<div class="stack">
		{#if !profile || !program}
			<h1>Tuần này</h1>
			<p>Trả lời 10 câu, khoảng 2 phút, để có lịch tập hợp với giờ rảnh của bạn.</p>
			<a class="button solid" href={resolve('/bat-dau')}>Lập kế hoạch</a>
		{:else}
			{#if active}
				<div class="resume">
					<p>Bạn đang tập dở một buổi.</p>
					<a class="button solid" href={resolve('/buoi-tap')}>Tập tiếp</a>
				</div>
			{/if}

			<section class="card">
				{#if todaySlot && todayPlan}
					<h1>Hôm nay: {todayPlan.title}</h1>
					<p>{profile.time}, khoảng {minutesOf(todayPlan.items).toLocaleString('vi-VN')} phút</p>
					{#if todaySlot.moved}
						<p class="note">Dời từ {DAYS[todaySlot.from ?? 0].toLowerCase()} sang.{profile.fallback === 'short' ? ' Bạn đã hẹn: bận thì tập bản 15 phút, vẫn hơn là bỏ.' : ''}</p>
					{/if}
					{#if recover.level === 'light' || recover.level === 'rest'}
						<p class="note">{recover.text} {recover.reasons.map((r, i) => (i ? r.toLowerCase() : r)).join(', ')}.</p>
					{/if}
					{#if todayRows.length}
						<ol class="exercises">
							{#each todayRows as row (row.e.id)}
								<li>
									<a href={resolve('/bai-tap/[id]', { id: row.e.id })}>{row.e.vi}</a>
									<span>{row.detail}</span>
								</li>
							{/each}
						</ol>
					{/if}
					{#if items.length}
						{#if !active}
							<div class="row">
								<button class="solid" onclick={() => beginToday(items)}>Bắt đầu tập</button>
								{#if recover.level === 'light' || recover.level === 'rest'}
									<button onclick={() => beginToday(lighten(items))}>Tập bản nhẹ</button>
								{/if}
								{#if profile.minutes !== 15}
									<button onclick={() => beginToday(shorten(items))}>Hôm nay chỉ có 15 phút</button>
								{/if}
							</div>
						{/if}
					{:else}
						<p>Không có bài nào hợp với hồ sơ này. <a href={resolve('/ho-so')}>Sửa hồ sơ</a></p>
					{/if}
					{#if recover.level === 'unknown' && !draft.days[dayKey(now)]}
						<p class="note"><a href={resolve('/an-ngu')}>Ghi giấc ngủ và độ mỏi</a> để biết hôm nay nên tập nặng hay nhẹ.</p>
					{/if}
				{:else if nextSlot && nextPlan}
					<h1>{doneToday ? 'Xong buổi hôm nay' : 'Hôm nay nghỉ'}</h1>
					<p>Buổi tới: {DAYS[nextSlot.day].toLowerCase()}, {nextPlan.title}.</p>
					{#if !doneToday && !active}
						<div class="row">
							<button onclick={beginNext}>Tập luôn hôm nay</button>
						</div>
					{/if}
				{:else if !slots.length}
					<h1>Bắt đầu từ thứ hai tới</h1>
					<p>Tuần này không còn ngày tập nào trong lịch của bạn.</p>
					{#if !active && program.days[0]?.items.length}
						<div class="row"><button onclick={() => begin(0, program.days[0].items)}>Tập luôn hôm nay</button></div>
					{/if}
				{:else}
					<h1>{weekFinished ? 'Xong tuần này' : 'Hết ngày rảnh trong tuần'}</h1>
					<p>Tuần mới bắt đầu vào thứ hai.</p>
				{/if}
			</section>

			<section>
				<h2>Lịch tuần</h2>
				<ul class="week">
					{#each weekRows as row (row.d)}
						<li class={{ current: row.current }} aria-current={row.current ? 'date' : undefined}>
							<span class="day">{row.name}</span>
							<span class="title">{row.title}</span>
							<span class="status">{row.status}</span>
						</li>
					{/each}
				</ul>
				{#if droppedTitles.length}
					<p class="note dropped">Tuần này không còn ngày rảnh cho {droppedTitles.join(', ')}. Bỏ qua cũng được, tuần sau tập tiếp.</p>
				{/if}
			</section>

			<section>
				<h2>Hiệp mỗi nhóm cơ tuần này</h2>
				<p><a href={resolve('/tien-bo')}>Xem tiến bộ và cơ đã hồi phục</a></p>
				<ul class="volume">
					{#each volumeRows as row (row.group)}
						<li>
							<span>{GROUPS[row.group]}</span>
							<span class="track" aria-hidden="true"><span class="fill" style:width="{row.width}%"></span></span>
							<span class="count">{row.done.toLocaleString('vi-VN')} / {row.planned.toLocaleString('vi-VN')}</span>
						</li>
					{/each}
				</ul>
			</section>

			<details>
				<summary>Vì sao xếp như vậy</summary>
				<ul class="why">
					{#each program.why as w (w.text)}
						<li>
							{w.text}
							{#if w.ref}{' '}<a href={REFS[w.ref].url} rel="noreferrer">{REFS[w.ref].vi}</a>
							{/if}
						</li>
					{/each}
				</ul>
			</details>

			<div class="stale">
				{#if isStale(program, now)}<p class="note">Kế hoạch này đã chạy hơn 6 tuần. Đổi bài cho đỡ nhàm nhé.</p>{/if}
				<div class="row">
					<button disabled={!!active} onclick={() => draft.rebuild()}>Đổi bài khác</button>
					<a class="button" href={resolve('/ho-so')}>Sửa hồ sơ</a>
				</div>
			</div>
		{/if}
		<Ask place="tuan" />
	</div>
{/if}

<style>
	button, .button { min-height: 2.75rem; }
	a { display: inline-flex; align-items: center; min-height: 2.75rem; }
	.stack > .button { justify-self: start; }
	.resume { background: var(--stock); padding: 1.2rem; display: flex; flex-direction: column; align-items: flex-start; gap: .6rem; }
	.card { background: var(--stock); padding: 1.2rem; display: grid; gap: .8rem; }
	h2 { margin-bottom: .6rem; }
	.exercises { display: grid; gap: .45rem; }
	.exercises li { display: grid; gap: .05rem; }
	.exercises a { font-weight: 700; font-size: 1.1rem; }
	.exercises span { display: block; font-size: .96rem; }
	.row { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
	.week { display: grid; }
	.week li { display: grid; grid-template-columns: 5.2rem minmax(0, 1fr) auto; gap: .6rem; align-items: center; padding: .45rem .6rem; }
	.week li.current { background: var(--stock); }
	.week .day { font-weight: 600; }
	.week .title { min-width: 0; }
	.week .status { font-weight: 600; text-align: right; }
	.dropped { margin-top: .6rem; }
	.volume { display: grid; gap: .35rem; }
	.volume li { display: grid; grid-template-columns: 6rem minmax(0, 1fr) auto; gap: .7rem; align-items: center; }
	.track { display: block; height: .9rem; background: var(--stock); }
	.fill { display: block; height: 100%; background: var(--red); }
	.count { font-weight: 600; font-variant-numeric: tabular-nums; text-align: right; }
	summary { cursor: pointer; padding: .6rem 0; min-height: 2.75rem; }
	.why { display: grid; gap: .4rem; padding: .2rem 0 .7rem; max-width: 62ch; }
	.stale { display: flex; flex-direction: column; align-items: flex-start; gap: .5rem; }
	@media (max-width: 420px) {
		.week li { grid-template-columns: 4.7rem minmax(0, 1fr) auto; gap: .4rem; padding: .45rem .4rem; }
		.volume li { grid-template-columns: 5.2rem minmax(0, 1fr) auto; gap: .5rem; }
	}
</style>
