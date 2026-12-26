/** Lần đồng bộ gần nhất: của ai, bản số mấy, dấu vân tay dữ liệu lúc đó */
export type Mark = { uid: string; rev: number; sum: string };
export type Step = 'none' | 'push' | 'pull' | 'ask';
export type Remote = {
	get: () => Promise<{ text: string; rev: number } | null>;
	/** Ghi khi bản trên mạng vẫn là `from` (0 là chưa có). Trả về false nếu máy khác đã ghi trước. */
	put: (text: string, from: number) => Promise<boolean>;
};
export function sum(s: string): string {
	let a = 0x811c9dc5, b = 5381;
	for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; }
	return `${s.length}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}
/** Chỉ tự ghi hoặc tự lấy khi chắc chắn không mất gì; hai bên cùng đổi thì hỏi. */
export function decide(o: { uid: string; mark: Mark | null; now: string; blank: boolean; rev: number }): Step {
	const m = o.mark?.uid === o.uid ? o.mark : null, dirty = m ? m.sum !== o.now : !o.blank;
	if (!o.rev) return o.blank ? 'none' : 'push';
	if (m && m.rev === o.rev) return dirty ? 'push' : 'none';
	return dirty ? 'ask' : 'pull';
}
