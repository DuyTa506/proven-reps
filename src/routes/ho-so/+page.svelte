<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { GROUPS } from '#lib/data/muscles.ts';
	import { DAYS, EXPS, GOALS, HEALTH, HOME_KIT, JOBS, PAINS, PLACES, SPLITS } from '#lib/data/profile.ts';
	import { show } from '#lib/stage.svelte.ts';
	import { saveFile } from '#lib/native.ts';
	import Account from '#lib/ui/Account.svelte';
	import { draft } from '#lib/workout.svelte.ts';

	let ready = $state(false);
	let fileInput = $state<HTMLInputElement>();
	let pending = $state<File | null>(null);
	let restoreMsg = $state<{ kind: 'alert' | 'status'; text: string } | null>(null);
	let confirmRemove = $state(false);

	onMount(() => {
		ready = true;
		show({ kind: 'map', focus: null });
	});

	const label = (p: { profile: { name: string } | null }, i: number) => p.profile?.name || `Người ${i + 1}`;
	const profile = $derived(draft.profile);
	const meIndex = $derived(draft.people.findIndex((p) => p.id === draft.me.id));
	const meName = $derived(label(draft.me, meIndex));

	const rows = $derived.by((): { term: string; value: string }[] => {
		const p = draft.profile;
		if (!p) return [];
		const goal = p.goal2 ? `${GOALS[p.goal].vi} và ${GOALS[p.goal2].vi.toLowerCase()}` : GOALS[p.goal].vi;
		const about = [
			p.sex === 'm' ? 'Nam' : p.sex === 'f' ? 'Nữ' : '',
			p.born ? `sinh năm ${p.born}` : '',
			p.cm != null ? `${p.cm} cm` : '',
			p.kg != null ? `${p.kg} kg` : ''
		].filter(Boolean).join(', ');
		const days = [...p.days].sort((a, b) => a - b).map((d) => DAYS[d]).join(', ');
		const kit = p.kit.map((k) => HOME_KIT[k as keyof typeof HOME_KIT] ?? k);
		const place = p.place === 'home' && kit.length ? `${PLACES[p.place].vi}: ${kit.join(', ')}` : PLACES[p.place].vi;
		return [
			{ term: 'Mục tiêu', value: goal },
			{ term: 'Về bạn', value: about || 'Chưa có' },
			{ term: 'Công việc', value: JOBS[p.job].vi },
			{ term: 'Kinh nghiệm', value: EXPS[p.exp].vi },
			{ term: 'Thời gian', value: [days, `lúc ${p.time}`, `${p.minutes} phút mỗi buổi`].filter(Boolean).join(', ') },
			{ term: 'Nơi tập', value: place },
			{ term: 'Chỗ đau', value: p.pain.length ? p.pain.map((x) => PAINS[x].vi).join(', ') : 'Không' },
			{ term: 'Sức khoẻ', value: p.health.length ? p.health.map((x) => HEALTH[x]).join('; ') : 'Không có vấn đề nào' },
			{ term: 'Ưu tiên', value: p.priority.length ? p.priority.map((g) => GROUPS[g]).join(', ') : 'Cân đối toàn thân' },
			{ term: 'Chia lịch', value: SPLITS[p.split].vi },
			{ term: 'Khi bận', value: p.fallback === 'short' ? 'Tập bản 15 phút' : 'Dời sang ngày khác' }
		];
	});

	const pickPerson = (id: string) => {
		confirmRemove = false;
		draft.switchTo(id);
	};
	const addPerson = () => {
		confirmRemove = false;
		draft.addPerson();
		goto(resolve('/bat-dau'));
	};
	const removeCurrent = () => {
		confirmRemove = false;
		draft.removePerson(draft.me.id);
	};

	const pad = (n: number) => String(n).padStart(2, '0');
	const downloadBackup = async () => {
		const d = new Date();
		const name = `proven-reps-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
		try { await saveFile(name, draft.backup()); } catch { restoreMsg = { kind: 'alert', text: 'Chưa lưu được file. Thử lại sau.' }; }
	};
	const pickFile = (f: File | null) => {
		if (!f) return;
		pending = f;
		restoreMsg = null;
	};
	const cancelRestore = () => {
		pending = null;
		if (fileInput) fileInput.value = '';
	};
	const confirmRestore = async () => {
		const file = pending;
		if (!file) return;
		const err = draft.restore(await file.text());
		pending = null;
		if (fileInput) fileInput.value = '';
		if (err) {
			restoreMsg = { kind: 'alert', text: err };
			return;
		}
		confirmRemove = false;
		restoreMsg = { kind: 'status', text: 'Đã nhập xong.' };
	};
</script>

<svelte:head><title>Hồ sơ | Proven Reps</title><meta name="description" content="Xem lại câu trả lời, đổi người đang tập và sao lưu dữ liệu." /></svelte:head>

{#if ready}
	<div class="stack">
		<div class="top">
			<h1>Hồ sơ</h1>
			<div class="people">
				{#if draft.people.length > 1}
					<fieldset>
						<legend>Ai đang tập?</legend>
						<div class="row">
							{#each draft.people as p, i (p.id)}
								<button type="button" aria-pressed={p.id === draft.me.id} disabled={!!draft.active} onclick={() => pickPerson(p.id)}>{label(p, i)}</button>
							{/each}
						</div>
					</fieldset>
				{/if}
				<div class="row">
					<button type="button" disabled={!!draft.active} onclick={addPerson}>Thêm người</button>
				</div>
				{#if draft.active}<p class="note">Kết thúc buổi đang tập trước khi đổi người.</p>{/if}
			</div>
		</div>

		{#if profile}
			<section class="profile">
				<dl class="facts">
					{#each rows as r (r.term)}
						<dt>{r.term}</dt>
						<dd>{r.value}</dd>
					{/each}
				</dl>
				<div class="row">
					<a class="button solid" href={resolve('/bat-dau')}>Sửa câu trả lời</a>
				</div>
				<p class="note">Sửa xong, kế hoạch được lập lại. Nhật ký tập vẫn giữ nguyên.</p>
			</section>
		{:else}
			<section class="profile">
				<p>Chưa có hồ sơ.</p>
				<div class="row">
					<a class="button solid" href={resolve('/bat-dau')}>Trả lời 10 câu</a>
				</div>
			</section>
		{/if}

		<Account />

		<section class="backup">
			<h2>Sao lưu</h2>
			<p>Dữ liệu nằm trong trình duyệt này. Xoá dữ liệu trình duyệt là mất, nên thỉnh thoảng hãy tải một bản về.</p>
			<div class="row">
				<button type="button" onclick={downloadBackup}>Tải bản sao lưu</button>
			</div>
			<label class="file">Nhập bản sao lưu
				<input bind:this={fileInput} type="file" accept=".json,application/json" onchange={(e) => pickFile(e.currentTarget.files?.[0] ?? null)} />
			</label>
			{#if pending}
				<div class="confirm">
					<p>Nhập file này sẽ thay toàn bộ hồ sơ và nhật ký đang có trên máy.</p>
					<div class="row">
						<button type="button" class="solid" onclick={() => confirmRestore()}>Thay bằng file này</button>
						<button type="button" onclick={cancelRestore}>Thôi</button>
					</div>
				</div>
			{/if}
			{#if restoreMsg}
				{#if restoreMsg.kind === 'alert'}
					<p class="alert" role="alert">{restoreMsg.text}</p>
				{:else}
					<p class="done" role="status">{restoreMsg.text}</p>
				{/if}
			{/if}
		</section>

		{#if draft.people.length > 1 || profile}
			<section class="remove">
				<h2>Xoá người này</h2>
				<div class="row">
					<button type="button" disabled={!!draft.active} onclick={() => (confirmRemove = true)}>Xoá hồ sơ và nhật ký</button>
				</div>
				{#if confirmRemove}
					<div class="confirm">
						<p>Xoá hết dữ liệu của {meName}: hồ sơ, kế hoạch, {draft.history.length} buổi tập, {Object.keys(draft.days).length} ngày ghi ăn uống, giấc ngủ, cân nặng{draft.templates.length ? `, ${draft.templates.length} buổi đã lưu` : ''} và các ghi chú? Không lấy lại được.</p>
						<div class="row">
							<button type="button" class="danger" onclick={removeCurrent}>Xoá hẳn</button>
							<button type="button" onclick={() => (confirmRemove = false)}>Thôi</button>
						</div>
					</div>
				{/if}
			</section>
		{/if}
	</div>
{/if}

<style>
	button, a.button { min-height: 2.75rem; }
	.top, .profile, .backup, .remove { display: grid; gap: .8rem; }
	.top { gap: 1rem; }
	.people { display: grid; gap: .6rem; }
	.row { display: flex; flex-wrap: wrap; gap: .5rem; }
	fieldset { border: 0; margin: 0; padding: 0; min-width: 0; }
	legend { font-weight: 600; padding: 0; margin-bottom: .35rem; }
	button[aria-pressed='true'] { background: var(--ink); color: var(--paper); }
	.facts { background: var(--stock); padding: 1.1rem 1.2rem; display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: .55rem 1rem; align-items: baseline; }
	.facts dt { font-weight: 700; }
	.facts dd { overflow-wrap: anywhere; }
	.file { font-weight: 600; display: grid; gap: .3rem; }
	input[type='file'] { font-weight: 400; width: 100%; max-width: 100%; min-height: 2.75rem; }
	input[type='file']::file-selector-button { font: inherit; font-weight: 600; color: var(--ink); background: var(--paper); border: 2px solid var(--ink); border-radius: 0; padding: .35rem .8rem; min-height: 2.75rem; margin-right: .7rem; cursor: pointer; }
	input[type='file']::file-selector-button:hover { background: var(--stock); }
	.confirm { background: var(--stock); padding: 1rem 1.1rem; display: grid; gap: .7rem; justify-items: start; }
	.confirm p { max-width: 62ch; }
	.alert { background: var(--ochre); padding: .65rem .9rem; max-width: 62ch; }
	.done { background: var(--stock); padding: .65rem .9rem; max-width: 62ch; }
	.danger { background: var(--red); color: var(--paper); }
</style>
