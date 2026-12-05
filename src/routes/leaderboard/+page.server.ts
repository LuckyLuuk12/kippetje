import { getLeaderboard, getPersonalBest } from '#lib/server/leaderboard.ts';
import { DEFAULT_DIFFICULTY, isDifficulty } from '#lib/game/rules.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const param = url.searchParams.get('difficulty');
	const difficulty = isDifficulty(param) ? param : DEFAULT_DIFFICULTY;
	const [entries, me] = await Promise.all([
		getLeaderboard(locals.db, difficulty, 100),
		locals.user ? getPersonalBest(locals.db, locals.user.id, difficulty) : null
	]);
	return { entries, me, difficulty };
};
