import * as THREE from 'three';
import { applyPose, BIND, buildBones, fullPose, JOINTS } from './rig.ts';

export type Sex = 'm' | 'f';
/** 0 da, 1 đồ tập, 2 mắt, 3 tóc, 4 mày và mi */
type Kind = 0 | 1 | 2 | 3 | 4;

const vert = /* glsl */ `
attribute vec4 aJ; attribute vec4 aW; uniform vec4 uReal[JOINTS]; uniform vec4 uDual[JOINTS]; uniform float uNear;
varying vec4 vQ; varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv;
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
  vN = normalize(normalMatrix * turn(qr, normal)); vV = -mv.xyz; vP = position; vUv = uv;
  gl_Position = projectionMatrix * mv;
  // Cơ phồng lên có thể nhô qua da vài milimét: tính độ sâu của da gần máy quay hơn một chút
  vec4 q = projectionMatrix * vec4(mv.xy, mv.z + uNear, 1.); gl_Position.z = q.z / q.w * gl_Position.w;
}`;
const frag = /* glsl */ `
uniform sampler2D uMap; uniform sampler2D uRelief; uniform vec3 uCloth; uniform float uSee; uniform mat3 normalMatrix;
varying vec4 vQ;
vec3 turn(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
varying vec3 vN; varying vec3 vV; varying vec3 vP; varying vec2 vUv;
void main(){
  vec3 n = normalize(vN), v = normalize(vV); if (!gl_FrontFacing) n = -n;
#if KIND == 0
  // Múi và rãnh cơ in sẵn, xoay theo khớp như pháp tuyến
  vec4 g = texture2D(uRelief, vUv); float lone = smoothstep(SEE, LONE, uSee), cut = (1. - g.a) * mix(.35, 1., lone);
  n = normalize(n + normalMatrix * turn(normalize(vQ), (g.rgb * 255. - 128.) / 127.) * mix(.5, GAIN, lone));
#endif
  float rim = 1. - max(dot(n, v), 0.), key = dot(n, normalize(vec3(-.5, .65, .7))), fill = dot(n, normalize(vec3(.7, .1, .35))) * .5 + .5, a = 1.;
#if KIND == 1
  // Áo ba lỗ: cổ khoét tròn, hai dây vai
  float ax = abs(vP.x), neck = 1.352 + 1.6 * ax * ax * step(0., vP.z) + .03 * step(vP.z, 0.);
  if (vP.y > 1.1 ? vP.y < 1.165 || (vP.y > neck && (ax < .078 || ax > .122)) || (vP.y > 1.36 && ax > .122) || ax > .15 - .3 * max(0., vP.y - 1.27) : vP.y < HEM || vP.y > WAIST) discard;
  a = max(mix(vP.y > 1.1 ? .74 : .62, .97, pow(rim, 1.3)), smoothstep(SEE, LONE, uSee));
  float lit = .72 + .34 * max(key, 0.) + .12 * fill;
  vec3 c = uCloth * mix(1., lit, smoothstep(SEE, LONE, uSee)) * (abs(vP.y - WAIST + .012) < .0125 ? .7 : 1.);
#else
#if KIND == 0
  // Đang nhìn thấu thì bỏ da dưới quần, khỏi chồng hai lớp màu
  if (uSee < .4 && abs(vP.x) < .3 && ((vP.y > HEM + .012 && vP.y < WAIST - .012))) discard;
#endif
  vec4 t = texture2D(uMap, vUv); vec3 c = t.rgb;
#endif
#if KIND == 3 || KIND == 4
  a = t.a; if (a < .06) discard;
#endif
#if KIND == 0
  // Ánh sáng ngấm qua da: vùng chuyển sáng tối ngả đỏ
  float d = smoothstep(-.35, 1., key); vec3 light = mix(vec3(.62, .46, .41), vec3(1.07, 1.03, .98), d) + fill * vec3(.1, .1, .12);
  light = mix(light, mix(vec3(.38, .25, .22), vec3(1.1, 1.03, .97), smoothstep(-.3, .95, key)) + fill * vec3(.07, .07, .09), lone);
  c *= light * mix(vec3(1.), vec3(.6, .44, .4), cut); c += pow(max(dot(n, normalize(v + normalize(vec3(-.5, .65, .7)))), 0.), 20.) * mix(.1, .05, lone); c = mix(c, vec3(1., .86, .78), pow(rim, 3.5) * .35);
  // Trong nhất ở thân, tay, chân nhìn thẳng mặt; mặt, bàn tay, bàn chân gần như đục
  float solid = max(smoothstep(1.47, 1.54, vP.y), smoothstep(.12, .07, vP.y)); solid = max(solid, smoothstep(.44, .5, abs(vP.x)));
  a = mix(uSee, .995, max(solid, pow(rim, 1.6)));
#else
  c *= .55 + .5 * max(key, 0.) + .2 * fill;
#endif
#if KIND == 2
  if (t.a < .5) discard; c = t.rgb * .95 + pow(max(dot(n, normalize(v + normalize(vec3(-.5, .65, .7)))), 0.), 60.) * .6;
#endif
#ifdef BACK
  a = 1.;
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
	private tex: THREE.Texture[];
	private see = { value: 0.36 };
	private lining?: THREE.Mesh;
	/** Không còn lớp nào bên dưới thì da đục hẳn, có cơ xương thì da trong mờ để nhìn thấu */
	set alone(on: boolean) { this.see.value = on ? 0.5 : 0.36; if (this.lining) this.lining.visible = on; }
	constructor(buf: ArrayBuffer, tex: [skin: THREE.Texture, hair: THREE.Texture, face: THREE.Texture, relief: THREE.Texture], inv: THREE.Matrix4[], sex: Sex) {
		const waist = sex === 'm' ? '1.' : '1.045';
		this.tex = tex;
		const s = buildBones(); applyPose(s, fullPose(BIND)); this.bind = s.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, inv[i]).invert());
		for (const t of tex) { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; }
		for (const { kind, geo } of unpackBody(buf)) {
			const make = (o: THREE.ShaderMaterialParameters, order: number, back = false) => {
				const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, defines: { KIND: kind, JOINTS: JOINTS.length, SEE: '.36', GAIN: '1.5', LONE: '.5', WAIST: waist, HEM: '.755', ...(back ? { BACK: 1 } : {}) }, side: kind === 3 || kind === 4 ? THREE.DoubleSide : THREE.FrontSide, uniforms: { uReal: { value: this.real }, uDual: { value: this.dual }, uNear: { value: back ? -0.03 : kind === 4 ? 0.034 : kind === 3 ? 0.033 : 0.03 }, uMap: { value: kind === 0 ? tex[0] : kind === 3 ? tex[1] : tex[2] }, uRelief: { value: tex[3] }, uSee: this.see, uCloth: { value: new THREE.Color().setStyle('#2f3f4f', THREE.LinearSRGBColorSpace) } }, ...o });
				const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = order; this.group.add(mesh); if (back) this.lining = mesh;
			};
			// Da trong mờ: in độ sâu trước, nhờ vậy chỉ thấy mặt da gần nhất chứ không thấy cả mặt sau
			// Lớp lót đục lùi vào 3 cm: khi chỉ bật da, cơ đang làm việc ửng lên giữa lớp lót và da, còn lại không nhìn xuyên ra nền
			if (kind === 0) { make({}, -1, true); this.lining!.visible = false; }
			if (kind < 2) { make({ colorWrite: false }, 2); make({ transparent: true, depthFunc: THREE.LessEqualDepth, depthWrite: false }, 3); }
			else if (kind === 3) { make({ transparent: true }, 5); }
			else if (kind === 4) make({ transparent: true, depthWrite: false }, 4);
			else make({}, 1);
		}
	}
	/** `world`: ma trận đưa điểm ở tư thế đứng nghỉ sang vị trí hiện tại, theo từng khớp */
	pose(world: readonly THREE.Matrix4[]) {
		const m = new THREE.Matrix4(), q = new THREE.Quaternion(), t = new THREE.Vector3(), one = new THREE.Vector3();
		world.forEach((w, i) => { m.multiplyMatrices(w, this.bind[i]).decompose(t, q, one); this.real[i].set(q.x, q.y, q.z, q.w); this.dual[i].set((t.x * q.w + t.y * q.z - t.z * q.y) / 2, (-t.x * q.z + t.y * q.w + t.z * q.x) / 2, (t.x * q.y - t.y * q.x + t.z * q.w) / 2, (-t.x * q.x - t.y * q.y - t.z * q.z) / 2); });
	}
	dispose() { this.group.removeFromParent(); for (const o of this.group.children) { const x = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>; x.geometry.dispose(); x.material.dispose(); } for (const t of this.tex) t.dispose(); }
}
