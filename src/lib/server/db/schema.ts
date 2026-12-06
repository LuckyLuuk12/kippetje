import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const user = sqliteTable('user', {
	id: text('id').primaryKey(),
	/** Display name as typed at registration. */
	username: text('username').notNull(),
	/** Lower-cased username, used for uniqueness and login lookups. */
	usernameKey: text('username_key').notNull().unique(),
	passwordHash: text('password_hash').notNull(),
	createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
});

export const session = sqliteTable(
	'session',
	{
		/** SHA-256 of the session token; the raw token only lives in the cookie. */
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [index('session_user_idx').on(t.userId)]
);

/** One row per game played. `score` stays null until the run is finished. */
export const gameRun = sqliteTable(
	'game_run',
	{
		id: text('id').primaryKey(),
		userId: text('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade' }),
		startedAt: integer('started_at', { mode: 'timestamp_ms' }).notNull(),
		endedAt: integer('ended_at', { mode: 'timestamp_ms' }),
		score: integer('score'),
		durationMs: integer('duration_ms'),
		dodged: integer('dodged'),
		golden: integer('golden'),
		/** easy | normal | hard | insane: each has its own leaderboard. */
		difficulty: text('difficulty').notNull().default('normal'),
		/** Seed code the chickens were generated from; replaying it gives the same rain. */
		seed: text('seed'),
		/** Comma-separated cheat-detection flags reported by the client (see game/integrity.ts). */
		flags: text('flags')
	},
	(t) => [
		index('game_run_score_idx').on(t.difficulty, t.score),
		index('game_run_user_idx').on(t.userId, t.difficulty, t.score)
	]
);

export type User = typeof user.$inferSelect;
export type Session = typeof session.$inferSelect;
