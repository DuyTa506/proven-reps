import type { InferenceSession } from 'onnxruntime-web/wasm';
import { asset } from '$app/paths';
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import type { Bank } from '#lib/data/guess.ts';

type Loaded = { run: (x: Float32Array) => Promise<Float32Array>; bank: Bank };
let loading: Promise<Loaded> | null = null;

/** Tải model và kho vector ở lần chụp đầu; lỗi mạng thì lần sau tải lại */
const load = () => (loading ??= start().catch((e) => { loading = null; throw e; }));
async function start(): Promise<Loaded> {
	const get = async (u: string) => { const r = await fetch(u); if (!r.ok) throw new Error(`Không tải được ${u}`); return r; };
	const [ort, model, bank] = await Promise.all([import('onnxruntime-web/wasm'), get(`${asset('ai/food.onnx')}?v=${__AI__}`).then((r) => r.arrayBuffer()), get(`${asset('ai/vectors.json')}?v=${__AI__}`).then((r) => r.json() as Promise<Bank>)]);
	ort.env.wasm.wasmPaths = { wasm }; ort.env.wasm.numThreads = 1;
	const s: InferenceSession = await ort.InferenceSession.create(new Uint8Array(model), { executionProviders: ['wasm'] });
	return { bank, run: async (x) => (await s.run({ image: new ort.Tensor('float32', x, [1, 3, 224, 224]) })).vec.data as Float32Array };
}
/** Các cách nhìn một ảnh: [lấy bao nhiêu phần ở giữa, có lật không]. Cách đầu là cả ảnh. */
const VIEWS: [number, boolean][] = [[1, false], [1, true], [0.8, false], [0.8, true], [0.65, false]];
/** Cắt vuông giữa ảnh, thu về 224 px, xếp theo kênh màu 0–1 */
function pixels(im: ImageBitmap, [part, flip]: [number, boolean]): Float32Array {
	const n = Math.min(im.width, im.height) * part, c = document.createElement('canvas');
	c.width = c.height = 224;
	const g = c.getContext('2d', { willReadFrequently: true })!;
	g.fillStyle = '#fff'; g.fillRect(0, 0, 224, 224); g.imageSmoothingQuality = 'high';
	if (flip) { g.translate(224, 0); g.scale(-1, 1); }
	g.drawImage(im, (im.width - n) / 2, (im.height - n) / 2, n, n, 0, 0, 224, 224);
	const d = g.getImageData(0, 0, 224, 224).data, x = new Float32Array(3 * 224 * 224);
	for (let i = 0, k = 224 * 224; i < k; i++) for (let j = 0; j < 3; j++) x[j * k + i] = d[i * 4 + j] / 255;
	return x;
}
/**
 * Ảnh món ăn → vector và kho để so. Mọi thứ chạy trong trình duyệt, ảnh không gửi đi đâu.
 * Nhìn cả ảnh trước; `enough` chưa chịu thì nhìn thêm vài góc cắt rồi lấy trung bình.
 */
export async function look(file: Blob, enough: (vec: Float32Array, bank: Bank) => boolean): Promise<{ vec: Float32Array; bank: Bank }> {
	const im = await createImageBitmap(file);
	try {
		const m = await load(), first = await m.run(pixels(im, VIEWS[0]));
		if (enough(first, m.bank)) return { vec: first, bank: m.bank };
		const sum = Float32Array.from(first);
		for (const v of VIEWS.slice(1)) (await m.run(pixels(im, v))).forEach((x, i) => (sum[i] += x));
		const n = Math.hypot(...sum);
		return { vec: sum.map((x) => x / n), bank: m.bank };
	} finally { im.close(); }
}
