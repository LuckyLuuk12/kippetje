import { getLeaderboard, getPersonalBest } from '#lib/server/leaderboard.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const [top, me] = await Promise.all([
		getLeaderboard(locals.db, 'normal', 5),
		locals.user ? getPersonalBest(locals.db, locals.user.id, 'normal') : null
	]);
	return { top, me };
};
