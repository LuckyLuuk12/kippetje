import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { getDb } from '#lib/server/db/index.ts';
import {
	SESSION_COOKIE,
	clearSessionCookie,
	setSessionCookie,
	validateSession
} from '#lib/server/auth.ts';
import { LANG_COOKIE, detectLang } from '#lib/i18n/index.ts';

export const handle: Handle = async ({ event, resolve }) => {
	if (!env.DB) error(500, 'D1 binding "DB" is not available');

	const db = getDb(env.DB);
	event.locals.db = db;
	event.locals.user = null;
	event.locals.lang = detectLang({
		cookie: event.cookies.get(LANG_COOKIE),
		acceptLanguage: event.request.headers.get('accept-language'),
		// Cloudflare adds the visitor's country to every request.
		country: (event.request as Request & { cf?: { country?: string } }).cf?.country
	});

	const token = event.cookies.get(SESSION_COOKIE);
	if (token) {
		const result = await validateSession(db, token);
		if (result) {
			event.locals.user = result.user;
			setSessionCookie(event.cookies, token, result.expiresAt);
		} else {
			clearSessionCookie(event.cookies);
		}
	}

	const lang = event.locals.lang;
	return resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%lang%', lang)
	});
};

export const handleError: HandleServerError = ({ error, event }) => {
	console.error(`Error handling ${event.request.method} ${event.url.pathname}:`, error);
	return { message: 'Internal Error' };
};
