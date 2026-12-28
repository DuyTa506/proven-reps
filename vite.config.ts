import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

/** Mã băm của model và kho vector, gắn vào đường dẫn để máy người dùng biết khi nào có bản mới */
const ai = ['food.onnx', 'vectors.json'].reduce((h, f) => h.update(readFileSync(new URL(`static/ai/${f}`, import.meta.url))), createHash('sha256')).digest('hex').slice(0, 10);

export default defineConfig({
	define: { __AI__: JSON.stringify(ai) },
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			adapter: adapter({ fallback: '404.html' })
		})
	]
});
