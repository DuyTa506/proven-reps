import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { fullPose, buildBones, JOINTS, palm, solePoints, worldPoint, type FullPose, type Skel } from './rig.ts';
import { duration, sample, type Anchor, type Motion } from './motions.ts';
import { ALONG, Fibres } from './own/fibres.ts';
import { BONES } from './own/skeleton.ts';
import { buildGear, type Gear } from './gear.ts';
import { place } from './place.ts';
import type { Kit } from './kit.ts';
import { reach } from './drag.ts';
import { Body, LOOK, type Sex } from './body.ts';
import FIT from './own/fit.json';
import { boneSid, STRUCTURES } from './structures.ts';

export type Layers = { skin: boolean; outer: boolean; deep: boolean; joint: boolean; bone: boolean };

const INK = '#1d2b3a', PAPER = '#eef0dc';
const N = STRUCTURES.length;

// Xương đi cứng theo khớp. Cơ là tấm cong dựng ngay trên card đồ hoạ quanh các đường thớ do Fibres tính.
const vert = /* glsl */ `
attribute float _sid; attribute vec3 aInk;
uniform sampler2D uState; uniform float uN;
varying vec3 vN; varying vec3 vV; varying vec3 vInk; varying float vAo; flat varying vec4 vSt; flat varying float vSid;
#ifdef FLESH
attribute vec4 aA; attribute vec4 aB; uniform highp sampler2D uLine;
vec4 at(float r, float i){ return texelFetch(uLine, ivec2(int(i), int(aA.x + clamp(r, 0., aA.w - 1.))), 0); }
#else
attribute float aJoint; attribute float aAo; uniform mat4 uBones[JOINTS];
#endif
void main(){
  vSt = texture2D(uState, vec2((_sid + .5) / uN, .5)); vSid = _sid;
  vec3 p, n;
#ifdef FLESH
  float x = aA.y * (aA.w - 1.), r = min(floor(x), aA.w - 2.), t = x - r, i = aA.z, i0 = max(i - 1., 0.), i1 = min(i + 1., ALONG - 1.);
  vec4 a = at(r - 1., i), b = at(r, i), c = at(r + 1., i), d = at(r + 2., i);
  vec4 C = .5 * (2. * b + (c - a) * t + (2. * a - 5. * b + 4. * c - d) * t * t + (3. * b - a - 3. * c + d) * t * t * t);
  vec3 U = .5 * ((c - a) + 2. * (2. * a - 5. * b + 4. * c - d) * t + 3. * (3. * b - a - 3. * c + d) * t * t).xyz * (aA.w - 1.);
  vec4 D = mix(at(r, i1), at(r + 1., i1), t) - mix(at(r, i0), at(r + 1., i0), t);
  float lu = max(length(U), 1e-5), ld = max(length(D.xyz), 1e-5), h = aB.x * C.w;
  vec3 N = cross(U, D.xyz); N *= aB.w / max(length(N), 1e-9);
  p = C.xyz + N * h * aB.y;
  n = normalize(N * aB.y * sign(aB.x) + 1e-4 * N - (U / lu) * abs(aB.x) * C.w * aB.z / lu - (D.xyz / ld) * abs(aB.x) * D.w * aB.y * aB.y / ld);
  vInk = aInk; vAo = mix(.25, 1., smoothstep(0., .62, aB.y)) * (aB.x < 0. && aA.w > 2.5 ? .6 : 1.);
#else
  mat4 M = uBones[int(aJoint + .5)]; p = (M * vec4(position, 1.)).xyz; n = mat3(M) * normal; vAo = aAo;
  vInk = vec3(position.y + position.z * .35, position.x * .9 - position.y * .5 + position.z * .6, 0.);
#endif
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vN = normalize(normalMatrix * n); vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
  if (vSt.g < .05) gl_Position = vec4(2., 2., 2., 1.);
}`;

// Cơ và xương tô khối tròn như hình giải phẫu; cơ đang làm việc đỏ rực, cơ nghỉ hồng nhạt.
const frag = /* glsl */ `
uniform float uPick, uPx; uniform vec3 uInk, uPaper, uRed, uOchre, uMuscle, uSun, uDark, uFill; uniform float uGloss, uRim, uRimK;
varying vec3 vN; varying vec3 vV; varying vec3 vInk; varying float vAo; flat varying vec4 vSt; flat varying float vSid;
void main(){
  if (uPick > .5) { gl_FragColor = vec4(floor(vSid / 256.) / 255., mod(vSid, 256.) / 255., 1., 1.); return; }
  if (vSt.g < .75 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y) * 2., 5.) > .5) discard;
#ifdef FLESH
  float bone = 0.;
#else
  float bone = 1.;
#endif
  vec3 n = normalize(vN), v = normalize(vV);
  if (!gl_FrontFacing && bone > .5) n = -n;
  float ao = smoothstep(.12, .95, vAo), rim = abs(dot(n, v)), act = vSt.r, tendon = vInk.z * (1. - bone);
  // Sợi cơ: vân mảnh dọc thớ, tự nhạt đi khi nhìn xa để không rối mắt
  float c = vInk.x / .0016, f = fwidth(c), grain = (sin(c * 6.283 + sin(vInk.y * 90.) * .7) * .6 + sin(c * 2.4 + 1.7) * .4) * smoothstep(.9, .2, f) * (1. - bone);
  vec3 L = normalize(uSun), col = mix(mix(uMuscle, vec3(.93, .88, .8), tendon * .88), vec3(.93, .9, .8), bone);
  col = mix(col, mix(uRed, uOchre, step(.5, vSt.a)), (act <= .01 ? 0. : mix(.35, 1., act)) * (1. - tendon * .7));
  if (vSt.b > .5) col = mix(col, uOchre, bone > .5 ? 1. : .25);
  // Đổ bóng tròn khối: sáng chính từ trên trái, sáng hắt lạnh bên phải, rãnh giữa các bó tối hẳn
  float key = dot(n, L), wrap = smoothstep(-.45, 1., key), side = max(dot(n, normalize(vec3(.8, .1, .3))), 0.);
  col *= mix(uDark, vec3(1.1, 1.08, 1.04), wrap) + side * uFill;
  col *= mix(vec3(.42, .3, .3), vec3(1.), ao) * (1. + grain * .09);
  col *= mix(vec3(1.), mix(uInk, vec3(1.), smoothstep(0., uRim * 1.3, rim)), uRimK * .6);
  float gloss = max(dot(n, normalize(L + v)), 0.); col += uGloss * (pow(gloss, 22.) * mix(.2, .12, bone) + pow(gloss, 90.) * .12 * (1. - bone)) * ao * (1. + grain * .5);
  if (vSt.b > .5) col = mix(col, uInk, smoothstep(.5, .36, rim));
  gl_FragColor = vec4(col, 1.);
}`;

type BoneFile = { pos: Float32Array; nor: Float32Array; ao: Float32Array; sid: Float32Array; joint: Float32Array; idx: Uint32Array };
/** Giải tệp xương do scripts/build-figure.ts ghi, rồi soi gương ra bên phải */
function unpack(buf: ArrayBuffer): BoneFile {
	const d = new DataView(buf), V = d.getUint32(0, true), T = d.getUint32(4, true), o = 8 + V * 12;
	const P = new Float32Array(V * 3), one = new Uint8Array(V);
	for (let k = 0; k < 3; k++) { let q = 0; for (let i = 0; i < V; i++) { q = ((q + d.getInt16(8 + (V * k + i) * 2, true) + 32768) & 65535) - 32768; P[i * 3 + k] = (q + (k === 1 ? 28000 : 0)) / 32000; } }
	const src = (i: number) => d.getUint8(8 + V * 10 + i), I = new Uint32Array(T);
	for (let i = 0, last = 0; i < T; i++) I[i] = last += d.getInt32(o + i * 4, true);
	let extra = 0; const map = new Int32Array(V);
	for (let i = 0; i < V; i++) if (!BONES[src(i)][3]) { one[i] = 1; map[i] = V + extra++; }
	const W = V + extra, r: BoneFile = { pos: new Float32Array(W * 3), nor: new Float32Array(W * 3), ao: new Float32Array(W), sid: new Float32Array(W), joint: new Float32Array(W), idx: new Uint32Array(0) };
	const put = (i: number, at: number, right: boolean) => {
		const m = right ? -1 : 1, j = d.getUint8(8 + V * 11 + i), n = (k: number) => d.getInt8(8 + V * (6 + k) + i) / 127;
		r.pos.set([P[i * 3] * m, P[i * 3 + 1], P[i * 3 + 2]], at * 3); r.nor.set([n(0) * m, n(1), n(2)], at * 3);
		r.ao[at] = n(3); r.sid[at] = boneSid(src(i), right ? 'R' : 'L'); r.joint[at] = right && JOINTS[j].name.endsWith('.L') ? j + SIDE : j;
	};
	for (let i = 0; i < V; i++) { put(i, i, false); if (one[i]) put(i, map[i], true); }
	const more: number[] = [];
	for (let i = 0; i < T; i += 3) if (one[I[i]]) more.push(map[I[i]], map[I[i + 2]], map[I[i + 1]]);
	r.idx = new Uint32Array(T + more.length); r.idx.set(I); r.idx.set(more, T);
	return r;
}
const SIDE = JOINTS.findIndex((j) => j.name === 'clavicle.R') - JOINTS.findIndex((j) => j.name === 'clavicle.L');

export class Viewer {
	readonly renderer: THREE.WebGLRenderer;
	readonly scene = new THREE.Scene();
	readonly camera = new THREE.PerspectiveCamera(26, 1, 0.1, 30);
	readonly controls: OrbitControls;
	readonly skel: Skel = buildBones();
	/** Xương và cơ, hai lưới dùng chung bộ biến màu */
	private body = new THREE.Group();
	private fibres?: Fibres;
	private ground!: THREE.Object3D;
	private mats: THREE.ShaderMaterial[] = [];
	private uni: Record<string, THREE.IUniform>;
	private pull = new Float32Array(N);
	private posed = true;
	private world = JOINTS.map(() => new THREE.Matrix4());
	private inv = JOINTS.map((j) => new THREE.Matrix4().makeTranslation(-j.at[0], -j.at[1], -j.at[2]));
	private stateData = new Uint8Array(N * 4);
	private state = new THREE.DataTexture(this.stateData, N, 1);
	private base = new Float32Array(N);
	private layers: Layers = { skin: false, outer: true, deep: true, joint: true, bone: true };
	private selected = new Set<number>();
	private props = new THREE.Group();
	private updateProps: () => void = () => {};
	private motion: Motion | null = null;
	private gear: Gear = null;
	private pose: FullPose = fullPose();
	private stretch = false;
	private effort = 1;
	private pickTarget = new THREE.WebGLRenderTarget(1, 1);
	private ro: ResizeObserver;
	private raf = 0;
	private last = 0;
	private dirty = true;
	private tween: { p0: THREE.Vector3; p1: THREE.Vector3; t0: THREE.Vector3; t1: THREE.Vector3; k: number } | null = null;
	private view = { center: new THREE.Vector3(0, 0.87, 0), h: 1.85, w: 0.9, yaw: 18, top: false, whole: true };
	private reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
	/** Đang bị ẩn: không vẽ để đỡ tốn pin */
	idle = false;
	playing = true;
	speed = 1;
	time = 0;
	onframe?: (effort: number, progress: number) => void;

	constructor(private host: HTMLElement) {
		this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, stencil: true });
		this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
		this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // màu mực khai báo thẳng theo sRGB
		host.append(this.renderer.domElement);
		const col = (h: string) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace);
		this.state.needsUpdate = true;
		this.uni = { ...LOOK, uState: { value: this.state }, uN: { value: N }, uPick: { value: 0 }, uPx: { value: 0.001 }, uBones: { value: this.world }, uInk: { value: col(INK) }, uPaper: { value: col(PAPER) }, uRed: { value: col('#d5301f') }, uOchre: { value: col('#e2a11b') }, uMuscle: { value: col('#b98a80') } };
		this.controls = new OrbitControls(this.camera, this.renderer.domElement);
		this.controls.enableDamping = true;
		this.controls.minDistance = 0.25;
		this.controls.maxDistance = 9;
		this.controls.maxPolarAngle = 1.8; // đừng chui xuống dưới sàn
		this.controls.addEventListener('start', () => (this.tween = null));
		this.scene.add(this.skel.bones[0], this.body, this.props, (this.ground = this.floor()));
		this.ro = new ResizeObserver(() => this.resize());
		this.ro.observe(host);
		this.resize();
		this.frame(true);
		this.raf = requestAnimationFrame(this.loop);
		// Trang chủ có thể tự chuyển trang trước khi hình dựng xong, nên đọc địa chỉ lúc mới mở
		if ([location.href, performance.getEntriesByType('navigation')[0]?.name].some((u) => u && new URL(u).searchParams.has('debug'))) void this.debug();
	}
	/** Bảng chỉnh ánh sáng, chỉ tải khi mở trang với ?debug */
	private async debug() {
		const { GUI } = await import('three/addons/libs/lil-gui.module.min.js'); if (this.gone) return;
		const g = (this.gui = new GUI({ title: 'Ánh sáng và nét mực' })), num = (k: 'uShadeK' | 'uGloss' | 'uRim' | 'uRimK' | 'uLine', name: string, max: number) => g.add(LOOK[k], 'value', 0, max, 0.01).name(name);
		for (const [k, n] of [['x', 'Sáng từ trái, phải'], ['y', 'Sáng từ dưới, trên'], ['z', 'Sáng từ sau, trước']] as const) g.add(LOOK.uSun.value, k, -1, 1, 0.01).name(n);
		g.addColor(LOOK.uShade, 'value').name('Vùng tối của da'); num('uShadeK', 'Độ đậm vùng tối da', 1); g.addColor(LOOK.uDark, 'value').name('Vùng tối của cơ'); g.addColor(LOOK.uFill, 'value').name('Sáng hắt');
		num('uGloss', 'Độ bóng', 2); num('uRim', 'Bề rộng rìa sẫm', 1); num('uRimK', 'Độ đậm rìa', 1); num('uLine', 'Nét viền (px)', 5);
		g.add({ log: () => console.log(JSON.stringify(Object.fromEntries(Object.entries(LOOK).map(([k, { value: v }]) => [k, typeof v === 'number' ? v : 'isColor' in v ? `#${v.getHexString(THREE.LinearSRGBColorSpace)}` : v.toArray()])))) }, 'log').name('In thông số ra console');
		g.onChange(() => { this.dirty = true; });
	}
	private gui?: { destroy(): void };

	private async file(url: string, onprogress?: (f: number) => void) {
		const res = await fetch(url);
		if (!res.ok || !res.body) throw new Error('Không tải được hình 3D');
		const total = +(res.headers.get('content-length') ?? 0); let got = 0;
		const count = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({ transform: (c, t) => { got += c.length; if (total) onprogress?.(Math.min(1, got / total)); t.enqueue(c); } });
		let buf = await new Response(res.body.pipeThrough(count)).arrayBuffer();
		// Có máy chủ tự giải nén .bin, có máy chủ không: nhìn hai byte đầu của gzip
		const h = new Uint8Array(buf, 0, 2);
		if (h[0] === 0x1f && h[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
		return buf;
	}
	private skin?: Body;
	private wanted?: Sex;
	private gone = false;
	/** Thân ngoài (da, tóc, đồ tập) nam hoặc nữ, chỉ tải khi người dùng bật */
	async loadBody(root: string, sex: Sex) {
		if (this.wanted === sex) return;
		this.wanted = sex;
		try {
			const [buf, relief] = await Promise.all([this.file(`${root}body-${sex}.bin?v=${FIT.v}`), new THREE.TextureLoader().loadAsync(`${root}relief-${sex}.webp?v=${FIT.v}`)]);
			if (this.gone || this.wanted !== sex) return;
			this.skin?.dispose();
			this.skin = new Body(buf, relief, this.inv, sex); this.scene.add(this.skin.group);
			this.skinPosed = false; this.dirty = true;
		} catch (e) { if (this.wanted === sex) this.wanted = undefined; throw e; }
	}
	private skinPosed = false;
	private sex: Sex = 'm';
	/** Cơ vừa với thân nam hay nữ */
	setSex(sex: Sex) { if (sex === this.sex) return; this.sex = sex; if (!this.fibres) return; this.fibres.refit(FIT[sex]); this.fibres.update(this.world, this.pull); this.dirty = true; }

	async load(url: string, onprogress?: (f: number) => void) {
		const b = unpack(await this.file(url, onprogress)), g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.nor, 3)); g.setAttribute('aAo', new THREE.BufferAttribute(b.ao, 1)); g.setAttribute('_sid', new THREE.BufferAttribute(b.sid, 1)); g.setAttribute('aJoint', new THREE.BufferAttribute(b.joint, 1));
		g.setIndex(new THREE.BufferAttribute(b.idx, 1));
		this.bones = g;
		// Tâm và cỡ của từng xương, để đưa máy quay tới khi tìm theo tên
		const span = new Map<number, THREE.Box3>(), at = new THREE.Vector3();
		for (let i = 0; i < b.sid.length; i++) { let s = span.get(b.sid[i]); if (!s) { span.set(b.sid[i], (s = new THREE.Box3())); STRUCTURES[b.sid[i]].j = b.joint[i]; } s.expandByPoint(at.fromArray(b.pos, i * 3)); }
		for (const [i, s] of span) { STRUCTURES[i].c = s.getCenter(at).toArray(); STRUCTURES[i].r = s.getSize(at).length() / 2; }
		const list = STRUCTURES.flatMap((s, sid) => (s.def && s.s !== 'M' ? [{ def: s.def, sid, side: s.s }] : []));
		this.fibres = new Fibres(list, (n) => JOINTS.findIndex((j) => j.name === n), JOINTS.map(() => new THREE.Matrix4()), FIT[this.sex]);
		const mat = (o: THREE.ShaderMaterialParameters, u = {}) => { const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, uniforms: { ...this.uni, ...u }, ...o }); this.mats.push(m); return m; };
		const bones = new THREE.Mesh(g, mat({ defines: { JOINTS: JOINTS.length } })), flesh = new THREE.Mesh(this.fibres.geo, mat({ defines: { FLESH: 1, ALONG: `${ALONG}.` } }, { uLine: { value: this.fibres.tex } }));
		bones.frustumCulled = flesh.frustumCulled = false;
		this.body.add(bones, flesh);
		this.posed = this.dirty = true;
	}

	// ── Trạng thái cơ ──
	/** Mức kích hoạt nền 0–1 theo mã cấu trúc. `stretch` = in mực vàng (đang giãn) thay vì đỏ. */
	setActivation(map: Map<number, number>, stretch = false) {
		this.posed = true;
		this.base.fill(0);
		for (const [k, v] of map) this.base[k] = v;
		this.stretch = stretch;
		this.dirty = true;
	}
	setLayers(l: Layers) { this.layers = l; this.dirty = true; }
	/** Chỉ giữ phần đang chọn và bộ xương */
	set only(v: boolean) { this.alone = v; this.dirty = true; }
	private alone = false;
	select(ids: Iterable<number>) { this.selected = new Set(ids); this.dirty = true; }
	private writeState() {
		const { outer, deep, joint, bone } = this.layers, sel = this.selected, only = this.alone && sel.size > 0;
		let inner = false, under = false;
		for (const i of sel) { if (STRUCTURES[i].def?.inner) inner = true; if (STRUCTURES[i].l !== 2) under = true; }
		for (let i = 0; i < N; i++) {
			const l = STRUCTURES[i].l, on = this.base[i] > 0.01 || sel.has(i);
			let vis = l === 0 ? bone : only ? false : l === 1 ? deep : l === 2 ? outer : joint;
			if (sel.has(i) || (on && !only)) vis = true;
			// Đang chọn phần nằm sâu: in mờ lớp nông che bên trên; nằm trong xương thì xương cũng mờ
			const ghost = vis && !sel.has(i) && (inner || (l === 2 && !on && under));
			// Xương đang chọn in mực vàng; viền trắng như ở cơ thì không nổi trên nền xương
			const o = i * 4, dig = l === 0 && sel.has(i);
			this.stateData[o] = dig ? 200 : Math.round(255 * Math.min(1, this.base[i] * this.effort));
			this.stateData[o + 1] = vis ? (ghost ? 128 : 255) : 0;
			this.stateData[o + 2] = sel.has(i) ? 255 : 0;
			this.stateData[o + 3] = this.stretch || dig ? 255 : 0;
		}
		this.state.needsUpdate = true;
		const skin = this.layers.skin && !!this.skin && !only;
		if (this.skin) { this.skin.group.visible = skin; this.skin.alone = !outer && !deep && !bone; }
	}

	// ── Chuyển động ──
	setMotion(m: Motion | null, gear: Gear = null, refit = true, kit: Kit | null = null) {
		if (kit?.bar || m?.bar) gear = 'barbell';
		this.motion = m;
		this.gear = gear;
		this.time = 0;
		this.glide = null;
		this.effort = m ? 0 : 1;
		if (!m) this.pose = fullPose();
		this.buildGear(m, gear, kit);
		if (refit) this.fit(m ? m.cam : 18);
		this.tick(0);
	}
	/** Đặt tư thế tĩnh (trang khớp) */
	setPose(p: FullPose, anchor: Anchor = 'ground', y = 0) {
		this.motion = null;
		this.effort = 1;
		this.pose = p;
		this.place(p, anchor, y);
		this.updateProps();
		this.dirty = true;
	}
	// ── Kéo thả cơ thể ──
	private held: { joint: string; at: [number, number, number]; start: THREE.Vector3; hit: THREE.Vector3; plane: THREE.Plane } | null = null;
	private ray = new THREE.Raycaster();
	private aimAt(x: number, y: number) { const r = this.renderer.domElement.getBoundingClientRect(); this.ray.setFromCamera(new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, 1 - ((y - r.top) / r.height) * 2), this.camera); return this.ray.ray; }
	/** Nắm phần cơ thể dưới con trỏ; trả về false nếu trỏ ra ngoài thân */
	grab(x: number, y: number, touch = false): boolean {
		const g = this.bones; if (!g) return false;
		const on = this.pick(x, y) >= 0, ray = this.aimAt(x, y), P = g.attributes.position, J = g.attributes.aJoint, v = new THREE.Vector3(), eye = this.camera.position, mid = eye.distanceTo(this.controls.target); let best = 1, at = -1;
		for (let i = 0; i < P.count; i += 7) { v.fromBufferAttribute(P, i).applyMatrix4(this.world[J.getX(i)]); const d = ray.distanceToPoint(v), c = d + 0.12 * (v.distanceTo(eye) - mid + 1); if (d < (on ? 0.13 : touch ? 0.075 : 0.04) && c < best) { best = c; at = i; } }
		if (at < 0) return false;
		v.fromBufferAttribute(P, at); const joint = JOINTS[J.getX(at)].name, p = v.toArray() as [number, number, number], start = worldPoint(this.skel, joint, p), plane = new THREE.Plane().setFromNormalAndCoplanarPoint(this.camera.getWorldDirection(new THREE.Vector3()), start), hit = ray.intersectPlane(plane, new THREE.Vector3());
		if (!hit) return false;
		this.held = { joint, at: p, start, hit, plane }; this.tween = null; this.controls.enabled = false;
		return true;
	}
	/** Kéo tới vị trí con trỏ, trả về tư thế mới */
	drag(x: number, y: number, both: boolean): FullPose | null {
		const h = this.held, q = h && this.aimAt(x, y).intersectPlane(h.plane, new THREE.Vector3()); if (!h || !q) return null;
		this.pose = reach(this.skel, this.pose, h.joint, h.at, q.sub(h.hit).add(h.start), both); this.posed = this.dirty = true;
		return this.pose;
	}
	drop() { this.held = null; this.controls.enabled = true; }
	private bones?: THREE.BufferGeometry;

	private glide: { from: number; to: number; k: number; s: number; done: () => void } | null = null;
	/** Trôi tới một mốc rồi dừng, để thấy cử động ở giữa hai mốc */
	stepTo(progress: number, done: () => void) {
		if (!this.motion) return;
		const T = duration(this.motion), from = ((this.time % T) + T) % T;
		let to = progress * T;
		if (to < from - 0.01 && from - to > T / 2) to += T; // từ mốc cuối về mốc đầu thì đi tiếp cho hết vòng
		if (this.reduced || Math.abs(to - from) < 0.02) { this.seek(progress); done(); return; }
		this.glide = { from, to, k: 0, s: Math.min(1.4, Math.max(0.4, Math.abs(to - from))), done };
	}
	seek(progress: number) { this.glide = null; if (this.motion) { this.time = progress * duration(this.motion); this.tick(0); } }

	private place(p: FullPose, anchor: Anchor, y: number) { place(this.skel, p, anchor, y); this.posed = true; }

	private tick(dt: number) {
		const m = this.motion;
		if (!m) return;
		this.time += dt * this.speed;
		const r = sample(m, this.time);
		this.pose = r.pose;
		this.effort = r.effort;
		this.place(r.pose, m.anchor, m.y);
		this.updateProps();
		const T = duration(m);
		this.onframe?.(r.effort, (((this.time % T) + T) % T) / T);
		this.dirty = true;
	}

	// ── Máy quay ──
	/** Căn khung hình để thấy trọn biên độ chuyển động */
	fit(yaw = this.view.yaw, instant = false) {
		const box = new THREE.Box3(), m = this.motion, v = new THREE.Vector3();
		const eat = () => {
			for (const b of this.skel.bones) box.expandByPoint(b.getWorldPosition(v));
			box.expandByPoint(worldPoint(this.skel, 'head', [0, 1.75, 0]));
			for (const s of ['L', 'R'] as const) { const h = palm(this.skel, s); box.expandByPoint(h); if (this.gear === 'barbell') { box.expandByPoint(h.clone().add(v.set(s === 'L' ? 0.5 : -0.5, 0.16, 0))); box.expandByPoint(h.add(v.set(0, -0.16, 0))); } for (const p of solePoints(this.skel, s)) box.expandByPoint(p); }
		};
		if (m) { const T = duration(m); for (let i = 0; i < 10; i++) { this.place(sample(m, (i / 10) * T).pose, m.anchor, m.y); eat(); } }
		else { this.place(this.pose, 'ground', 0); eat(); }
		if (m && this.props.children.length) {
			// Máy móc cũng phải lọt khung, nhưng không để máy to làm người bé lại quá
			this.place(m.frames[0].p, m.anchor, m.y); this.updateProps(); this.props.updateMatrixWorld(true);
			const near = box.clone().expandByScalar(m.own ? 0.55 : 0.38), all = new THREE.Box3().setFromObject(this.props).intersect(near);
			if (!all.isEmpty()) box.union(all);
		}
		const size = box.getSize(v.clone());
		const a = THREE.MathUtils.degToRad(yaw);
		box.getCenter(this.view.center);
		this.view.h = size.y / 0.83; // đầu và chân gần máy quay hơn tâm nên chừa thêm, đo trên hình ra đúng 85% chiều cao khung
		this.view.whole = true;
		this.view.w = Math.abs(size.x * Math.cos(a)) + Math.abs(size.z * Math.sin(a)) + 0.28;
		this.view.yaw = yaw;
		this.view.top = false;
		this.frame(instant);
	}
	/** Đưa máy quay tới một cấu trúc */
	focus(ids: number[]) {
		if (!ids.length) return;
		// Dây chằng, sụn nhỏ xíu: chỉ nhìn một bên cho gần
		const tiny = ids.every((i) => STRUCTURES[i].l === 3);
		if (tiny && ids.some((i) => STRUCTURES[i].s === 'L')) ids = ids.filter((i) => STRUCTURES[i].s === 'L');
		const c = new THREE.Vector3(), p = new THREE.Vector3();
		let r = tiny ? 0.02 : 0.12;
		for (const i of ids) { const s = STRUCTURES[i]; worldPoint(this.skel, JOINTS[s.j].name, s.c, p); c.add(p); r = Math.max(r, s.r); }
		c.divideScalar(ids.length);
		for (const i of ids) { const s = STRUCTURES[i]; r = Math.max(r, worldPoint(this.skel, JOINTS[s.j].name, s.c, p).distanceTo(c) + s.r * 0.8); }
		const s0 = STRUCTURES[ids[0]];
		// Cơ nằm sau trục thân thì nhìn từ sau
		const cam = s0.def?.cam, back = s0.c[2] < -0.012;
		this.view.center.copy(c); this.view.whole = false;
		this.view.h = Math.max(tiny ? 0.2 : 0.75, r * 2.6);
		this.view.w = Math.max(tiny ? 0.16 : 0.55, r * 2);
		this.view.yaw = typeof cam === 'number' ? cam : back && !cam ? 158 : 22;
		this.view.top = cam === 'top';
		this.frame();
	}
	private _inset: [number, number] | null = null;
	/** Số điểm ảnh bị nút che ở mép trên và mép dưới */
	set inset(v: [number, number] | null) { if (String(v) === String(this._inset)) return; this._inset = v; if (this.motion) this.frame(); }
	private frame(instant = false) {
		const f = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)), a = THREE.MathUtils.degToRad(this.view.yaw);
		const H = this.host.clientHeight, small = H < 560, [top, bottom] = this._inset ?? [0, 0], { whole } = this.view, free = this._inset ? Math.max(0.3, (H - top - bottom) / H) : 1;
		const d = this._inset ? Math.max(this.view.h / 2 / f / free, this.view.w / 2 / f / Math.max(0.2, this.camera.aspect)) * (whole ? 1 : 1.02) + (whole ? 0 : 0.1) : whole ? Math.max(this.view.h / 2 / f, this.view.w / 2 / f / Math.max(0.2, this.camera.aspect)) * (small ? 1.28 : 1) : Math.max(this.view.h / 2 / f, this.view.w / 2 / f / Math.max(0.2, this.camera.aspect)) * (small ? 1.22 : 1.06) + (this.view.h < 0.5 ? 0.06 : 0.25);
		// Bài đu xà, nhảy cao cần lùi xa hơn mức thường, nếu không máy quay bị chặn lại và hình trôi khỏi khung
		this.controls.maxDistance = Math.max(9, d * 1.25);
		// Nhìn thẳng từ trên xuống một phần nhỏ thì bóng sàn chỉ làm rối
		this.ground.visible = !(this.view.top && !this.motion);
		// Chừa chỗ cho thanh điều khiển ở mép dưới; khung nhỏ thì 85% tính trên phần không bị thanh che
		const t1 = this.view.center.clone(), drop = d * f * (this._inset ? (bottom - top) / H : whole ? (small ? 0.24 : 0) : small ? 0.13 : 0.06);
		if (this.view.top) t1.add(new THREE.Vector3(Math.sin(a) * drop, 0, Math.cos(a) * drop)); else t1.y -= drop;
		const p1 = t1.clone().add(this.view.top ? new THREE.Vector3(Math.sin(a) * d * 0.09, d, Math.cos(a) * d * 0.09) : new THREE.Vector3(Math.sin(a) * d, d * (this.motion ? 0.1 : 0.035), Math.cos(a) * d));
		if (instant || this.reduced) { this.camera.position.copy(p1); this.controls.target.copy(t1); this.controls.update(); this.dirty = true; }
		else this.tween = { p0: this.camera.position.clone(), p1, t0: this.controls.target.clone(), t1, k: 0 };
	}
	zoom(k: number) { this.tween = null; const t = this.controls.target, d = this.camera.position.clone().sub(t); this.tween = { p0: this.camera.position.clone(), p1: t.clone().add(d.setLength(THREE.MathUtils.clamp(d.length() * k, this.controls.minDistance, this.controls.maxDistance))), t0: t.clone(), t1: t.clone(), k: 0 }; }
	turn(deg: number) { this.view.yaw += deg; this.view.top = false; this.frame(); }
	/** Nhìn từ một góc định sẵn, vẫn giữ nguyên thời điểm đang dừng */
	look(yaw: number, top = false) { const t = this.time; this.fit(yaw, true); this.time = t; this.view.top = top; this.frame(); this.tick(0); }

	// ── Chọn cơ bằng cách vẽ mã cấu trúc ra 1 điểm ảnh ──
	pick(clientX: number, clientY: number): number {
		if (!this.fibres) return -1;
		const r = this.renderer.domElement.getBoundingClientRect();
		const w = Math.round(r.width), h = Math.round(r.height);
		this.camera.setViewOffset(w, h, Math.floor(clientX - r.left), Math.floor(clientY - r.top), 1, 1);
		this.uni.uPick.value = 1;
		this.props.visible = false;
		const buf = new Uint8Array(4);
		this.renderer.setRenderTarget(this.pickTarget);
		this.renderer.setClearColor(0, 0);
		this.renderer.clear();
		this.renderer.render(this.body, this.camera);
		this.renderer.readRenderTargetPixels(this.pickTarget, 0, 0, 1, 1, buf);
		this.renderer.setRenderTarget(null);
		this.uni.uPick.value = 0;
		this.props.visible = true;
		this.camera.clearViewOffset();
		this.dirty = true;
		return buf[2] < 128 ? -1 : buf[0] * 256 + buf[1];
	}

	// ── Dụng cụ ──
	private flat(c: string) { return new THREE.MeshBasicMaterial({ color: new THREE.Color().setStyle(c, THREE.LinearSRGBColorSpace) }); }
	private piece(geo: THREE.BufferGeometry, fill = PAPER) {
		const g = new THREE.Group();
		g.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color().setStyle(fill, THREE.LinearSRGBColorSpace), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
		g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 35), new THREE.LineBasicMaterial({ color: new THREE.Color().setStyle(INK, THREE.LinearSRGBColorSpace) })));
		return g;
	}
	private buildGear(m: Motion | null, gear: Gear, kit: Kit | null) {
		this.props.traverse((o) => { const x = o as THREE.Mesh; x.geometry?.dispose(); (x.material as THREE.Material | undefined)?.dispose(); });
		this.props.clear();
		this.updateProps = () => {};
		if (!m) return;
		this.updateProps = buildGear({ s: this.skel, P: this.props, m, piece: (g, f) => this.piece(g, f), at: (i) => this.place(m.frames[i].p, m.anchor, m.y) }, gear, kit);
	}

	/** Bóng tiếp xúc: mỗi phần thân gần sàn in một vệt elip mềm, càng nhấc cao càng loãng và rộng ra */
	private shade = Array.from({ length: 9 }, () => ({ a: new THREE.Vector4(), r: new THREE.Vector2() }));
	private floor() {
		const m = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.ShaderMaterial({
			transparent: true, depthWrite: false, defines: { BLOBS: this.shade.length },
			uniforms: { uInk: this.uni.uInk, uA: { value: this.shade.map((b) => b.a) }, uR: { value: this.shade.map((b) => b.r) } },
			vertexShader: 'varying vec2 p; void main(){ vec4 w = modelMatrix * vec4(position, 1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
			fragmentShader: `uniform vec3 uInk; uniform vec4 uA[BLOBS]; uniform vec2 uR[BLOBS]; varying vec2 p;
void main(){
  float keep = 1.;
  for (int i = 0; i < BLOBS; i++) {
    vec2 a = uA[i].xy, d = uA[i].zw - a; float L = length(d); vec2 u = L > 1e-4 ? d / L : vec2(1., 0.), q = p - a - d * .5;
    float e = length(vec2(dot(q, u) / (L * .5 + uR[i].x), dot(q, vec2(-u.y, u.x)) / uR[i].x)); // elip dài theo phần thân
    keep *= 1. - uR[i].y * pow(max(1. - e * e, 0.), 1.6);
  }
  gl_FragColor = vec4(uInk, 1. - keep);
}`
		}));
		m.rotation.x = -Math.PI / 2;
		m.position.y = -0.002;
		m.renderOrder = -2;
		return m;
	}
	private castShade() {
		const at = (n: string) => this.skel.bones[JOINTS.findIndex((j) => j.name === n)].getWorldPosition(new THREE.Vector3());
		const feet = (['L', 'R'] as const).map((s) => solePoints(this.skel, s)), blob = (i: number, a: THREE.Vector3, b: THREE.Vector3, r: number, ink: number, fade: number) => {
			const h = Math.max(0, Math.min(a.y, b.y)), k = Math.exp(-h / fade); this.shade[i].a.set(a.x, a.z, b.x, b.z); this.shade[i].r.set(r * (1 + h * 0.8), ink * k);
		};
		feet.forEach((f, i) => { blob(i, f[0], f[2], 0.075, 0.62, 0.09); blob(i + 2, at(i ? 'tibia.R' : 'tibia.L'), f[0], 0.1, 0.4, 0.09); const p = palm(this.skel, i ? 'R' : 'L'); blob(i + 4, p, p, 0.09, 0.5, 0.08); });
		blob(6, at('pelvis'), at('thorax'), 0.2, 0.4, 0.3);
		// Quầng rộng rất nhạt gom cả người lại trên mặt sàn
		const L = feet[0][1], R = feet[1][1], low = Math.min(...feet.flat().map((p) => p.y)); blob(7, L.clone().setY(low), R.clone().setY(low), 0.26, 0.2, 0.9);
		blob(8, at('head'), at('neck1'), 0.12, 0.35, 0.2);
	}

	private resize() {
		const w = this.host.clientWidth, h = this.host.clientHeight;
		if (!w || !h) return;
		this.renderer.setSize(w, h);
		this.uni.uPx.value = (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / (h * this.renderer.getPixelRatio());
		this.camera.aspect = w / h;
		this.camera.updateProjectionMatrix();
		this.frame(true);
	}
	private loop = (now: number) => {
		this.raf = requestAnimationFrame(this.loop);
		if (this.idle) return;
		const dt = Math.min(0.05, (now - this.last) / 1000);
		this.last = now;
		if (this.glide && this.motion) {
			const g = this.glide;
			g.k = Math.min(1, g.k + (dt * this.speed) / g.s);
			this.time = g.from + (g.to - g.from) * g.k;
			this.tick(0);
			if (g.k >= 1) { this.glide = null; g.done(); }
		} else if (this.playing && this.motion) this.tick(dt);
		if (this.tween) {
			const w = this.tween;
			w.k = Math.min(1, w.k + dt / 0.7);
			const e = 1 - (1 - w.k) ** 3;
			// Xoay quanh mục tiêu thay vì cắt thẳng qua thân người
			const a = new THREE.Spherical().setFromVector3(w.p0.clone().sub(w.t0)), b = new THREE.Spherical().setFromVector3(w.p1.clone().sub(w.t1));
			let dth = b.theta - a.theta;
			dth = Math.atan2(Math.sin(dth), Math.cos(dth));
			this.controls.target.lerpVectors(w.t0, w.t1, e);
			this.camera.position.setFromSpherical(new THREE.Spherical(a.radius + (b.radius - a.radius) * e, a.phi + (b.phi - a.phi) * e, a.theta + dth * e)).add(this.controls.target);
			this.dirty = true;
			if (w.k >= 1) this.tween = null;
		}
		if (this.controls.update()) this.dirty = true;
		if (this.dirty) this.render();
	};
	render() {
		this.dirty = false;
		this.writeState();
		if (this.posed && this.fibres) {
			this.posed = false;
			this.world.forEach((m, i) => m.multiplyMatrices(this.skel.bones[i].matrixWorld, this.inv[i]));
			for (let i = 0; i < N; i++) this.pull[i] = this.stretch ? 0 : this.base[i] * this.effort;
			this.fibres.update(this.world, this.pull);
			this.castShade();
			this.skinPosed = false;
		}
		if (this.skin?.group.visible && !this.skinPosed) { this.skinPosed = true; this.skin.pose(this.world); }
		this.renderer.render(this.scene, this.camera);
	}
	dispose() {
		this.gone = true;
		this.gui?.destroy();
		this.skin?.dispose();
		cancelAnimationFrame(this.raf);
		this.ro.disconnect();
		this.controls.dispose();
		this.buildGear(null, null, null);
		this.fibres?.dispose();
		for (const o of this.body.children) (o as THREE.Mesh).geometry.dispose();
		for (const m of this.mats) m.dispose();
		this.state.dispose();
		this.pickTarget.dispose();
		this.renderer.dispose();
		this.renderer.domElement.remove();
	}
}
