<script lang="ts">
	import { ALLERGENS, okFor, type Dish } from '#lib/data/foods.ts';
	import { fromPhoto, guess, KNOWN, type Guess } from '#lib/data/guess.ts';
	import { mealName, plus, ZERO, type Eaten, type Macro, type MealId, type Prefs } from '#lib/data/nutrition.ts';
	import { shot } from '#lib/shot.svelte.ts';
	import { untrack } from 'svelte';
	import { look } from '#lib/vision.ts';

	let { meal, prefs, onsave }: { meal: MealId; prefs: Prefs; onsave: (e: Eaten) => void } = $props();
	const SIZES = [{ vi: 'Nhỏ', k: 0.75 }, { vi: 'Vừa', k: 1 }, { vi: 'Lớn', k: 1.3 }];
	const n0 = (x: number) => Math.round(x).toLocaleString('vi-VN');
	/** Ước lượng thì làm tròn chục cho khỏi ra vẻ chính xác */
	const near = (x: number) => (Math.round(x / 10) * 10).toLocaleString('vi-VN');

	let url = $state('');
	let step = $state<'idle' | 'busy' | 'done' | 'error'>('idle');
	let result = $state.raw<Guess>({ kind: 'none' });
	let fixed = $state.raw<Dish | null>(null);
	let size = $state(1);
	/** Ăn mấy phần cỡ đó: nửa tô, hai cái… */
	let many = $state(1);
	const MAX = 10;
	const amount = $derived(size * many);
	const n1 = (x: number) => x.toLocaleString('vi-VN', { maximumFractionDigits: 1 });
	let turn = 0;

	const hits = $derived(result.kind === 'none' ? [] : result.hits);
	const dish = $derived(fixed ?? hits[0]?.dish);
	const sure = $derived(!!fixed || result.kind === 'sure');
	const base: Macro = $derived(fixed ? fixed.n : result.kind === 'none' ? ZERO : result.n);
	const now: Macro = $derived(plus(ZERO, base, amount));
	const others = $derived(hits.map((h) => h.dish).filter((d) => d !== dish).slice(0, 4));
	const clash = $derived(dish && !okFor(dish, prefs) ? dish.allergens.filter((a) => prefs.avoid.includes(a)).map((a) => ALLERGENS[a].toLowerCase()) : []);

	const clear = () => { turn++; if (url) URL.revokeObjectURL(url); url = ''; step = 'idle'; fixed = null; size = many = 1; };
	$effect(() => () => { if (url) URL.revokeObjectURL(url); });
	async function take(f: Blob | undefined) {
		if (!f) return;
		untrack(stop); denied = false;
		clear();
		const mine = turn;
		url = URL.createObjectURL(f); step = 'busy';
		try { const r = await look(f); if (mine === turn) { result = guess(r.vec, r.bank); step = 'done'; } }
		catch { if (mine === turn) step = 'error'; }
	}
	// Webcam cho máy tính. Điện thoại dùng luôn app camera của máy.
	let video = $state<HTMLVideoElement>(), stream = $state.raw<MediaStream | null>(null), denied = $state(false), gone = false;
	const stop = () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; };
	async function live() {
		clear(); denied = false;
		try {
			const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } });
			if (gone) s.getTracks().forEach((t) => t.stop()); else { stop(); stream = s; }
		} catch { denied = true; }
	}
	function shoot() {
		if (!video?.videoWidth) return;
		const c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext('2d')!.drawImage(video, 0, 0);
		stop(); c.toBlob((b) => { if (b) void take(b); }, 'image/jpeg', 0.9);
	}
	$effect(() => { if (video && stream) video.srcObject = stream; });
	$effect(() => () => { gone = true; untrack(stop); });
	$effect(() => { const { file, live: on } = shot; untrack(() => { if (file) { shot.file = null; void take(file); } else if (on) { shot.live = false; void live(); } }); });
	const pick = (e: Event & { currentTarget: HTMLInputElement }) => { const f = e.currentTarget.files?.[0]; take(f); e.currentTarget.value = ''; };
	const save = () => { if (dish) { onsave(fromPhoto(dish, base, meal, amount)); clear(); } };
</script>

<div class="snap">
	<div class="from">
		<label class="button solid cam"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M8 4h8v3h6v13H2V7h6zM12 9a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM12 11.3a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4z" /></svg>Chụp món ăn<input type="file" accept="image/*" capture="environment" onchange={pick} /></label>
		<button class="solid web" onclick={live}><svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M8 4h8v3h6v13H2V7h6zM12 9a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM12 11.3a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4z" /></svg>Mở camera</button>
		<label class="button pic">Chọn ảnh có sẵn<input type="file" accept="image/*" onchange={pick} /></label>
	</div>
	{#if stream}
		<div class="live"><!-- svelte-ignore a11y_media_has_caption --><video bind:this={video} autoplay playsinline muted></video><div class="picks"><button class="solid" onclick={shoot}>Chụp</button><button onclick={stop}>Tắt camera</button></div></div>
	{:else if denied}<p class="warn" role="alert">Không mở được camera. Cho phép app dùng camera, hoặc chọn ảnh có sẵn.</p>{/if}
	<details class="known"><summary>App nhận được {KNOWN.length} món</summary><p>{KNOWN.join(', ')}.</p><p>Món khác sẽ bị nhận nhầm thành món giống nhất. Hãy tìm theo tên ở dưới.</p></details>
	{#if step !== 'idle'}
		<div class="out" aria-live="polite">
			<img src={url} alt="Món bạn vừa chụp" />
			{#if step === 'busy'}
				<p>Đang nhận món. Lần đầu phải tải bộ nhận diện nên lâu hơn.</p>
			{:else if step === 'error'}
				<div class="say"><p>Không đọc được ảnh này. Thử ảnh JPG khác, hoặc kiểm tra mạng rồi chụp lại.</p><button onclick={clear}>Đóng</button></div>
			{:else if !dish}
				<div class="say"><p>Chưa nhận ra món này. Chụp gần hơn, thấy rõ cả món, hoặc tìm theo tên ở dưới.</p><button onclick={clear}>Đóng</button></div>
			{:else}
				<div class="say">
					<h3>{sure ? dish.vi : `Có thể là ${dish.vi.charAt(0).toLowerCase()}${dish.vi.slice(1)}`}</h3>
					{#if !prefs.hideKcal}<p class="big">Khoảng <span>{near(now[0])} kcal</span></p>{/if}
					<p><span>Đạm {n0(now[1])} g,</span> <span>tinh bột {n0(now[2])} g,</span> <span>béo {n0(now[3])} g</span></p>
					{#if !sure}<p class="note">Chưa chắc là món nào nên số này là trung bình của vài món giống nhất.</p>{/if}
					{#if clash.length}<p class="warn">Món này thường có {clash.join(', ')}, thứ bạn không ăn được.</p>{/if}
				</div>
				<div class="wide">
					<div class="picks sizes" role="group" aria-label="Cỡ phần">{#each SIZES as s (s.k)}<button aria-pressed={size === s.k} onclick={() => (size = s.k)}>{s.vi}<small>{prefs.hideKcal ? `khoảng ${near(dish.g * s.k)} g` : `${near(base[0] * s.k)} kcal`}</small></button>{/each}</div>
					<div class="many" role="group" aria-label="Số phần đã ăn"><span>Ăn mấy phần?</span><button aria-label="Bớt nửa phần" disabled={many <= 0.5} onclick={() => (many -= 0.5)}>−</button><output aria-live="polite">{n1(many)}</output><button aria-label="Thêm nửa phần" disabled={many >= MAX} onclick={() => (many += 0.5)}>+</button></div>
					<p class="note">Một phần cỡ vừa là {dish.serving}, khoảng {near(dish.g)} g.{#if amount !== 1}{' '}Bạn đã ăn khoảng {near(dish.g * amount)} g.{/if}</p>
					<div class="picks"><button class="solid" onclick={save}>Lưu vào {mealName(meal)}</button><button onclick={clear}>Bỏ</button></div>
					{#if others.length}<details><summary>Không phải món này?</summary><div class="picks">{#each others as d (d.id)}<button onclick={() => (fixed = d)}>{d.vi}</button>{/each}</div></details>{/if}
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.snap { margin: .7rem 0; }
	button, .button { min-height: 2.75rem; }
	.from { display: grid; grid-template-columns: 1fr 1fr; gap: .5rem; }
	.button { position: relative; gap: .5rem; overflow: hidden; }
	.from .button { min-height: 3.25rem; }
	.button svg { width: 1.5rem; height: 1.5rem; fill: currentColor; flex: none; }
	/* Máy tính mở webcam ngay trong trang */
	.web { display: none; }
	@media not (pointer: coarse) { .cam { display: none; } .web { display: inline-flex; align-items: center; justify-content: center; } }
	.web { gap: .5rem; } .web svg { width: 1.5rem; height: 1.5rem; fill: currentColor; }
	.live { margin-top: .7rem; display: grid; gap: .5rem; }
	video { display: block; width: 100%; max-height: 24rem; object-fit: cover; background: var(--ink); }
	.button:focus-within { outline: 3px solid var(--red); outline-offset: 2px; }
	input { position: absolute; inset: 0; opacity: 0; width: 100%; cursor: pointer; font-size: 0; }
	.out { background: var(--stock); padding: .9rem; margin-top: .7rem; display: grid; grid-template-columns: 7rem minmax(0, 1fr); gap: .8rem; align-items: start; }
	img { width: 7rem; height: 7rem; object-fit: cover; display: block; }
	.say { display: grid; gap: .3rem; justify-items: start; }
	.big { font: 400 1.35rem/1.2 var(--slab); }
	.say span { white-space: nowrap; }
	.warn { color: var(--red-ink); font-weight: 600; }
	.known p { max-width: 62ch; padding-bottom: .4rem; }
	.wide { grid-column: 1 / -1; display: grid; gap: .6rem; }
	.picks { display: flex; flex-wrap: wrap; gap: .4rem; }
	button[aria-pressed='true'] { background: var(--ink); color: var(--paper); }
	.sizes { display: grid; grid-template-columns: repeat(3, 1fr); }
	.sizes button { display: grid; justify-items: center; padding-block: .45rem; }
	small { font-size: .92rem; font-weight: 400; }
	.many { display: flex; align-items: center; gap: .5rem; font-weight: 600; }
	.many span { margin-right: auto; }
	.many button { width: 2.75rem; padding: 0; font-size: 1.3rem; justify-content: center; }
	.many output { min-width: 2.2rem; text-align: center; font: 400 1.35rem/1 var(--slab); }
	summary { cursor: pointer; padding: .6rem 0; font-weight: 600; }
</style>
