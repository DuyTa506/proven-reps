<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
</script>
<div class="stack"><h1>{page.status === 404 ? 'Không tìm thấy trang này' : 'Trang gặp lỗi'}</h1><p>{page.error?.message}</p><p><a href={resolve('/')}>Về bản đồ cơ</a></p></div>
