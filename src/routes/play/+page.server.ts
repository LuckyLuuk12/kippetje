import { and, eq, isNotNull } from 'drizzle-orm';
import { gameRun, user } from '#lib/server/db/schema.ts';
import { getBestPerDifficulty } from '#lib/server/leaderboard.ts';
import { isDifficulty, isSeed, normalizeSeed } from '#lib/game/rules.ts';
import type { Challenge } from '#lib/types.ts';
import type { PageServerLoad } from './$types';

/** Anyone can play: logged-in players get their scores saved, guests just play. */
export const load: PageServerLoad = async ({ locals, url }) => {
	const challenge = await loadChallenge(locals.db, url.searchParams.get('challenge'));
	const difficulty = url.searchParams.get('difficulty');
	const seed = normalizeSeed(url.searchParams.get('seed') ?? '');
	return {
		guest: !locals.user,
		bests: locals.user ? await getBestPerDifficulty(locals.db, locals.user.id) : {},
		challenge,
		/** Set when following a "play this seed" or challenge link. */
		preset: challenge
			? { seed: challenge.seed, difficulty: challenge.difficulty }
			: { seed: seed || null, difficulty: isDifficulty(difficulty) ? difficulty : null }
	};
};

/** A finished run someone shared: its seed, difficulty and score to beat. */
async function loadChallenge(db: App.Locals['db'], id: string | null): Promise<Challenge | null> {
	if (!id || !/^[\w-]{8,64}$/.test(id)) return null;
	const [row] = await db
		.select({
			username: user.username,
			score: gameRun.score,
			seed: gameRun.seed,
			difficulty: gameRun.difficulty
		})
		.from(gameRun)
		.innerJoin(user, eq(gameRun.userId, user.id))
		.where(and(eq(gameRun.id, id), isNotNull(gameRun.score)));
	if (!row || row.score === null || !isSeed(row.seed) || !isDifficulty(row.difficulty)) return null;
	return { username: row.username, score: row.score, seed: row.seed, difficulty: row.difficulty };
}
