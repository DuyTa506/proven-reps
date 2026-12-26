<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { MOTIONS } from '#lib/body/motions.ts';
	import { BY_ID, type Exercise } from '#lib/data/exercises.ts';
	import { GROUPS, loads, muscleOf, musclesIn, type Group, type Load } from '#lib/data/muscles.ts';
	import type { Item } from '#lib/data/plan.ts';
	import {
		blankProfile, DAYS, DAYS_SHORT, EXPS, freeDays, GOALS, HEALTH, HOME_KIT, JOBS, MINUTES, needsDoctor,
		PAINS, PARTS_OF_DAY, PLACES, PRIORITIES, problem, SPLITS, STEPS, suggestDays, suggestTime,
		type GoalId, type HealthId, type PainId, type PartOfDay, type Profile, type SplitId, type Step
	} from '#lib/data/profile.ts';
	import { buildProgram, isHold, minutesOf, REFS, repRange, type Program } from '#lib/data/program.ts';
	import { show, stage } from '#lib/stage.svelte.ts';
	import { draft } from '#lib/workout.svelte.ts';

	const KEY = 'pr.form';
	const Q: Record<Step, { q: string; why: string }> = {
		goal: { q: 'Bạn tập để làm gì?', why: 'Mục tiêu quyết định số lần, mức tạ và thời gian nghỉ.' },
		you: { q: 'Vài điều về bạn', why: 'Tuổi dùng để chọn bài an toàn. Chiều cao và cân nặng để dành cho phần tính calo và đạm sắp có, có thể bỏ trống.' },
		job: { q: 'Công việc của bạn thế nào?', why: 'Việc nặng thì cần tập ít hiệp hơn để kịp hồi phục.' },
		exp: { q: 'Bạn tập tạ được bao lâu rồi?', why: 'Người mới cần ít hiệp hơn mà vẫn tiến bộ.' },
		slots: { q: 'Bạn rảnh lúc nào?', why: 'Buổi tập được xếp vào đúng những ô này. Lỡ buổi thì app dời sang ô rảnh khác.' },
		minutes: { q: 'Mỗi buổi bạn có bao nhiêu phút?', why: 'Tính cả khởi động và nghỉ giữa hiệp.' },
		place: { q: 'Bạn tập ở đâu?', why: 'Chỉ gợi ý bài làm được với dụng cụ bạn có.' },
		health: { q: 'Cơ thể có chỗ nào cần để ý không?', why: 'Để bỏ những bài dồn tải vào chỗ đau. Câu trả lời chỉ nằm trên máy này.' },
		priority: { q: 'Bạn muốn ưu tiên nhóm cơ nào?', why: 'Nhóm ưu tiên được thêm khoảng 4 hiệp mỗi tuần. Chọn tối đa 2, hoặc bỏ qua để cân đối toàn thân.' },
		commit: { q: 'Bạn hẹn với mình lúc nào?', why: 'Hẹn rõ ngày, giờ và cách xử lý khi bận giúp tập đều hơn.' }
	};

	const GOAL_KEYS = Object.keys(GOALS) as GoalId[];
	const JOB_KEYS = Object.keys(JOBS) as (keyof typeof JOBS)[];
	const EXP_KEYS = Object.keys(EXPS) as (keyof typeof EXPS)[];
	const PLACE_KEYS = Object.keys(PLACES) as (keyof typeof PLACES)[];
	const KIT_KEYS = Object.keys(HOME_KIT) as (keyof typeof HOME_KIT)[];
	const PART_KEYS = Object.keys(PARTS_OF_DAY) as PartOfDay[];
	const PAIN_KEYS = Object.keys(PAINS) as PainId[];
	const SPLIT_KEYS = Object.keys(SPLITS) as SplitId[];
	const HEALTH_KEYS = Object.keys(HEALTH) as HealthId[];

	let ready = $state(false);
	let i = $state(0);
	let p = $state<Profile>(blankProfile());
	let editing = $state(false);
	let tried = $state(false);
	let saveFailed = $state(false);
	let timeTouched = $state(false);
	let seed = $state(String(Date.now()));

	let root = $state<HTMLElement>();

	const step = $derived(i < STEPS.length ? STEPS[i] : null);
	const msg = $derived(step ? problem(step, plainProfile()) : '');
	const program = $derived.by(() => (i === STEPS.length ? buildProgram(plainProfile(), seed) : null));
	const allEmpty = $derived(program ? program.days.every((d) => d.items.length === 0) : false);
	const urgent = $derived(p.health.includes('chest') || p.health.includes('dizzy') || p.health.includes('heart'));
	const dayList = $derived(p.days.length ? [...p.days].sort((a, b) => a - b).map((d) => DAYS[d].toLowerCase()).join(', ') : 'vào ngày bạn chọn');

	const painLoads = $derived.by(() => {
		const out: Load[] = [];
		for (const x of p.pain) for (const g of PAINS[x].groups) for (const muscle of musclesIn(g)) out.push({ muscle, level: 1 });
		return out;
	});
	const priorityLoads = $derived.by(() => {
		const out: Load[] = [];
		for (const g of p.priority) for (const muscle of musclesIn(g)) out.push({ muscle, level: 1 });
		return out;
	});
	const weekLoads = $derived.by(() => {
		const best = new Map<string, Load>();
		if (program) {
			for (const d of program.days) for (const it of d.items) {
				const e = BY_ID.get(it.id);
				if (!e) continue;
				for (const l of loads(e.p, e.s, MOTIONS[e.m])) if ((best.get(l.muscle.id)?.level ?? 0) < l.level) best.set(l.muscle.id, l);
			}
		}
		return [...best.values()];
	});

	function fixNum(v: number | null | undefined): number | null {
		return typeof v === 'number' && Number.isFinite(v) ? v : null;
	}

	function plainProfile(): Profile {
		const s = $state.snapshot(p) as Profile;
		return { ...s, name: s.name.trim(), time: s.time || '18:30', born: fixNum(s.born), cm: fixNum(s.cm), kg: fixNum(s.kg) };
	}

	function normalise() {
		p.born = fixNum(p.born);
		p.cm = fixNum(p.cm);
		p.kg = fixNum(p.kg);
	}

	function readForm(): { p: Profile; i: number } | null {
		try {
			const raw = sessionStorage.getItem(KEY);
			if (!raw) return null;
			const d = JSON.parse(raw) as { p?: Partial<Profile>; i?: number } | null;
			if (!d || typeof d.p !== 'object' || d.p === null) return null;
			const b = blankProfile();
			const q: Profile = {
				...b,
				...d.p,
				name: typeof d.p.name === 'string' ? d.p.name : b.name,
				born: fixNum(d.p.born),
				cm: fixNum(d.p.cm),
				kg: fixNum(d.p.kg),
				slots: Array.isArray(d.p.slots) ? d.p.slots : b.slots,
				kit: Array.isArray(d.p.kit) ? d.p.kit : b.kit,
				pain: Array.isArray(d.p.pain) ? d.p.pain : b.pain,
				health: Array.isArray(d.p.health) ? d.p.health : b.health,
				priority: Array.isArray(d.p.priority) ? d.p.priority : b.priority,
				days: Array.isArray(d.p.days) ? d.p.days : b.days
			};
			if (q.goal2 === q.goal) q.goal2 = null;
			const at = typeof d.i === 'number' && Number.isInteger(d.i) && d.i >= 0 && d.i < STEPS.length ? d.i : 0;
			return { p: q, i: at };
		} catch {
			return null;
		}
	}

	function setGoal(k: GoalId) {
		p.goal = k;
		if (p.goal2 === k) p.goal2 = null;
	}

	function setJob(k: keyof typeof JOBS) {
		p.job = k;
		if (k === 'shift') p.flexible = true;
	}

	function toggleSlot(slot: string) {
		p.slots = p.slots.includes(slot) ? p.slots.filter((s) => s !== slot) : [...p.slots, slot];
	}

	function toggleKit(k: string) {
		p.kit = p.kit.includes(k) ? p.kit.filter((x) => x !== k) : [...p.kit, k];
	}

	function togglePain(k: PainId) {
		p.pain = p.pain.includes(k) ? p.pain.filter((x) => x !== k) : [...p.pain, k];
	}

	function togglePainGroup(g: Group) {
		const hit = PAIN_KEYS.find((k) => (PAINS[k].groups as readonly Group[]).includes(g));
		if (hit) togglePain(hit);
	}

	function toggleHealth(k: HealthId) {
		p.health = p.health.includes(k) ? p.health.filter((x) => x !== k) : [...p.health, k];
	}

	function togglePriority(g: Group) {
		if (!PRIORITIES.includes(g)) return;
		if (p.priority.includes(g)) p.priority = p.priority.filter((x) => x !== g);
		else if (p.priority.length < 2) p.priority = [...p.priority, g];
	}

	function toggleDay(d: number) {
		p.days = p.days.includes(d) ? p.days.filter((x) => x !== d) : [...p.days, d].sort((a, b) => a - b);
	}

	async function focusTop() {
		await tick();
		const h = root?.querySelector('h1');
		if (h instanceof HTMLElement) h.focus({ preventScroll: true });
		const m = root?.closest('main');
		if (m) m.scrollTop = 0;
		window.scrollTo(0, 0); // điện thoại cuộn cả trang
	}

	function prepareCommit() {
		const free = freeDays(p);
		if (!p.days.length || (!p.flexible && p.days.some((d) => !free.includes(d)))) p.days = suggestDays(p);
		if (!timeTouched) p.time = suggestTime(p);
	}

	function go(n: number) {
		if (n < STEPS.length && STEPS[n] === 'commit') prepareCommit();
		i = n;
		tried = false;
		void focusTop();
	}

	function next() {
		if (!step) return;
		normalise();
		if (problem(step, plainProfile())) {
			tried = true;
			return;
		}
		if (step === 'commit' && !p.time) p.time = '18:30';
		if (step === 'commit' && p.days.length < SPLITS[p.split].min) p.split = 'auto';
		go(i === STEPS.length - 1 ? STEPS.length : i + 1);
	}

	function skip() {
		if (step === 'job') p.job = blankProfile().job;
		if (step === 'priority') p.priority = [];
		go(i + 1);
	}

	async function start() {
		if (!program || allEmpty) return;
		const nextProgram = $state.snapshot(program) as Program;
		draft.setProfile(plainProfile(), nextProgram);
		if (!draft.saved) {
			saveFailed = true;
			return;
		}
		saveFailed = false;
		try {
			sessionStorage.removeItem(KEY);
		} catch {
			// trình duyệt có thể chặn sessionStorage
		}
		await goto(resolve('/tuan'));
	}

	function shuffle() {
		seed = String(Date.now());
	}

	function doseText(e: Exercise, it: Item) {
		if (isHold(e)) return `${it.sets} hiệp × ${it.reps} nhịp thở`;
		const [lo, hi] = repRange(it.reps);
		return `${it.sets} hiệp × ${lo}–${hi} lần`;
	}

	$effect(() => {
		if (!ready || editing || i >= STEPS.length) return;
		try {
			sessionStorage.setItem(KEY, JSON.stringify({ p: plainProfile(), i }));
		} catch {
			// hết chỗ hoặc bị chặn thì không lưu tạm
		}
	});

	$effect(() => {
		if (!needsDoctor(p)) p.cleared = false;
	});

	$effect(() => {
		if (!ready) return;
		if (i >= STEPS.length) {
			show({ kind: 'groups', loads: weekLoads });
			return;
		}
		const s = STEPS[i];
		if (s === 'health') show({ kind: 'groups', loads: painLoads });
		else if (s === 'priority') show({ kind: 'groups', loads: priorityLoads });
		else show({ kind: 'groups', loads: [] });
	});

	$effect(() => {
		const sid = stage.picked;
		const s = step;
		if (sid < 0 || (s !== 'health' && s !== 'priority')) return;
		const g = muscleOf(sid)?.group ?? null;
		untrack(() => {
			if (g) {
				if (s === 'health') togglePainGroup(g);
				else togglePriority(g);
			}
			stage.picked = -1;
		});
	});

	$effect(() => { stage.quiet = step !== null && step !== 'health' && step !== 'priority'; return () => { stage.quiet = false; }; });

	onMount(() => {
		const existing = draft.profile;
		if (existing) {
			editing = true;
			p = $state.snapshot(existing) as Profile;
			timeTouched = true;
		} else {
			const saved = readForm();
			if (saved) {
				p = saved.p;
				i = saved.i;
				if (STEPS[saved.i] === 'commit') timeTouched = true;
			}
		}
		ready = true;
	});
</script>

<svelte:head>
	<title>Lập kế hoạch | Proven Reps</title>
	<meta name="description" content="Trả lời vài câu để lập kế hoạch tập tuần theo mục tiêu, dụng cụ và thời gian của bạn." />
</svelte:head>

{#if ready}
	<div class="stack" bind:this={root}>
		{#if i === STEPS.length && program}
			<h1 tabindex="-1">Kế hoạch tuần của {p.name.trim() || 'bạn'}</h1>
			<label class="field">Kiểu chia lịch
				<select bind:value={p.split}>
					{#each SPLIT_KEYS as k (k)}<option value={k} disabled={p.days.length < SPLITS[k].min}>{SPLITS[k].vi}{p.days.length < SPLITS[k].min ? ` (cần ${SPLITS[k].min} buổi trở lên)` : ''}</option>{/each}
				</select>
				<span class="hint">{SPLITS[p.split].hint}</span>
			</label>
			<div class="plan">
				{#each program.days as d (d.day)}
					<section class="day">
						<h2>{DAYS[d.day]}: {d.title}</h2>
						{#if d.items.length}
							<p class="note">Khoảng {minutesOf(d.items)} phút</p>
							<ol class="moves">
								{#each d.items as it (it.id)}
									{const e = $derived(BY_ID.get(it.id))}
									{#if e}
										<li>
											<a href={resolve('/bai-tap/[id]', { id: e.id })}>{e.vi}</a>
											<span>{doseText(e, it)}</span>
										</li>
									{/if}
								{/each}
							</ol>
						{:else}
							<p>Không có bài nào hợp với các lựa chọn này.</p>
						{/if}
					</section>
				{/each}
			</div>
			<section class="why-wrap">
				<h2>Vì sao xếp như vậy</h2>
				<ul class="why">
					{#each program.why as w (w.text)}
						{const r = $derived(w.ref ? REFS[w.ref] : null)}
						<li>{w.text}{#if r}{' '}<a href={r.url} rel="noreferrer">{r.vi}</a>{/if}</li>
					{/each}
				</ul>
			</section>
			{#if saveFailed}
				<p class="err" role="alert">Trình duyệt không cho lưu dữ liệu. Tắt chế độ ẩn danh rồi thử lại.</p>
			{/if}
			<div class="actions">
				<button type="button" class="solid" disabled={allEmpty} onclick={start}>Bắt đầu kế hoạch này</button>
				<button type="button" onclick={shuffle}>Đổi bài khác</button>
				<button type="button" onclick={() => { saveFailed = false; go(0); }}>Sửa câu trả lời</button>
			</div>
		{:else if step}
			<div class="head">
				{#if editing}
					<a href={resolve('/tuan')}>Bỏ qua, giữ kế hoạch cũ</a>
				{:else}
					<a href={resolve('/') + '?xem=1'}>Chỉ xem hình cơ</a>
				{/if}
				<div class="prog">
					<progress max={STEPS.length} value={i} aria-label="Tiến độ"></progress>
					<p>Câu {i + 1} trên {STEPS.length}</p>
				</div>
				<h1 tabindex="-1">{Q[step].q}</h1>
				<p class="note">Hỏi để làm gì: {Q[step].why}</p>
			</div>
			<form onsubmit={(e) => { e.preventDefault(); next(); }} novalidate>
				{#if step === 'goal'}
					<fieldset class="opts">
						<legend>Mục tiêu chính</legend>
						{#each GOAL_KEYS as k (k)}
							<label class={['opt', { on: p.goal === k }]}>
								<input type="radio" name="goal" value={k} checked={p.goal === k} onchange={() => setGoal(k)} />
								<span><b>{GOALS[k].vi}</b><small>{GOALS[k].hint}</small></span>
							</label>
						{/each}
					</fieldset>
					<label class="field">Mục tiêu phụ
						<select value={p.goal2 && p.goal2 !== p.goal ? p.goal2 : ''} onchange={(e) => { const v = e.currentTarget.value; p.goal2 = v ? (v as GoalId) : null; }}>
							<option value="">Không có</option>
							{#each GOAL_KEYS.filter((g) => g !== p.goal) as g (g)}
								<option value={g}>{GOALS[g].vi}</option>
							{/each}
						</select>
					</label>
				{:else if step === 'you'}
					<div class="fields">
						<label class="wide">Tên gọi (không bắt buộc)
							<input type="text" bind:value={p.name} placeholder="Để phân biệt khi nhiều người dùng chung máy" />
						</label>
						<fieldset class="wide">
							<legend>Giới tính</legend>
							<div class="btns">
								<button type="button" aria-pressed={p.sex === 'm'} onclick={() => (p.sex = 'm')}>Nam</button>
								<button type="button" aria-pressed={p.sex === 'f'} onclick={() => (p.sex = 'f')}>Nữ</button>
							</div>
						</fieldset>
						<label>Năm sinh
							<input type="number" inputmode="numeric" bind:value={p.born} />
						</label>
						<label>Chiều cao (cm)
							<input type="number" inputmode="numeric" bind:value={p.cm} />
						</label>
						<label>Cân nặng (kg)
							<input type="number" step="0.1" inputmode="decimal" bind:value={p.kg} />
						</label>
					</div>
				{:else if step === 'job'}
					<fieldset class="opts">
						<legend>Công việc</legend>
						{#each JOB_KEYS as k (k)}
							<label class={['opt', { on: p.job === k }]}>
								<input type="radio" name="job" value={k} checked={p.job === k} onchange={() => setJob(k)} />
								<span><b>{JOBS[k].vi}</b><small>{JOBS[k].hint}</small></span>
							</label>
						{/each}
					</fieldset>
				{:else if step === 'exp'}
					<fieldset class="opts">
						<legend>Kinh nghiệm tập tạ</legend>
						{#each EXP_KEYS as k (k)}
							<label class={['opt', { on: p.exp === k }]}>
								<input type="radio" name="exp" value={k} checked={p.exp === k} onchange={() => (p.exp = k)} />
								<span><b>{EXPS[k].vi}</b></span>
							</label>
						{/each}
					</fieldset>
				{:else if step === 'slots'}
					{#if !p.flexible}
						<table class="slots">
							<caption class="sr-only">Những ô bạn thường rảnh trong tuần</caption>
							<thead>
								<tr>
									<th scope="col"><span class="sr-only">Ngày</span></th>
									{#each PART_KEYS as k (k)}<th scope="col">{PARTS_OF_DAY[k].vi}</th>{/each}
								</tr>
							</thead>
							<tbody>
								{#each DAYS_SHORT as s, d (s)}
									<tr>
										<th scope="row">{s}</th>
										{#each PART_KEYS as k (k)}
											{const slot = $derived(`${d}-${k}`)}
											<td>
												<button type="button" class="cell" aria-pressed={p.slots.includes(slot)} aria-label="{PARTS_OF_DAY[k].vi} {DAYS[d]}" onclick={() => toggleSlot(slot)}></button>
											</td>
										{/each}
									</tr>
								{/each}
							</tbody>
						</table>
					{/if}
					<label class="chk"><input type="checkbox" bind:checked={p.flexible} /> Mỗi tuần một khác, tôi chỉ biết số buổi</label>
					{#if p.flexible}
						<fieldset>
							<legend>Số buổi mỗi tuần</legend>
							<div class="btns">
								{#each [1, 2, 3, 4, 5, 6] as n (n)}
									<button type="button" aria-pressed={p.flexDays === n} onclick={() => (p.flexDays = n)}>{n}</button>
								{/each}
							</div>
						</fieldset>
					{/if}
				{:else if step === 'minutes'}
					<fieldset>
						<legend>Số phút mỗi buổi</legend>
						<div class="btns">
							{#each MINUTES as n (n)}
								<button type="button" aria-pressed={p.minutes === n} onclick={() => (p.minutes = n)}>{n} phút</button>
							{/each}
						</div>
					</fieldset>
				{:else if step === 'place'}
					<fieldset class="opts">
						<legend>Nơi tập</legend>
						{#each PLACE_KEYS as k (k)}
							<label class={['opt', { on: p.place === k }]}>
								<input type="radio" name="place" value={k} checked={p.place === k} onchange={() => (p.place = k)} />
								<span><b>{PLACES[k].vi}</b></span>
							</label>
						{/each}
					</fieldset>
					{#if p.place === 'home'}
						<fieldset>
							<legend>Dụng cụ ở nhà</legend>
							<div class="checks">
								{#each KIT_KEYS as k (k)}
									<label class="chk"><input type="checkbox" checked={p.kit.includes(k)} onchange={() => toggleKit(k)} /> {HOME_KIT[k]}</label>
								{/each}
							</div>
						</fieldset>
					{/if}
				{:else if step === 'health'}
					<fieldset>
						<legend>Chỗ đang đau</legend>
						<div class="btns">
							{#each PAIN_KEYS as k (k)}
								<button type="button" aria-pressed={p.pain.includes(k)} onclick={() => togglePain(k)}>{PAINS[k].vi}</button>
							{/each}
						</div>
						<p class="note">Có thể bấm thẳng vào vùng đau trên hình 3D</p>
					</fieldset>
					<fieldset>
						<legend>Sức khoẻ</legend>
						<div class="checks">
							{#each HEALTH_KEYS as k (k)}
								<label class="chk"><input type="checkbox" checked={p.health.includes(k)} onchange={() => toggleHealth(k)} /> {HEALTH[k]}</label>
							{/each}
						</div>
					</fieldset>
					{#if needsDoctor(p)}
						<div class="warn">
							<p>Bạn nên hỏi bác sĩ trước khi bắt đầu tập.</p>
							{#if urgent}<p>Nếu đang đau ngực, khó thở hoặc sắp ngất, hãy gọi 115.</p>{/if}
							<label class="chk"><input type="checkbox" bind:checked={p.cleared} /> Bác sĩ đã đồng ý cho tôi tập</label>
						</div>
					{/if}
				{:else if step === 'priority'}
					<fieldset>
						<legend>Nhóm cơ ưu tiên</legend>
						<div class="btns">
							{#each PRIORITIES as g (g)}
								<button type="button" aria-pressed={p.priority.includes(g)} disabled={!p.priority.includes(g) && p.priority.length >= 2} onclick={() => togglePriority(g)}>{GROUPS[g]}</button>
							{/each}
						</div>
					</fieldset>
					<p class="note">Bấm lên hình 3D cũng được</p>
				{:else if step === 'commit'}
					<fieldset>
						<legend>Ngày tập trong tuần</legend>
						<div class="btns days">
							{#each DAYS_SHORT as s, d (s)}
								<button type="button" aria-pressed={p.days.includes(d)} aria-label={DAYS[d]} onclick={() => toggleDay(d)}>{s}</button>
							{/each}
						</div>
					</fieldset>
					<label class="field">Giờ tập
						<input type="time" bind:value={p.time} oninput={() => (timeTouched = true)} />
					</label>
					<fieldset class="opts">
						<legend>Khi bận</legend>
						<label class={['opt', { on: p.fallback === 'short' }]}>
							<input type="radio" name="fallback" value="short" checked={p.fallback === 'short'} onchange={() => (p.fallback = 'short')} />
							<span><b>Bận thì tập bản 15 phút</b></span>
						</label>
						<label class={['opt', { on: p.fallback === 'move' }]}>
							<input type="radio" name="fallback" value="move" checked={p.fallback === 'move'} onchange={() => (p.fallback = 'move')} />
							<span><b>Bận thì dời sang ngày rảnh khác</b></span>
						</label>
					</fieldset>
					<p class="promise">Tôi sẽ tập {dayList} lúc {p.time || '18:30'}. Nếu bận, tôi sẽ {p.fallback === 'short' ? 'tập bản 15 phút' : 'dời sang ngày rảnh khác'}.</p>
					<p class="note">Chọn mức mà tuần bận nhất vẫn làm được.</p>
				{/if}
				{#if tried && msg}
					<p class="err" role="alert">{msg}</p>
				{/if}
				<div class="nav">
					{#if i > 0}
						<button type="button" onclick={() => go(i - 1)}>Quay lại</button>
					{/if}
					{#if step === 'job' || step === 'priority'}
						<button type="button" onclick={skip}>Bỏ qua</button>
					{/if}
					<button class="solid" type="submit">{i === STEPS.length - 1 ? 'Xem kế hoạch' : 'Tiếp tục'}</button>
				</div>
			</form>
		{/if}
	</div>
{/if}

<style>
	.head { display: grid; gap: .5rem; }
	.head > a { justify-self: start; display: inline-flex; align-items: center; min-height: 2.75rem; font-weight: 600; font-size: .96rem; }
	.prog { display: flex; align-items: center; gap: .8rem; }
	.prog p { font-size: .96rem; white-space: nowrap; }
	progress { flex: 1; min-width: 4rem; appearance: none; -webkit-appearance: none; height: .55rem; border: 0; border-radius: 0; background: var(--stock); display: block; }
	progress::-webkit-progress-bar { background: var(--stock); border-radius: 0; }
	progress::-webkit-progress-value { background: var(--ink); border-radius: 0; }
	progress::-moz-progress-bar { background: var(--ink); border-radius: 0; }
	form { display: grid; gap: 1.1rem; }
	form > * { min-width: 0; }
	fieldset { border: 0; margin: 0; padding: 0; min-width: 0; display: grid; gap: .45rem; align-content: start; }
	legend { font-weight: 700; padding: 0; margin-bottom: .3rem; }
	.fields { display: grid; grid-template-columns: 1fr 1fr; gap: .8rem; }
	.hint { font-weight: 400; font-size: .96rem; }
	.wide { grid-column: 1 / -1; }
	.fields label, .field { display: grid; gap: .2rem; font-weight: 600; align-content: start; }
	input, select { font-weight: 400; }
	input[type='number'], input[type='text'], input[type='time'], select { min-height: 2.75rem; }
	input[type='time'] { background: var(--paper); border: 2px solid var(--ink); border-radius: 0; padding: .35rem .6rem; width: 100%; max-width: 12rem; }
	.opt { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: .7rem; border: 2px solid var(--ink); padding: .55rem .8rem; min-height: 2.75rem; background: var(--paper); cursor: pointer; }
	.opt:hover, .opt.on { background: var(--stock); }
	.opt input { margin: 0; width: 1.15rem; height: 1.15rem; }
	.opt b { display: block; }
	.opt small { display: block; font-size: .95rem; }
	button { min-height: 2.75rem; padding: .35rem .9rem; }
	button[aria-pressed='true'] { background: var(--ink); color: var(--paper); }
	.btns { display: flex; flex-wrap: wrap; gap: .4rem; }
	.btns button { padding: .35rem 1rem; }
	.days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: .3rem; }
	.days button { padding: .35rem 0; min-width: 0; }
	.chk { display: flex; align-items: center; gap: .5rem; min-height: 2.75rem; cursor: pointer; }
	.checks { display: grid; gap: .1rem; }
	.slots { border-collapse: collapse; width: 100%; table-layout: fixed; }
	.slots th { font-weight: 700; padding: .25rem; font-size: .95rem; }
	.slots thead th { text-align: center; }
	.slots tbody th { text-align: left; width: 2.7rem; }
	.slots td { padding: .18rem; }
	.cell { width: 100%; padding: 0; }
	.warn { background: var(--ochre); padding: .9rem 1rem; display: grid; gap: .45rem; }
	.promise { background: var(--stock); padding: .9rem 1rem; font-weight: 600; }
	.err { color: var(--red-ink); font-weight: 700; }
	.nav { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin-top: .2rem; }
	.nav .solid { margin-left: auto; padding: .35rem 1.2rem; }
	.head > h1, .plan, .why-wrap, .actions { min-width: 0; }
	.plan { display: grid; gap: 1rem; }
	.day { display: grid; gap: .3rem; border-top: 2px solid var(--ink); padding-top: .7rem; }
	.moves { display: grid; gap: .5rem; counter-reset: move; }
	.moves li { counter-increment: move; display: grid; grid-template-columns: 1.4rem 1fr; column-gap: .3rem; }
	.moves li::before { content: counter(move) '.'; font-weight: 700; grid-row: 1 / span 2; }
	.moves a { font-weight: 700; justify-self: start; }
	.moves span { font-size: .96rem; }
	.why-wrap { display: grid; gap: .5rem; border-top: 2px solid var(--ink); padding-top: .7rem; }
	.why { display: grid; gap: .55rem; }
	.actions { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
	.actions .solid { width: 100%; min-height: 3rem; font-size: 1.1rem; }
	.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
</style>
