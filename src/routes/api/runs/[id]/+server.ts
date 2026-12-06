import { error, json } from '@sveltejs/kit';
import { and, eq, isNull } from 'drizzle-orm';
import { gameRun } from '#lib/server/db/schema.ts';
import { getPersonalBest } from '#lib/server/leaderboard.ts';
import {
	DIFFICULTIES,
	GOLDEN_GAP,
	GOLDEN_POINTS,
	MIN_SPAWN_INTERVAL,
	isDifficulty,
	maxPlausibleScore,
	pointsFor
} from '#lib/game/rules.ts';
import { isHardFlag, parseFlags } from '#lib/game/integrity.ts';
import type { RequestHandler } from './$types';

const MAX_RUN_AGE_MS = 3 * 60 * 60 * 1000;
const CLOCK_SLACK_MS = 3000;

function int(v: unknown, max: number): number | null {
	return typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : null;
}

/** Finish a run and record its score. Each run can be finished once. */
export const POST: RequestHandler = async ({ locals, params, request }) => {
	if (!locals.user) error(401, 'Log in to play');

	const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
	const score = int(body?.score, 10_000_000);
	const durationMs = int(body?.durationMs, MAX_RUN_AGE_MS);
	const dodged = int(body?.dodged, 1_000_000);
	const golden = int(body?.golden, 100_000);
	const flags = parseFlags(body?.flags);
	if (score === null || durationMs === null || dodged === null || golden === null) {
		error(400, 'Invalid run data');
	}

	const [run] = await locals.db
		.select()
		.from(gameRun)
		.where(
			and(eq(gameRun.id, params.id), eq(gameRun.userId, locals.user.id), isNull(gameRun.endedAt))
		);
	if (!run) error(404, 'Run not found or already finished');

	const difficulty = isDifficulty(run.difficulty) ? run.difficulty : 'normal';
	const now = Date.now();
	const serverElapsed = now - run.startedAt.getTime();
	if (serverElapsed > MAX_RUN_AGE_MS) error(400, 'Run expired');
	// The client saw impossible game state: close the run without a score.
	if (flags.some(isHardFlag)) {
		await locals.db
			.update(gameRun)
			.set({ endedAt: new Date(now), durationMs, flags: flags.join(',') })
			.where(eq(gameRun.id, run.id));
		error(400, 'Score rejected');
	}
	// At most one chicken per spawn can be scored, and golden chickens are kept apart.
	const seconds = durationMs / 1000;
	const maxChickens =
		Math.ceil(seconds / (MIN_SPAWN_INTERVAL * DIFFICULTIES[difficulty].interval)) + 2;
	if (
		dodged + golden > maxChickens ||
		golden > Math.ceil(seconds / GOLDEN_GAP) + 1 ||
		durationMs > serverElapsed + CLOCK_SLACK_MS ||
		score > maxPlausibleScore(durationMs, difficulty) ||
		golden * pointsFor(GOLDEN_POINTS, difficulty) > score
	) {
		error(400, 'Score rejected');
	}

	const previous = await getPersonalBest(locals.db, locals.user.id, difficulty);
	await locals.db
		.update(gameRun)
		.set({
			endedAt: new Date(now),
			score,
			durationMs,
			dodged,
			golden,
			flags: flags.length ? flags.join(',') : null
		})
		.where(eq(gameRun.id, run.id));
	const current = await getPersonalBest(locals.db, locals.user.id, difficulty);

	return json({
		score,
		best: current?.best ?? score,
		rank: current?.rank ?? null,
		newBest: !previous || score > previous.best,
		difficulty
	});
};
