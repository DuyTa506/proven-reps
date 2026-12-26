/** Tiếng báo hết giờ nghỉ và giữ màn hình sáng trong lúc tập */
const KEY = 'pr.sound';
let ctx: AudioContext | null = null, lock: WakeLockSentinel | null = null;
export const cue = $state({ on: true });
export function loadCue() { try { cue.on = localStorage.getItem(KEY) !== '0'; } catch { /* không lưu được thì để mặc định */ } }
export function setCue(on: boolean) { cue.on = on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* như trên */ } if (on) { unlock(); beep(1); } }
/** Trình duyệt chỉ cho phát tiếng sau khi người dùng bấm, nên gọi ở nút ghi hiệp */
export function unlock() { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume(); } catch { ctx = null; } }
/** 1 tiếng ngắn khi đếm lùi, 2 tiếng cao khi hết giờ */
export function beep(n: 1 | 2) {
	if (!cue.on) return;
	if (n === 2) navigator.vibrate?.([180, 90, 180]);
	if (!ctx || ctx.state !== 'running') return;
	for (let i = 0; i < n; i++) {
		const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.2;
		o.type = 'square'; o.frequency.value = n === 2 ? 880 : 520;
		g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
		o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.17);
	}
}
export async function awake(on: boolean) {
	try {
		if (!on) { await lock?.release(); lock = null; return; }
		if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
		lock = await navigator.wakeLock.request('screen');
	} catch { lock = null; }
}
