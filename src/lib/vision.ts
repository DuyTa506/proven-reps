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
/** Cắt vuông giữa ảnh, thu về 224 px, xếp theo kênh màu 0–1 */
async function pixels(file: Blob): Promise<Float32Array> {
	const im = await createImageBitmap(file), n = Math.min(im.width, im.height), c = document.createElement('canvas');
	c.width = c.height = 224;
	const g = c.getContext('2d', { willReadFrequently: true })!;
	g.fillStyle = '#fff'; g.fillRect(0, 0, 224, 224); g.imageSmoothingQuality = 'high';
	g.drawImage(im, (im.width - n) / 2, (im.height - n) / 2, n, n, 0, 0, 224, 224); im.close();
	const d = g.getImageData(0, 0, 224, 224).data, x = new Float32Array(3 * 224 * 224);
	for (let i = 0, k = 224 * 224; i < k; i++) for (let j = 0; j < 3; j++) x[j * k + i] = d[i * 4 + j] / 255;
	return x;
}
/** Ảnh món ăn → vector và kho để so. Mọi thứ chạy trong trình duyệt, ảnh không gửi đi đâu. */
export async function look(file: Blob): Promise<{ vec: Float32Array; bank: Bank }> {
	const x = await pixels(file), m = await load();
	return { vec: await m.run(x), bank: m.bank };
}
