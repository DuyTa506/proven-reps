import * as THREE from 'three';
import { applyPose, BIND, buildBones, fullPose, JOINTS } from './rig.ts';

export type Sex = 'm' | 'f';
/** 0 da, 1 đồ tập, 2 mắt, 3 tóc, 4 mày và mi */
type Kind = 0 | 1 | 2 | 3 | 4;

/** Màu phẳng của từng phần, cùng bảng màu với giao diện: da là giấy, tóc là mực loãng */
const TONE: Record<Kind, string> = { 0: '#eef0dc', 1: '#8796a0', 2: '#eef0dc', 3: '#4a5560', 4: '#1d2b3a' };

const ink = (h: string) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace);
/** Ánh sáng và nét mực, dùng chung cho da, vải, cơ, xương. Mở trang với ?debug để chỉnh trực tiếp */
export const LOOK = {
	/** Hướng sáng chính, theo máy quay */ uSun: { value: new THREE.Vector3(-0.48, 0.67, 0.68) },
	/** Màu vùng tối của da và vải, độ đậm */ uShade: { value: ink('#1d2b3a') }, uShadeK: { value: 0.3 },
	/** Màu vùng tối của cơ và xương, màu sáng hắt */ uDark: { value: ink('#5c4549') }, uFill: { value: ink('#1a1f29') },
	/** Độ bóng của cơ và xương */ uGloss: { value: 0.3 },
	/** Rìa sẫm: bề rộng và độ đậm */ uRim: { value: 0.38 }, uRimK: { value: 0.7 },
	/** Nét viền ngoài, điểm ảnh; khung nhỏ thì mảnh bớt theo */ uLine: { value: 1.5 }
};

const ARM = JOINTS.map((j) => +/^(humerus|radius|ulna|hand|finger|thumb)/.test(j.name));

const vert = /* glsl */ `
attribute vec4 aJ; attribute vec4 aW; attribute vec4 aRest; uniform vec4 uReal[JOINTS]; uniform vec4 uDual[JOINTS]; uniform float uNear, uPen; uniform vec2 uRes;
varying vec4 vQ; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv; varying vec4 vRest;
vec3 turn(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
vec3 slide(vec4 a, vec4 b){ return 2. * (a.w * b.xyz - b.w * a.xyz + cross(a.xyz, b.xyz)); }
void main(){
  // Trộn cặp quaternion giữ được thể tích ở khuỷu, gối, háng; ở vai góc xoay quá rộng nên trộn thẳng vị trí cho khỏi phồng
  vec4 q0 = uReal[int(aJ.x + .5)], qr = vec4(0.), qd = vec4(0.); vec3 o = position, l = vec3(0.);
#if KIND == 1
  o += normal * .006;
#endif
#if KIND == 0
  // Phần da nằm dưới quần lùi vào một chút để vải luôn ở ngoài
  o -= normal * .011 * step(abs(o.x), .3) * smoothstep(HEM + .004, HEM + .03, o.y) * (1. - smoothstep(WAIST - .03, WAIST - .004, o.y));
#endif
  for (int k = 0; k < 4; k++) { int j = int(aJ[k] + .5); vec4 a = uReal[j], b = uDual[j]; float w = aW[k] * (dot(q0, a) < 0. ? -1. : 1.); qr += a * w; qd += b * w; l += aW[k] * (turn(a, o) + slide(a, b)); }
  float ql = length(qr); qr /= ql; qd /= ql;
  vec3 p = turn(qr, o) + slide(qr, qd);
  p = mix(p, l, 1. - smoothstep(.12, .24, distance(vec3(abs(position.x), position.yz), vec3(.165, 1.35, -.02))));
  vQ = qr;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vN = normalize(normalMatrix * turn(qr, normal)); vV = -mv.xyz; vP = position; vUv = uv; vRest = aRest;
  gl_Position = projectionMatrix * mv;
  // Cơ phồng lên có thể nhô qua da vài milimét: tính độ sâu của da gần máy quay hơn một chút
  vec4 q = projectionMatrix * vec4(mv.xy, mv.z + uNear, 1.); gl_Position.z = q.z / q.w * gl_Position.w;
#ifdef HULL
  // Vỏ mực: nở ra đúng số điểm ảnh cho trước nên gần hay xa nét vẫn dày như nhau
  vec2 e = (projectionMatrix * vec4(vN, 0.)).xy * uRes; gl_Position.xy += e / max(length(e), 1e-4) * uPen * 2. / uRes * gl_Position.w;
#endif
}`;
const frag = /* glsl */ `
uniform sampler2D uRelief; uniform vec3 uInk, uTone, uCloth, uSun, uShade; uniform float uSee, uPen, uShadeK, uRim, uRimK; uniform mat3 normalMatrix;
varying vec4 vQ;
vec3 turn(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv; varying vec4 vRest;
// Áo ba lỗ vẽ thẳng lên thân: khoảng cách (m) tới mép vải, dương là nằm trong áo. Dưới nách vải ôm hết sườn, chỉ chừa cánh tay
float top(vec3 p){
  float ax = abs(p.x), front = smoothstep(-.05, .03, p.z), neck = 1.382 + (1.6 * ax * ax - .03) * front, hole = max(.142 - .3 * clamp(p.y - 1.27, 0., .05) - ax, 1.243 - p.y);
  return min(min(min(p.y - 1.165, 1.5 - p.y), max((.3 - vRest.w) * .12, p.y - 1.262)), min(hole, max(neck - p.y, min(ax - .078, .127 - ax))));
}
void main(){
#if KIND == 2
  if (uSee < .4) discard; gl_FragColor = vec4(uTone, 1.); return;
#endif
  vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n;
  float nv = max(dot(n, v), 0.), ink = uRimK * (1. - smoothstep(uRim * .16, uRim, nv)), a = 1., cut = 0.; vec3 L = normalize(uSun);
#if KIND == 0
  // Múi và rãnh cơ in sẵn, xoay theo khớp như pháp tuyến; mặt thì giữ trơn như ma-nơ-canh
  vec4 g = texture2D(uRelief, vUv); float body = 1. - smoothstep(1.5, 1.56, vP.y); cut = smoothstep(0., .6, 1. - g.a) * body;
  n = normalize(n + normalMatrix * turn(normalize(vQ), (g.rgb * 255. - 128.) / 127.) * GAIN * body);
#endif
  vec3 tone = uTone; float edge = 1., cloth = 0.;
#if KIND == 1
  edge = min(vP.y - HEM, WAIST - vP.y); cloth = 1.; if (edge < 0. || vP.y > 1.1) discard;
#elif KIND == 0 && defined(TOP)
  edge = vRest.y > 1.1 ? top(vRest.xyz) : -1.; cloth = step(0., edge); tone = mix(uTone, uCloth, cloth);
#endif
#if KIND == 0
  if (uSee < .4 && abs(vP.x) < .3 && ((vP.y > HEM + .012 && vP.y < WAIST - .012))) discard;
#endif
  if (cloth > .5) { ink = max(ink * .25, 1. - smoothstep(uPen - .6, uPen + .6, edge / max(fwidth(edge), 1e-6))); cut = 0.; }
  // Một màu phẳng, vùng tối ngả màu mực, không bóng
  float d = smoothstep(-.25, .75, dot(n, L)); vec3 c = mix(mix(tone, uShade, uShadeK * (1. - .45 * cloth)), tone, d);
  c = mix(c, uInk, max(ink, cut * .1));
#if KIND == 0
  a = mix(uSee, 1., max(cloth, ink * step(.4, uSee)));
#endif
#if KIND == 3
  a = step(.4, uSee) * .9 + .1;
#endif
#ifdef BACK
  a = 1.;
#endif
#ifdef HULL
#if KIND == 1
  if (edge < 0.) discard;
#endif
  c = uInk; a = 1.;
#endif
  gl_FragColor = vec4(c, a);
}`;

type Part = { kind: Kind; geo: THREE.BufferGeometry };
/** Giải tệp do scripts/build-body.ts ghi */
export function unpackBody(buf: ArrayBuffer): Part[] {
	const d = new DataView(buf), parts: Part[] = []; let o = 4;
	for (let c = d.getUint32(0, true); c > 0; c--) {
		const kind = d.getUint32(o, true) as Kind, n = d.getUint32(o + 4, true), T = d.getUint32(o + 8, true); o += 12;
		const row = (a: Float32Array, w: number, k: number, f: (q: number) => number) => { let q = 0; for (let i = 0; i < n; i++, o += 2) { q = ((q + d.getInt16(o, true) + 32768) & 65535) - 32768; a[i * w + k] = f(q); } };
		const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), nor = new Float32Array(n * 3), aJ = new Float32Array(n * 4), aW = new Float32Array(n * 4), idx = new Uint32Array(T);
		for (let k = 0; k < 3; k++) row(pos, 3, k, (q) => q / 32000 + (k === 1 ? 0.9 : 0)); for (let k = 0; k < 2; k++) row(uv, 2, k, (q) => (q + 32768) / 65535);
		for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) nor[i * 3 + k] = d.getInt8(o++) / 127;
		for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) aJ[i * 4 + k] = d.getUint8(o++); for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) aW[i * 4 + k] = d.getUint8(o++) / 255;
		for (let i = 0, q = 0; i < T; i++, o += 4) idx[i] = q += d.getInt32(o, true);
		const geo = new THREE.BufferGeometry(); for (const [name, a, w] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['aJ', aJ, 4], ['aW', aW, 4]] as const) geo.setAttribute(name, new THREE.BufferAttribute(a, w));
		geo.setIndex(new THREE.BufferAttribute(idx, 1)); parts.push({ kind, geo });
	}
	return parts;
}

/** Thân ngoài: nắn từ dữ liệu CC0 của MakeHuman theo khung của hình, đi theo khớp như cơ và xương */
export class Body {
	readonly group = new THREE.Group();
	private bind: THREE.Matrix4[];
	private real = JOINTS.map(() => new THREE.Vector4());
	private dual = JOINTS.map(() => new THREE.Vector4());
	private relief: THREE.Texture;
	private see = { value: 0.1 };
	private pen = { value: 1 };
	private res = { value: new THREE.Vector2(1, 1) };
	private lining?: THREE.Mesh;
	private hulls: THREE.ShaderMaterial[] = [];
	/** Vùng có người được đánh dấu bằng stencil: khi nhìn thấu, vỏ mực chỉ in ngoài vùng đó nên còn đúng đường bao bóng người.
	 *  Không còn lớp nào bên dưới thì da đục hẳn, có cơ xương thì da và tóc chỉ còn nét viền với lớp phủ 10% */
	set alone(on: boolean) { this.see.value = on ? 0.5 : 0.1; if (this.lining) this.lining.visible = on; for (const m of this.hulls) m.stencilFunc = on ? THREE.AlwaysStencilFunc : THREE.NotEqualStencilFunc; }
	constructor(buf: ArrayBuffer, relief: THREE.Texture, inv: THREE.Matrix4[], sex: Sex) {
		const waist = sex === 'm' ? '1.' : '1.045';
		this.relief = relief;
		const s = buildBones(); applyPose(s, fullPose(BIND)); this.bind = s.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, inv[i]).invert());
		relief.colorSpace = THREE.NoColorSpace; relief.anisotropy = 4;

		for (const { kind, geo } of unpackBody(buf)) {
			if (kind === 4) { geo.dispose(); continue; } // đầu ma-nơ-canh: không mày, không mi
			// Mép áo tính theo tư thế đứng buông tay thì đường may mới thẳng; w = phần thuộc về cánh tay
			const P = geo.attributes.position, J = geo.attributes.aJ, W = geo.attributes.aW, rest = new Float32Array(P.count * 4), v = new THREE.Vector3();
			for (let i = 0; i < P.count; i++) for (let k = 0; k < 4; k++) { const j = J.getComponent(i, k), w = W.getComponent(i, k); if (!w) continue; v.fromBufferAttribute(P, i).applyMatrix4(this.bind[j]); rest[i * 4] += v.x * w; rest[i * 4 + 1] += v.y * w; rest[i * 4 + 2] += v.z * w; rest[i * 4 + 3] += ARM[j] * w; }
			geo.setAttribute('aRest', new THREE.BufferAttribute(rest, 4));
			const make = (o: THREE.ShaderMaterialParameters, order: number, extra: 'BACK' | 'HULL' | '' = '') => {
				const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, defines: { KIND: kind, JOINTS: JOINTS.length, GAIN: '1.1', WAIST: waist, ...(sex === 'f' ? { TOP: 1 } : {}), HEM: '.755', ...(extra ? { [extra]: 1 } : {}) }, side: kind === 3 ? THREE.DoubleSide : THREE.FrontSide, uniforms: { uReal: { value: this.real }, uDual: { value: this.dual }, uNear: { value: extra === 'BACK' ? -0.03 : extra === 'HULL' ? (kind === 1 ? 0 : 0.022) : kind === 3 ? 0.033 : 0.03 }, uRelief: { value: relief }, uSee: this.see, uSun: LOOK.uSun, uShade: LOOK.uShade, uShadeK: LOOK.uShadeK, uRim: LOOK.uRim, uRimK: LOOK.uRimK, uPen: this.pen, uRes: this.res, uInk: { value: ink('#1d2b3a') }, uCloth: { value: ink(TONE[1]) }, uTone: { value: ink(TONE[kind]) } }, ...o });
				const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = order; this.group.add(mesh); if (extra === 'BACK') this.lining = mesh; if (extra === 'HULL') this.hulls.push(m);
				mesh.onBeforeRender = (g) => { g.getDrawingBufferSize(this.res.value); this.pen.value = LOOK.uLine.value * g.getPixelRatio() * Math.min(1, Math.max(0.6, this.res.value.y / g.getPixelRatio() / 700)); };
			};
			// Da và tóc trong mờ: in độ sâu trước, nhờ vậy chỉ thấy mặt da gần nhất chứ không thấy cả mặt sau
			// Lớp lót đục lùi vào 3 cm: khi chỉ bật da, cơ đang làm việc ửng lên giữa lớp lót và da, còn lại không nhìn xuyên ra nền
			if (kind === 0) { make({}, -1, 'BACK'); this.lining!.visible = false; }
			if (kind !== 2) make({ side: THREE.BackSide, stencilWrite: true, stencilRef: 1 }, 6, 'HULL');
			if (kind !== 2) { make({ colorWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp }, 2); make({ transparent: true, depthFunc: THREE.LessEqualDepth, depthWrite: false }, 3); }
			else make({}, 1);
		}
	}
	/** `world`: ma trận đưa điểm ở tư thế đứng nghỉ sang vị trí hiện tại, theo từng khớp */
	pose(world: readonly THREE.Matrix4[]) {
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), t = new THREE.Vector3(), one = new THREE.Vector3();
		world.forEach((w, i) => { m.multiplyMatrices(w, this.bind[i]).decompose(t, q, one); this.real[i].set(q.x, q.y, q.z, q.w); this.dual[i].set((t.x * q.w + t.y * q.z - t.z * q.y) / 2, (-t.x * q.z + t.y * q.w + t.z * q.x) / 2, (t.x * q.y - t.y * q.x + t.z * q.w) / 2, (-t.x * q.x - t.y * q.y - t.z * q.z) / 2); });
	}
	dispose() { this.group.removeFromParent(); for (const o of this.group.children) { const x = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>; x.geometry.dispose(); x.material.dispose(); } this.relief.dispose(); }
}
