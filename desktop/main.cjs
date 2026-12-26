// Vỏ máy tính của Proven Reps: mở bản web đã build qua địa chỉ app://proven-reps, không cần mạng
const { app, BrowserWindow, protocol, session, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

const ROOT = path.join(__dirname, 'web'), HOME = 'app://proven-reps';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain' };
let win = null;

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);

/** Chỉ đọc file nằm trong thư mục web; /an-ngu trỏ tới an-ngu.html */
async function serve(req) {
	const url = new URL(req.url);
	let name;
	try { name = decodeURIComponent(url.pathname); } catch { return new Response('', { status: 400 }); }
	const file = path.resolve(ROOT, `.${name}`), rel = path.relative(ROOT, file);
	if (url.host !== 'proven-reps' || rel.startsWith('..') || path.isAbsolute(rel)) return new Response('', { status: 403 });
	for (const f of rel ? [file, `${file.replace(/[\\/]$/, '')}.html`] : [path.join(ROOT, 'index.html')]) {
		try { return new Response(await fs.readFile(f), { headers: { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' } }); } catch { /* thử đường dẫn kế tiếp */ }
	}
	return new Response('', { status: 404 });
}
/** Liên kết ra ngoài mở bằng trình duyệt của máy, chỉ nhận https */
const outside = (url) => { if (/^https:\/\//.test(url)) void shell.openExternal(url); };

function open() {
	win = new BrowserWindow({
		width: 1280, height: 860, minWidth: 380, minHeight: 600, title: 'Proven Reps', backgroundColor: '#eef0dc', autoHideMenuBar: true,
		webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false }
	});
	win.webContents.setWindowOpenHandler(({ url }) => { outside(url); return { action: 'deny' }; });
	win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(`${HOME}/`)) { e.preventDefault(); outside(url); } });
	win.on('closed', () => { win = null; });
	void win.loadURL(`${HOME}/`);
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
	app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
	app.whenReady().then(() => {
		protocol.handle('app', serve);
		session.defaultSession.setPermissionRequestHandler((_, what, answer, d) => answer(what === 'media' && !!d.mediaTypes?.length && d.mediaTypes.every((t) => t === 'video'))); // chỉ camera, để chụp món
		open();
		app.on('activate', () => { if (!win) open(); });
	});
	app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
