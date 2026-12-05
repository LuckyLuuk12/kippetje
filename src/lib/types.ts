import type { Difficulty } from '#lib/game/rules.ts';

export type LeaderboardEntry = {
	rank: number;
	username: string;
	best: number;
	games: number;
	/** Seed of the run that set this best, so others can replay it. */
	seed: string | null;
};

export type PersonalBest = { best: number; games: number; rank: number };

export type RunResult = {
	score: number;
	best: number;
	rank: number | null;
	newBest: boolean;
	difficulty: Difficulty;
};

/** A shared run to beat: same seed and difficulty, higher score. */
export type Challenge = {
	username: string;
	score: number;
	seed: string;
	difficulty: Difficulty;
};
