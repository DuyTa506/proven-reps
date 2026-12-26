import type { FullPose } from '#lib/body/rig.ts';
import type { Anchor } from '#lib/body/motions.ts';
import type { Exercise } from '#lib/data/exercises.ts';
import type { Load } from '#lib/data/muscles.ts';

export type Scene =
	| { kind: 'map'; focus: string | null }
	/** `rest`: đang tô mức mệt còn lại chứ không phải cơ của một bài */
	| { kind: 'groups'; loads: Load[]; rest?: boolean }
	| { kind: 'motion'; exercise: Exercise; loads: Load[]; stretch: boolean }
	| { kind: 'pose'; pose: FullPose; anchor: Anchor; y: number; cam: number; key: string; loads: Load[]; effort: number };

/** Hình 3D nằm ở layout và sống suốt phiên; mỗi trang chỉ đổi cảnh. */
export const stage = $state({
	scene: { kind: 'map', focus: null } as Scene,
	picked: -1,
	layers: { outer: true, deep: true, bone: true },
	playing: true,
	speed: 1,
	effort: 0,
	progress: 0,
	/** Trên điện thoại, ẩn hình khi trang không cần tới nó */
	quiet: false
});
export function show(scene: Scene) {
	stage.scene = scene;
	stage.picked = -1;
}
