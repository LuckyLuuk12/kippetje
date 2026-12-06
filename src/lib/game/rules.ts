/**
 * Rules shared by the game client and the server: scoring, difficulties and seeds.
 * The server cannot replay a run, so it only rejects scores that are impossible
 * for the reported (and server-measured) duration.
 */
export const POINTS_PER_SECOND = 10;
export const GOLDEN_POINTS = 100;
/** Golden chickens spawn at least this many seconds apart. */
export const GOLDEN_GAP = 6;
/** Highest points a single dodged chicken can give. */
export const MAX_DODGE_POINTS = 35;
/** Width of the walkable field in world units; the same on every screen, so runs are comparable. */
export const FIELD_WIDTH = 34;
/**
 * Spawn timing was tuned on a 24-unit field. A wider field spawns proportionally more often,
 * so there are as many chickens per metre as before.
 */
export const SPAWN_SCALE = 24 / FIELD_WIDTH;
/** Fastest possible spawn interval in seconds, on normal difficulty. */
export const MIN_SPAWN_INTERVAL = 0.22 * SPAWN_SCALE;

export const DIFFICULTY_IDS = ['easy', 'normal', 'hard', 'insane'] as const;
export type Difficulty = (typeof DIFFICULTY_IDS)[number];
export const DEFAULT_DIFFICULTY: Difficulty = 'normal';

export type DifficultySettings = {
	/** Multiplies the time between spawns (higher is calmer). */
	interval: number;
	/** Multiplies how fast chickens fall and run. */
	speed: number;
	/** Multiplies how quickly the game ramps up over time. */
	ramp: number;
	lives: number;
	/** Multiplies every point earned, so harder runs score more. */
	scoreMul: number;
};

export const DIFFICULTIES: Record<Difficulty, DifficultySettings> = {
	easy: { interval: 1.35, speed: 0.8, ramp: 0.7, lives: 5, scoreMul: 0.75 },
	normal: { interval: 1, speed: 1, ramp: 1, lives: 3, scoreMul: 1 },
	hard: { interval: 0.8, speed: 1.2, ramp: 1.25, lives: 3, scoreMul: 1.25 },
	insane: { interval: 0.6, speed: 1.45, ramp: 1.5, lives: 1, scoreMul: 1.6 }
};

export function isDifficulty(v: unknown): v is Difficulty {
	return typeof v === 'string' && (DIFFICULTY_IDS as readonly string[]).includes(v);
}

/** Points as awarded on a difficulty: harder runs multiply every point. */
export function pointsFor(base: number, difficulty: Difficulty): number {
	return Math.round(base * DIFFICULTIES[difficulty].scoreMul);
}

export function maxPlausibleScore(durationMs: number, difficulty: Difficulty = 'normal'): number {
	const d = DIFFICULTIES[difficulty];
	const s = durationMs / 1000;
	const dodgeRate = (1 / (MIN_SPAWN_INTERVAL * d.interval)) * MAX_DODGE_POINTS;
	return Math.ceil((s * (POINTS_PER_SECOND + dodgeRate) + GOLDEN_POINTS * 5 + 100) * d.scoreMul);
}

/* ---------- Seeds ---------- */

/** Crockford-style alphabet: no I, L, O or U, so codes are easy to read aloud and type. */
const SEED_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const SEED_LENGTH = 6;
export const SEED_MAX_LENGTH = 16;

/** Upper-cases a typed seed and drops anything that is not a letter or digit. */
export function normalizeSeed(input: string): string {
	return input
		.toUpperCase()
		.replace(/[^0-9A-Z]/g, '')
		.slice(0, SEED_MAX_LENGTH);
}

export function isSeed(v: unknown): v is string {
	return typeof v === 'string' && v.length > 0 && v === normalizeSeed(v);
}

export function randomSeed(): string {
	const bytes = new Uint8Array(SEED_LENGTH);
	crypto.getRandomValues(bytes);
	let out = '';
	for (const b of bytes) out += SEED_ALPHABET[b % SEED_ALPHABET.length];
	return out;
}

/** cyrb53-style string hash, reduced to 32 bits for mulberry32. */
export function hashSeed(seed: string): number {
	let h1 = 0xdeadbeef;
	let h2 = 0x41c6ce57;
	for (let i = 0; i < seed.length; i++) {
		const ch = seed.charCodeAt(i);
		h1 = Math.imul(h1 ^ ch, 2654435761);
		h2 = Math.imul(h2 ^ ch, 1597334677);
	}
	h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
	h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
	return (h1 ^ h2) >>> 0;
}

/** Small, fast deterministic PRNG returning floats in [0, 1). */
export function mulberry32(a: number): () => number {
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function seededRandom(seed: string): () => number {
	return mulberry32(hashSeed(seed));
}
