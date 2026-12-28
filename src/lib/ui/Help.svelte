<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	/** Hướng dẫn ngắn theo trang đang mở; nút nằm trên thanh đầu */
	type Tip = { title: string; steps: string[] };
	const TIPS: [string, Tip][] = [
		['/tuan', { title: 'Tuần này', steps: ['Xem hôm nay tập gì và cả tuần đã tập tới đâu.', 'Chưa có lịch thì trả lời vài câu hỏi, app xếp lịch theo giờ rảnh, đồ tập và chỗ đau của bạn.', 'Bấm bắt đầu để vào buổi tập của hôm nay.'] }],
		['/bat-dau', { title: 'Lập lịch', steps: ['Trả lời từng câu, chọn sai thì quay lại sửa.', 'Khai chỗ đau nếu có, app sẽ bỏ các bài dễ làm đau thêm.', 'Xong thì lịch nằm ở mục Tuần này, đổi lúc nào cũng được.'] }],
		['/tien-bo', { title: 'Tiến bộ', steps: ['Số liệu lấy từ các buổi bạn đã ghi.', 'Tập càng đều thì biểu đồ càng rõ.'] }],
		['/buoi-tap', { title: 'Buổi tập', steps: ['Thêm bài từ lịch hoặc từ mục Bài tập.', 'Khi tập, ghi số kg và số lần sau mỗi hiệp. App đếm giờ nghỉ giúp bạn.', 'Máy đang có người thì bấm “Đổi bài khác”. Các hiệp đã ghi vẫn được giữ.', 'Buổi ưng ý thì lưu lại để lần sau dùng luôn.', 'Buổi sau app điền sẵn mức tạ gợi ý, tính từ lần tập trước.'] }],
		['/an-ngu', { title: 'Dinh dưỡng', steps: ['Chụp món ăn, app đoán tên món và số calo. Chọn cỡ phần, số phần, rồi lưu.', 'Không chụp thì gõ thẳng, ví dụ “2 bát cơm, trứng luộc”.', 'Đoán sai món thì mở “Không phải món này?” hoặc tìm theo tên.', 'Ghi cân nặng và giấc ngủ ở thẻ bên cạnh để app chỉnh mức calo cho sát.'] }],
		['/hoi-dap', { title: 'Hỏi nhanh', steps: ['Gõ câu hỏi hoặc từ khoá, không cần dấu.', 'Mở từng câu để đọc câu trả lời ngắn và nguồn tham khảo.', 'Mỗi trang cũng có một câu gợi ý ở gần cuối.'] }],
		['/bai-tap/[id]', { title: 'Trang bài tập', steps: ['Hình 3D diễn động tác. Kéo để xoay, chụm hai ngón hoặc cuộn để phóng to.', 'Đỏ đậm là cơ chính, đỏ nhạt là cơ phụ. Bấm tên cơ để đọc thêm.', 'Bấm số 1, 2, 3 để hình dừng ở từng bước. Kéo thanh trượt để xem kỹ hơn, bấm nút 1× để chạy chậm.', 'Bấm Trước, Bên, Sau, Trên để đổi góc nhìn. Lúc dừng vẫn xoay và bấm vào cơ được.', 'Thêm vào buổi tập nếu muốn tập bài này.'] }],
		['/bai-tap', { title: 'Tìm bài tập', steps: ['Gõ tên bài, không cần dấu.', 'Chọn nhóm cơ rồi chọn tiếp phần cơ, ví dụ Tay sau, đầu dài.', 'Lọc thêm theo dụng cụ bạn có và trình độ.'] }],
		['/khop', { title: 'Các khớp', steps: ['Chọn một cử động, kéo thanh trượt để khớp chuyển động.', 'Cơ nào làm việc sẽ được tô đỏ trên hình.', 'Bấm “Tự kéo” rồi nắm tay, chân, đầu hay hông của hình mà kéo. Kéo chỗ trống để xoay.'] }],
		['/co/[id]', { title: 'Trang cơ', steps: ['Cơ có nhiều đầu thì bấm tên từng đầu để tô riêng trên hình.', 'Bấm “Tách riêng” để giấu các cơ khác, chỉ còn phần này và bộ xương.', 'Mỗi đầu có đường dẫn tới các bài ăn vào nó.'] }],
		['/ho-so', { title: 'Hồ sơ', steps: ['Dữ liệu nằm trên máy bạn. Tải file sao lưu, hoặc đăng nhập nếu muốn giữ bản sao trên mạng.', 'Nhà có nhiều người thì mỗi người một hồ sơ.'] }],
		['/', { title: 'Bản đồ cơ', steps: ['Kéo để xoay hình, chụm hai ngón hoặc cuộn để phóng to.', 'Bấm vào một cơ để biết tên và bài tập cho nó.', 'Gõ tên cơ, xương hay dây chằng vào ô tìm, không cần dấu.', 'Tắt “Cơ nông” để nhìn xuống cơ sâu và xương.'] }]
	];
	const tip = $derived(TIPS.find(([r]) => r === page.route.id)?.[1] ?? { title: 'Cách dùng app', steps: ['Tuần này: lịch tập của bạn.', 'Buổi tập: ghi tạ và số lần khi đang tập.', 'Chụp món: chụp đồ ăn để ước lượng calo.', 'Dinh dưỡng: nhật ký ăn, cân nặng, giấc ngủ.', 'Cơ thể: hình 3D, bấm vào cơ để tìm hiểu.'] });
	let box = $state<HTMLDialogElement>();
	/** Bấm ra ngoài khung thì đóng */
	const outside = (e: MouseEvent) => { if (e.target === box) box?.close(); };
</script>

<button class="q" aria-label="Hướng dẫn trang này" aria-haspopup="dialog" onclick={() => box?.showModal()}><span>?</span></button>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog bind:this={box} aria-labelledby="help-title" onclick={outside}>
	<div class="in">
		<h2 id="help-title">{tip.title}</h2>
		<ul>{#each tip.steps as s (s)}<li>{s}</li>{/each}</ul>
		<div class="end"><button class="solid" onclick={() => box?.close()}>Đã hiểu</button>{#if page.route.id !== '/bat-dau' && page.route.id !== '/tuan'}<a href={resolve('/tuan')} onclick={() => box?.close()}>Về lịch tuần này</a>{/if}</div>
	</div>
</dialog>

<style>
	.q { order: 3; align-self: center; width: 2.75rem; height: 2.75rem; min-height: 0; padding: 0; border: 0; background: none; color: inherit; flex: none; }
	.q span { display: grid; place-items: center; width: 1.7rem; height: 1.7rem; border: 2px solid currentColor; font: 400 1rem/1 var(--slab); }
	.q:hover { background: none; } .q:hover span { background: var(--paper); color: var(--ink); }
	dialog { border: 2px solid var(--ink); padding: 0; background: var(--paper); color: var(--ink); width: min(26rem, calc(100vw - 2rem)); max-height: calc(100dvh - 4rem); overflow-y: auto; }
	dialog::backdrop { background: rgb(29 43 58 / .55); }
	.in { padding: 1.2rem; display: grid; gap: 1rem; }
	ul { display: grid; gap: .65rem; padding-left: 1.1rem; list-style: square; }
	.end { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem 1.2rem; }
	.end button { min-height: 2.75rem; }
	@media (max-width: 860px) { .q { margin-right: -.6rem; margin-left: -.1rem; } }
</style>
