<script lang="ts">
	import { install } from '#lib/install.svelte.ts';
	const go = async () => { const a = install.ask; if (!a) return; await a.prompt(); await a.userChoice; install.ask = null; };
</script>

<svelte:head><title>Cài app | Proven Reps</title></svelte:head>

<div class="stack">
	<h1>Cài lên điện thoại</h1>
	{#if install.done}
		<p>Bạn đang mở bản đã cài. Không cần làm gì thêm.</p>
	{:else}
		<p>Cài xong, Proven Reps có biểu tượng riêng, mở toàn màn hình và vẫn dùng được khi mất mạng. Không cần App Store.</p>
		{#if install.ask}<div><button class="solid" onclick={go}>Cài Proven Reps</button></div>{/if}
	{/if}
	<section class="how">
		<h2>iPhone và iPad</h2>
		<ol>
			<li>Mở trang này bằng Safari.</li>
			<li>Bấm nút Chia sẻ, hình ô vuông có mũi tên đi lên. Nếu không thấy, bấm nút ba chấm trước.</li>
			<li>Kéo xuống, chọn “Thêm vào MH chính”. Nếu chưa thấy, bấm “Xem thêm”.</li>
			<li>Nếu có mục “Mở dưới dạng ứng dụng web”, để bật. Rồi bấm “Thêm”.</li>
		</ol>
	</section>
	<section class="how">
		<h2>Android</h2>
		<ol>
			<li>Mở trang này bằng Chrome.</li>
			<li>Bấm nút ba chấm, chọn “Thêm vào màn hình chính” hoặc “Cài đặt ứng dụng”.</li>
		</ol>
	</section>
	<p class="note">Trên iPhone, bản đã cài không dùng chung dữ liệu với Safari. Nếu đã ghi nhật ký trong Safari, vào Hồ sơ, tải bản sao lưu rồi nhập lại trong app vừa cài.</p>
</div>

<style>
	.how { background: var(--stock); padding: 1.1rem 1.2rem; display: grid; gap: .6rem; }
	ol { list-style: decimal; padding-left: 1.3rem; display: grid; gap: .5rem; max-width: 62ch; }
	button { min-height: 2.75rem; }
</style>
