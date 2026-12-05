import { eq } from 'drizzle-orm';
import type { Cookies } from '@sveltejs/kit';
import type { Db } from './db';
import { session, user, type User } from './db/schema';

export const SESSION_COOKIE = 'kip_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_RENEW_MS = 15 * 24 * 60 * 60 * 1000;

// Cloudflare Workers caps PBKDF2 at 100k iterations.
const PBKDF2_ITERATIONS = 100_000;

export const USERNAME_RE = /^[a-zA-Z0-9_-]{3,20}$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

const enc = new TextEncoder();

function toHex(bytes: ArrayBuffer | Uint8Array): string {
	return Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), (b) =>
		b.toString(16).padStart(2, '0')
	).join('');
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
	const out = new Uint8Array(hex.length / 2);
	for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
	return out;
}

function randomHex(bytes: number): string {
	return toHex(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function sha256Hex(input: string): Promise<string> {
	return toHex(await crypto.subtle.digest('SHA-256', enc.encode(input)));
}

async function pbkdf2(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
	const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, [
		'deriveBits'
	]);
	return new Uint8Array(
		await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256)
	);
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
	return diff === 0;
}

/** Format: `pbkdf2$<iterations>$<salt hex>$<hash hex>` */
export async function hashPassword(password: string): Promise<string> {
	const salt = crypto.getRandomValues(new Uint8Array(16));
	const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
	return `pbkdf2$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(hash)}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
	const [scheme, iter, saltHex, hashHex] = stored.split('$');
	if (scheme !== 'pbkdf2' || !iter || !saltHex || !hashHex) return false;
	const hash = await pbkdf2(password, fromHex(saltHex), Number(iter));
	return timingSafeEqual(hash, fromHex(hashHex));
}

export function newId(): string {
	return randomHex(12);
}

export async function createSession(db: Db, userId: string) {
	const token = randomHex(32);
	const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
	await db.insert(session).values({ id: await sha256Hex(token), userId, expiresAt });
	return { token, expiresAt };
}

export type SessionUser = Pick<User, 'id' | 'username'>;

export async function validateSession(
	db: Db,
	token: string
): Promise<{ user: SessionUser; expiresAt: Date } | null> {
	const id = await sha256Hex(token);
	const [row] = await db
		.select({ userId: user.id, username: user.username, expiresAt: session.expiresAt })
		.from(session)
		.innerJoin(user, eq(session.userId, user.id))
		.where(eq(session.id, id));
	if (!row) return null;

	const now = Date.now();
	if (row.expiresAt.getTime() <= now) {
		await db.delete(session).where(eq(session.id, id));
		return null;
	}

	let expiresAt = row.expiresAt;
	if (expiresAt.getTime() - now < SESSION_RENEW_MS) {
		expiresAt = new Date(now + SESSION_TTL_MS);
		await db.update(session).set({ expiresAt }).where(eq(session.id, id));
	}
	return { user: { id: row.userId, username: row.username }, expiresAt };
}

export async function invalidateSession(db: Db, token: string) {
	await db.delete(session).where(eq(session.id, await sha256Hex(token)));
}

export function setSessionCookie(cookies: Cookies, token: string, expiresAt: Date) {
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		expires: expiresAt
	});
}

export function clearSessionCookie(cookies: Cookies) {
	cookies.delete(SESSION_COOKIE, { path: '/' });
}
