import { error } from '@sveltejs/kit';
import { MUSCLE, MUSCLES } from '#lib/data/muscles.ts';
export const entries = () => MUSCLES.map((m) => ({ id: m.id }));
export function load({ params }: { params: { id: string } }) {
	if (!MUSCLE.has(params.id)) error(404, 'Không có cơ này');
	return { id: params.id };
}
