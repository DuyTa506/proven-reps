import { describe, expect, it } from 'vitest';
import { decide, sum } from '../src/lib/data/sync.ts';
const at = (rev: number, s = 'a', uid = 'u') => ({ uid, rev, sum: s });
describe('đồng bộ tài khoản', () => {
	it.each([
		['máy trống, tài khoản trống', null, 'a', true, 0, 'none'],
		['lần đầu đăng nhập, có dữ liệu trên máy', null, 'a', false, 0, 'push'],
		['máy mới, tài khoản có dữ liệu', null, 'a', true, 3, 'pull'],
		['cả hai đã có dữ liệu khác nhau', null, 'a', false, 3, 'ask'],
		['không có gì mới', at(3), 'a', false, 3, 'none'],
		['chỉ máy này đổi', at(3), 'b', false, 3, 'push'],
		['chỉ máy khác đổi', at(3), 'a', false, 4, 'pull'],
		['hai máy cùng đổi', at(3), 'b', false, 4, 'ask'],
		['đổi sang tài khoản khác thì không tự đè', at(3, 'a', 'x'), 'a', false, 3, 'ask'],
		['bản trên mạng đã bị xoá, máy còn dữ liệu', at(3), 'a', false, 0, 'push'],
		['vừa xoá sạch trên máy, mạng chưa đổi', at(3), 'b', true, 3, 'push']
	] as const)('%s', (_, mark, now, blank, rev, want) => expect(decide({ uid: 'u', mark, now, blank, rev })).toBe(want));
	it('dấu vân tay đổi khi nội dung đổi', () => { expect(sum('{"a":1}')).toBe(sum('{"a":1}')); expect(sum('{"a":1}')).not.toBe(sum('{"a":2}')); });
});
