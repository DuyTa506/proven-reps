<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	const missing = $derived(page.status === 404);
	// App vừa cập nhật thì file của bản cũ không còn trên máy chủ: tải lại là lấy được bản mới. Chỉ tự làm một lần mỗi phút.
	onMount(() => {
		if (missing) return;
		try {
			if (Date.now() - Number(sessionStorage.getItem('pr.reload') ?? 0) < 60_000) return;
			sessionStorage.setItem('pr.reload', String(Date.now()));
		} catch { return; }
		location.reload();
	});
</script>

<div class="stack">
	<h1>{missing ? 'Không tìm thấy trang này' : 'Trang chưa mở được'}</h1>
	<p>{missing ? 'Đường dẫn này sai hoặc đã đổi.' : 'Có thể app vừa cập nhật hoặc mạng chập chờn. Dữ liệu của bạn vẫn còn trên máy.'}</p>
	{#if !missing}<div><button class="solid" onclick={() => location.reload()}>Tải lại trang</button></div>{/if}
	<p><a href={resolve('/')}>Về bản đồ cơ</a></p>
</div>
