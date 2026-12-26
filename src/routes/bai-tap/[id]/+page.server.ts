import { error } from '@sveltejs/kit';
import details from '#lib/server/details.json';
import { BY_ID, EXERCISES } from '#lib/data/exercises.ts';
type Detail = { steps: string[] | null; en: string[]; images: string[]; emphasis?: string; like?: string; open?: { src: string; what: string; by: string; license: string; page: string } };
export const entries = () => EXERCISES.map((e) => ({ id: e.id }));
export function load({ params }: { params: { id: string } }) {
	const d = (details as Record<string, Detail>)[params.id];
	if (!d || !BY_ID.has(params.id)) error(404, 'Không có bài tập này');
	return { id: params.id, ...d };
}
