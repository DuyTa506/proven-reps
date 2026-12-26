<script lang="ts">
	import { resolve } from '$app/paths';
	import { isNative } from '#lib/native.ts';
	import { account } from '#lib/account.svelte.ts';
	let agreed = $state(false);
	let sure = $state(false);
	/** Apple bắt buộc app có đăng nhập Google phải có thêm lựa chọn riêng tư tương đương */
	const apple = isNative();
	let email = $state(''), code = $state(''), sent = $state(''), wait = $state(0);
	const busy = $derived(account.state === 'busy');
	$effect(() => { if (wait > 0) { const t = setTimeout(() => (wait -= 1), 1000); return () => clearTimeout(t); } });
	async function send(to: string) { if (await account.sendCode(to)) { sent = to; code = ''; wait = 60; } }
	async function enter() { if (await account.enterCode(sent, code.replace(/\D/g, ''))) { sent = code = email = ''; wait = 0; } }
	const SAY = { idle: '', busy: 'Đang đồng bộ.', offline: 'Đang mất mạng. Có mạng lại app sẽ tự lưu.', ask: '', error: 'Chưa đồng bộ được. Dữ liệu trên máy vẫn còn nguyên.' };
	const said = $derived(account.state === 'ok' ? `Đã lưu lúc ${new Date(account.at || Date.now()).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}.` : SAY[account.state]);
</script>

{#if account.on}
	<section class="acc">
		<h2>Tài khoản</h2>
		{#if account.uid}
			<p>Đang đăng nhập bằng <b>{account.email}</b>.</p>
			{#if account.state === 'ask'}
				<div class="box" role="alert">
					<p>Máy này và tài khoản đang có dữ liệu khác nhau. Giữ bản nào? Bản còn lại sẽ bị thay.</p>
					<div class="row"><button class="solid" onclick={() => account.sync('cloud')}>Bản trong tài khoản</button><button onclick={() => account.sync('here')}>Bản trên máy này</button></div>
				</div>
			{/if}
			<p role="status">{said}</p>
			<div class="row"><button onclick={() => account.sync()} disabled={account.state === 'busy' || account.state === 'ask'}>Đồng bộ ngay</button><button onclick={() => account.signOut()}>Đăng xuất</button><button onclick={() => (sure = true)}>Xoá tài khoản</button></div>
			{#if sure}
				<div class="box"><p>Xoá tài khoản và bản lưu trên mạng? Dữ liệu trên máy này vẫn còn.</p><div class="row"><button class="danger" onclick={() => { sure = false; void account.remove(); }}>Xoá hẳn</button><button onclick={() => (sure = false)}>Thôi</button></div></div>
			{/if}
		{:else}
			<p>Không cần tài khoản vẫn dùng được hết. Đăng nhập để giữ dữ liệu khi mất máy và dùng chung nhiều máy.</p>
			<label class="agree"><input type="checkbox" bind:checked={agreed} />Tôi đồng ý lưu hồ sơ, sức khoẻ, bữa ăn và nhật ký tập vào tài khoản của tôi.</label>
			<p><a href={resolve('/rieng-tu')}>Dữ liệu nào được lưu và cách xoá</a></p>
			{#if account.social}<div class="row"><button class="solid" disabled={!agreed || account.state === 'busy'} onclick={() => account.signIn()}>Đăng nhập bằng Gmail</button>{#if apple}<button class="solid" disabled={!agreed || account.state === 'busy'} onclick={() => account.signIn('apple')}>Đăng nhập bằng Apple</button>{/if}</div>{#if account.byMail}<p>Hoặc nhận mã qua email:</p>{/if}{/if}
			{#if !account.byMail}<!-- chưa nối dịch vụ gửi thư -->{:else if sent}
				<form onsubmit={(e) => { e.preventDefault(); void enter(); }}>
					<p>Đã gửi mã tới <b>{sent}</b>. Không thấy thì xem mục Thư rác.</p>
					<label>Mã trong email<input class="code" inputmode="numeric" autocomplete="one-time-code" maxlength="10" required bind:value={code} /></label>
					<div class="row"><button class="solid" disabled={busy || code.replace(/\D/g, '').length < 6}>Đăng nhập</button><button type="button" disabled={busy || wait > 0} onclick={() => send(sent)}>{wait > 0 ? `Gửi lại sau ${wait} giây` : 'Gửi lại mã'}</button><button type="button" disabled={busy} onclick={() => { sent = ''; account.why = ''; }}>Đổi email</button></div>
				</form>
			{:else}
				<form onsubmit={(e) => { e.preventDefault(); void send(email.trim()); }}>
					<label>Email<input type="email" autocomplete="email" required bind:value={email} placeholder="ban@gmail.com" /></label>
					<div class="row"><button class="solid" disabled={!agreed || busy || !email.trim()}>Gửi mã đăng nhập</button></div>
					<p>Chưa có tài khoản thì app tự tạo. Không cần đặt mật khẩu.</p>
				</form>
			{/if}
			<p role="status">{account.why ? account.why : account.state === 'error' ? 'Chưa đăng nhập được. Thử lại sau ít phút.' : account.state === 'offline' ? 'Cần có mạng để đăng nhập.' : ''}</p>
		{/if}
	</section>
{/if}

<style>
	.acc { display: grid; gap: .8rem; }
	form { display: grid; gap: .7rem; max-width: 26rem; }
	form label { display: grid; gap: .3rem; }
	form input { min-height: 2.75rem; width: 100%; }
	.code { font-size: 1.4rem; letter-spacing: .2em; }
	.row { display: flex; flex-wrap: wrap; gap: .5rem; }
	.box { background: var(--stock); padding: 1rem 1.1rem; display: grid; gap: .7rem; }
	.agree { display: flex; gap: .6rem; align-items: start; max-width: 62ch; }
	.agree input { flex: none; margin-top: .25rem; }
	.danger { background: var(--red); color: #fff; }
	button { min-height: 2.75rem; }
	p:empty { display: none; }
</style>
