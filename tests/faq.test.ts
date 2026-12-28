import { describe, expect, it } from 'vitest';
import { FAQ, pickFaq, PLACES, TOPICS } from '../src/lib/data/faq.ts';

describe('hỏi nhanh', () => {
	it('đủ câu, mã không trùng, mỗi câu có nguồn https', () => {
		expect(FAQ.length).toBeGreaterThanOrEqual(28);
		expect(new Set(FAQ.map((x) => x.id)).size).toBe(FAQ.length);
		for (const x of FAQ) {
			expect(x.id).toMatch(/^[a-z0-9-]+$/);
			expect(x.q.length, x.id).toBeGreaterThan(8);
			expect(TOPICS, x.id).toContain(x.topic);
			expect(x.refs.length, x.id).toBeGreaterThan(0);
			for (const r of x.refs) {
				expect(r.vi.length, x.id).toBeGreaterThan(0);
				expect(r.url, x.id).toMatch(/^https:\/\//);
			}
		}
	});
	it('câu trả lời ngắn, không có gạch dài hay mũi tên', () => {
		for (const x of FAQ) {
			expect(x.a.length, x.id).toBeLessThanOrEqual(420);
			const text = `${x.q} ${x.a} ${x.more ?? ''} ${x.refs.map((r) => r.vi).join(' ')}`;
			expect(text, x.id).not.toMatch(/\u2014|[\u2190-\u21ff\u27f6\u2794\u2b05-\u2b07]/);
			const sentences = x.a.trim().split(/[.!?]+(?:\s|$)/).filter(Boolean).length;
			expect(sentences, x.id).toBeGreaterThanOrEqual(2);
			expect(sentences, x.id).toBeLessThanOrEqual(3);
		}
	});
	it('mọi nơi đều có ít nhất ba câu, mọi chủ đề đều có câu', () => {
		for (const place of PLACES) expect(FAQ.filter((x) => x.place.includes(place)).length, place).toBeGreaterThanOrEqual(3);
		for (const topic of TOPICS) expect(FAQ.filter((x) => x.topic === topic).length, topic).toBeGreaterThan(0);
		for (const x of FAQ) for (const place of x.place) expect(PLACES, x.id).toContain(place);
	});
	it('câu gợi ý giữ nguyên trong ngày và đổi sang ngày sau', () => {
		const t = new Date(2026, 11, 28, 9).getTime();
		expect(pickFaq('tuan', t).id).toBe(pickFaq('tuan', t + 36e5).id);
		expect(pickFaq('tuan', t).id).not.toBe(pickFaq('tuan', t + 864e5).id);
	});
});
