/** Nút camera nằm ở layout, còn chỗ nhận món nằm ở trang Dinh dưỡng: hai bên chuyển việc qua đây */
export const shot = $state<{ file: File | null; live: boolean }>({ file: null, live: false });
