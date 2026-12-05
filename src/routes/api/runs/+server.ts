import { error, json } from '@sveltejs/kit';
import { newId } from '#lib/server/auth.ts';
import { gameRun } from '#lib/server/db/schema.ts';
import { isDifficulty, isSeed } from '#lib/game/rules.ts';
import type { RequestHandler } from './$types';

/** Start a run: the server remembers when it began (to bound the score) and how it was set up. */
export const POST: RequestHandler = async ({ locals, request }) => {
	if (!locals.user) error(401, 'Log in to play');
	const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
	const seed = body?.seed;
	const difficulty = body?.difficulty;
	if (!isSeed(seed) || !isDifficulty(difficulty)) error(400, 'Invalid seed or difficulty');

	const id = newId();
	await locals.db
		.insert(gameRun)
		.values({ id, userId: locals.user.id, startedAt: new Date(), seed, difficulty });
	return json({ runId: id });
};
