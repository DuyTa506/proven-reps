<script lang="ts">
	import { ALLERGENS, okFor, type Dish } from '#lib/data/foods.ts';
	import { foodOf } from '#lib/data/cook.ts';
	import { clear as plain, fromPhoto, guess, KNOWN, type Guess } from '#lib/data/guess.ts';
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
	/** Thêm bớt so với một phần chuẩn: thêm thịt, bỏ nước béo… Đây là chỗ ảnh không cho biết. */
	let opts = $state<number[]>([]);
	let turn = 0;
	/** Mâm nhiều món: chạm vào món nào thì cắt ô vuông quanh chỗ đó rồi nhận riêng món ấy */
	const CROP = 0.42;
	type Spot = { x: number; y: number; w: number; h: number };
	let whole = $state.raw<Blob | null>(null), tray = $state(false), spot = $state.raw<Spot | null>(null), saved = $state.raw<(Spot & { vi: string })[]>([]);

	const hits = $derived(result.kind === 'none' ? [] : result.hits);
	const dish = $derived(fixed ?? hits[0]?.dish);
	const sure = $derived(!!fixed || result.kind === 'sure');
	const base: Macro = $derived(fixed ? fixed.n : result.kind === 'none' ? ZERO : result.n);
	const withOpts: Macro = $derived(opts.reduce((s, i) => (dish?.options[i] ? plus(s, dish.options[i].n) : s), base).map((x) => Math.max(0, x)) as Macro);
	const now: Macro = $derived(plus(ZERO, withOpts, amount));
	/** Chắc là một trong các món nhìn giống nhau nhưng chưa rõ món nào: gọi tên món giống nhất rồi hỏi lại */
	const kin = $derived(result.kind === 'maybe' && result.kin ? { ask: result.kin.ask, dishes: result.kinHits! } : null);
	let allKin = $state(false);
	const others = $derived(hits.map((h) => h.dish).filter((d) => d !== dish && !(food && foodOf(d) === food) && !kin?.dishes.includes(d)).slice(0, 4));
	/** Nguyên liệu nấu được nhiều cách thì cho đổi cách nấu */
	const food = $derived(sure && dish ? foodOf(dish) : undefined);
	const clash = $derived(dish && !okFor(dish, prefs) ? dish.allergens.filter((a) => prefs.avoid.includes(a)).map((a) => ALLERGENS[a].toLowerCase()) : []);

	const fresh = () => { turn++; fixed = null; size = many = 1; allKin = false; opts = []; };
	const swap = (d: Dish) => { fixed = d; opts = []; };
	const clear = () => { fresh(); if (url) URL.revokeObjectURL(url); url = ''; step = 'idle'; whole = null; tray = false; spot = null; saved = []; };
	$effect(() => () => { if (url) URL.revokeObjectURL(url); });
	async function take(f: Blob | undefined) {
		if (!f) return;
		untrack(stop); denied = false;
		clear();
		url = URL.createObjectURL(f); whole = f;
		await see(async () => f);
	}
	async function see(get: () => Promise<Blob>) {
		const mine = turn; step = 'busy';
		try { const r = await look(await get(), plain); if (mine === turn) { result = guess(r.vec, r.bank); step = 'done'; } }
		catch { if (mine === turn) step = 'error'; }
	}
	const openTray = () => { fresh(); tray = true; spot = null; step = 'done'; };
	function tap(e: MouseEvent & { currentTarget: HTMLButtonElement }) {
		const f = whole, b = e.currentTarget.getBoundingClientRect(); if (!f) return;
		// Bấm bằng bàn phím thì không có toạ độ: lấy giữa ảnh
		const px = e.detail ? e.clientX - b.left : b.width / 2, py = e.detail ? e.clientY - b.top : b.height / 2, side = CROP * Math.min(b.width, b.height);
		const x = Math.min(Math.max(px - side / 2, 0), b.width - side) / b.width, y = Math.min(Math.max(py - side / 2, 0), b.height - side) / b.height;
		const s = { x, y, w: side / b.width, h: side / b.height };
		fresh(); spot = s;
		void see(async () => {
			const im = await createImageBitmap(f), c = document.createElement('canvas'); c.width = c.height = Math.round(s.w * im.width);
			c.getContext('2d')!.drawImage(im, s.x * im.width, s.y * im.height, c.width, c.height, 0, 0, c.width, c.height); im.close();
			return new Promise<Blob>((ok, no) => c.toBlob((o) => (o ? ok(o) : no(new Error('crop'))), 'image/jpeg', 0.92));
		});
	}
	const box = (s: Spot) => `left:${s.x * 100}%;top:${s.y * 100}%;width:${s.w * 100}%;height:${s.h * 100}%`;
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
	const save = () => { if (dish) { onsave({ ...fromPhoto(dish, withOpts, meal, amount), opts: [...opts] }); if (tray && spot) { saved = [...saved, { ...spot, vi: dish.vi }]; spot = null; fresh(); } else clear(); } };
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
	<details class="known"><summary>App nhận được {KNOWN.length} món</summary><p>{KNOWN.join(', ')}.</p><p>Món khác thì app thường nói chưa nhận ra, nhưng đôi khi vẫn đoán nhầm sang món giống nhất. Khi đó hãy tìm theo tên ở dưới.</p></details>
	{#if step !== 'idle'}
		<div class="out" aria-live="polite">
			{#if tray}
				<div class="wide">
					<p><b>Chạm vào từng món trong ảnh.</b> Lưu xong món này thì chạm món kế tiếp.</p>
					<button class="tray" onclick={tap} aria-label="Ảnh mâm cơm, chạm vào món muốn nhận"><img src={url} alt="" />{#each saved as s, i (i)}<span class="spot old" style={box(s)}><b>{s.vi}</b></span>{/each}{#if spot}<span class="spot" style={box(spot)}></span>{/if}</button>
					{#if !spot}<div class="picks"><button class={{ solid: saved.length > 0 }} onclick={clear}>Xong</button></div>{/if}
				</div>
			{:else}<img src={url} alt="Món bạn vừa chụp" />{/if}
			{#if tray && !spot}<!-- chờ chạm -->
			{:else if step === 'busy'}
				<p>Đang nhận món. Lần đầu phải tải bộ nhận diện nên lâu hơn.</p>
			{:else if step === 'error'}
				<div class="say"><p>Không đọc được ảnh này. Thử ảnh JPG khác, hoặc kiểm tra mạng rồi chụp lại.</p><button onclick={clear}>Đóng</button></div>
			{:else if !dish}
				<div class="say"><p>Chưa nhận ra món này. Chụp gần hơn, thấy rõ cả món, hoặc tìm theo tên ở dưới.</p><div class="picks">{#if !tray}<button onclick={openTray}>Ảnh có nhiều món</button>{/if}<button onclick={clear}>Đóng</button></div></div>
			{:else}
				<div class="say">
					<h3>{sure ? dish.vi : `Có thể là ${dish.vi.charAt(0).toLowerCase()}${dish.vi.slice(1)}`}</h3>
					{#if !prefs.hideKcal}<p class="big">Khoảng <span>{near(now[0])} kcal</span></p>{/if}
					<p><span>Đạm {n0(now[1])} g,</span> <span>tinh bột {n0(now[2])} g,</span> <span>béo {n0(now[3])} g</span></p>
					{#if !sure && !kin}<p class="note">Chưa chắc là món nào nên số này là trung bình của vài món giống nhất.</p>{/if}
					{#if clash.length}<p class="warn">Món này thường có {clash.join(', ')}, thứ bạn không ăn được.</p>{/if}
				</div>
				<div class="wide">
					{#if kin}<div class="ways" role="group" aria-label={kin.ask}><span>{kin.ask}</span><div class="picks">{#each allKin ? kin.dishes : kin.dishes.slice(0, 4) as d (d.id)}<button aria-pressed={d === dish} onclick={() => swap(d)}>{d.vi}{#if !prefs.hideKcal}<small>{near(d.n[0])} kcal</small>{/if}</button>{/each}{#if !allKin && kin.dishes.length > 4}<button onclick={() => (allKin = true)}>Món khác</button>{/if}</div></div>{/if}
					{#if food && !kin}<div class="ways" role="group" aria-label="Cách nấu"><span>Nấu kiểu khác?</span><div class="picks">{#each food.ways as w (w.dish.id)}<button aria-pressed={w.dish === dish} onclick={() => swap(w.dish)}>{w.vi}{#if !prefs.hideKcal}<small>{near(w.dish.n[0])} kcal, {near(w.dish.g)} g</small>{/if}</button>{/each}</div></div>{/if}
					<div class="picks sizes" role="group" aria-label="Cỡ phần">{#each SIZES as s (s.k)}<button aria-pressed={size === s.k} onclick={() => (size = s.k)}>{s.vi}<small>{prefs.hideKcal ? `khoảng ${near(dish.g * s.k)} g` : `${near(withOpts[0] * s.k)} kcal`}</small></button>{/each}</div>
					<div class="many" role="group" aria-label="Số phần đã ăn"><span>Ăn mấy phần?</span><button aria-label="Bớt nửa phần" disabled={many <= 0.5} onclick={() => (many -= 0.5)}>−</button><output aria-live="polite">{n1(many)}</output><button aria-label="Thêm nửa phần" disabled={many >= MAX} onclick={() => (many += 0.5)}>+</button></div>
					{#if sure || kin}{#if dish.options.length}<div class="opts" role="group" aria-label="Thêm bớt">{#each dish.options as o, i (o.vi)}<label class="check"><input type="checkbox" value={i} bind:group={opts} />{o.vi}</label>{/each}</div>{/if}{/if}
					<p class="note">Một phần cỡ vừa là {dish.serving}, khoảng {near(dish.g)} g.{#if amount !== 1}{' '}Bạn đã ăn khoảng {near(dish.g * amount)} g.{/if}</p>
					<div class="picks"><button class="solid" onclick={save}>Lưu vào {mealName(meal)}</button><button onclick={() => { if (tray) { spot = null; fresh(); } else clear(); }}>Bỏ</button></div>
					{#if !tray}<button class="more" onclick={openTray}>Ảnh có nhiều món? Chạm từng món</button>{/if}
					{#if others.length}<details><summary>Không phải món này?</summary><div class="picks">{#each others as d (d.id)}<button onclick={() => swap(d)}>{d.vi}</button>{/each}</div></details>{/if}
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
	.button input { position: absolute; inset: 0; opacity: 0; width: 100%; cursor: pointer; font-size: 0; }
	.out { background: var(--stock); padding: .9rem; margin-top: .7rem; display: grid; grid-template-columns: 7rem minmax(0, 1fr); gap: .8rem; align-items: start; }
	img { width: 7rem; height: 7rem; object-fit: cover; display: block; }
	.tray { display: block; position: relative; padding: 0; border: 0; width: fit-content; max-width: 100%; margin-inline: auto; cursor: crosshair; }
	.tray img { width: auto; height: auto; max-width: 100%; max-height: 26rem; }
	.spot { position: absolute; border: 3px solid var(--ochre); outline: 2px solid var(--ink); pointer-events: none; }
	.spot.old { border-color: var(--paper); } .spot b { position: absolute; inset: auto 0 0; background: var(--paper); color: var(--ink); font-size: .85rem; line-height: 1.2; padding: .1rem .2rem; }
	.more { justify-self: start; }
	.wide + .say { grid-column: 1 / -1; }
	.say { display: grid; gap: .3rem; justify-items: start; }
	.big { font: 400 1.35rem/1.2 var(--slab); }
	.say span { white-space: nowrap; }
	.warn { color: var(--red-ink); font-weight: 600; }
	.known p { max-width: 62ch; padding-bottom: .4rem; }
	.wide { grid-column: 1 / -1; display: grid; gap: .6rem; }
	.picks { display: flex; flex-wrap: wrap; gap: .4rem; }
	button[aria-pressed='true'] { background: var(--ink); color: var(--paper); }
	.ways { display: grid; gap: .4rem; font-weight: 600; } .ways button { display: grid; justify-items: center; padding-block: .4rem; }
	.sizes { display: grid; grid-template-columns: repeat(3, 1fr); }
	.sizes button { display: grid; justify-items: center; padding-block: .45rem; }
	small { font-size: .92rem; font-weight: 400; }
	.opts { display: flex; flex-wrap: wrap; gap: 0 1rem; } .opts label { display: inline-flex; align-items: center; gap: .4rem; min-height: 2.75rem; }
	.many { display: flex; align-items: center; gap: .5rem; font-weight: 600; }
	.many span { margin-right: auto; }
	.many button { width: 2.75rem; padding: 0; font-size: 1.3rem; justify-content: center; }
	.many output { min-width: 2.2rem; text-align: center; font: 400 1.35rem/1 var(--slab); }
	summary { cursor: pointer; padding: .6rem 0; font-weight: 600; }
</style>
