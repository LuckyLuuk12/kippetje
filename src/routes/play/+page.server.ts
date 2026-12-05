import { redirect } from '@sveltejs/kit';
import { getBestPerDifficulty } from '#lib/server/leaderboard.ts';
import { isDifficulty, normalizeSeed } from '#lib/game/rules.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) {
		redirect(303, `/login?redirectTo=${encodeURIComponent(url.pathname + url.search)}`);
	}
	const difficulty = url.searchParams.get('difficulty');
	const seed = normalizeSeed(url.searchParams.get('seed') ?? '');
	return {
		bests: await getBestPerDifficulty(locals.db, locals.user.id),
		/** Set when following a "play this seed" link. */
		preset: { seed: seed || null, difficulty: isDifficulty(difficulty) ? difficulty : null }
	};
};
