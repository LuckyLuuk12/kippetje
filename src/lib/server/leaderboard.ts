import { sql } from 'drizzle-orm';
import type { Db } from './db';
import { isDifficulty, type Difficulty } from '#lib/game/rules.ts';
import type { LeaderboardEntry, PersonalBest } from '#lib/types.ts';

type Row = { username: string; best: number; games: number; seed: string | null };

/** Best score per player on one difficulty, highest first, with the seed of that run. */
export async function getLeaderboard(
	db: Db,
	difficulty: Difficulty,
	limit = 50
): Promise<LeaderboardEntry[]> {
	const rows = await db.all<Row>(sql`
		SELECT u.username AS username, r.score AS best, r.games AS games, r.seed AS seed
		FROM (
			SELECT user_id, score, seed,
				ROW_NUMBER() OVER (PARTITION BY user_id ORDER BY score DESC, ended_at ASC) AS rn,
				COUNT(*) OVER (PARTITION BY user_id) AS games
			FROM game_run
			WHERE score IS NOT NULL AND difficulty = ${difficulty}
		) r
		JOIN user u ON u.id = r.user_id
		WHERE r.rn = 1
		ORDER BY r.score DESC, u.username_key
		LIMIT ${limit}
	`);

	// Players with an equal score share a rank.
	let rank = 0;
	let prev: number | null = null;
	return rows.map((r, i) => {
		const best = Number(r.best);
		if (best !== prev) rank = i + 1;
		prev = best;
		return { rank, username: r.username, best, games: Number(r.games), seed: r.seed };
	});
}

export async function getPersonalBest(
	db: Db,
	userId: string,
	difficulty: Difficulty
): Promise<PersonalBest | null> {
	const [row] = await db.all<{ best: number | null; games: number }>(sql`
		SELECT MAX(score) AS best, COUNT(*) AS games FROM game_run
		WHERE user_id = ${userId} AND difficulty = ${difficulty} AND score IS NOT NULL
	`);
	if (!row || !row.games || row.best === null) return null;

	const [above] = await db.all<{ n: number }>(sql`
		SELECT COUNT(*) AS n FROM (
			SELECT MAX(score) AS best FROM game_run
			WHERE score IS NOT NULL AND difficulty = ${difficulty} GROUP BY user_id
		) WHERE best > ${row.best}
	`);
	return { best: Number(row.best), games: Number(row.games), rank: Number(above?.n ?? 0) + 1 };
}

/** The player's best score on every difficulty, for the difficulty picker. */
export async function getBestPerDifficulty(
	db: Db,
	userId: string
): Promise<Partial<Record<Difficulty, number>>> {
	const rows = await db.all<{ difficulty: string; best: number }>(sql`
		SELECT difficulty, MAX(score) AS best FROM game_run
		WHERE user_id = ${userId} AND score IS NOT NULL
		GROUP BY difficulty
	`);
	const out: Partial<Record<Difficulty, number>> = {};
	for (const r of rows) if (isDifficulty(r.difficulty)) out[r.difficulty] = Number(r.best);
	return out;
}
