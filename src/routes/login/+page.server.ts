import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { user } from '#lib/server/db/schema.ts';
import {
	PASSWORD_MAX,
	PASSWORD_MIN,
	USERNAME_RE,
	createSession,
	hashPassword,
	newId,
	setSessionCookie,
	verifyPassword
} from '#lib/server/auth.ts';
import type { Actions, PageServerLoad } from './$types';

/** Only allow same-site relative redirects. */
function safeRedirect(target: string | null): string {
	return target && target.startsWith('/') && !target.startsWith('//') ? target : '/play';
}

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.user) redirect(303, safeRedirect(url.searchParams.get('redirectTo')));
};

function field(data: FormData, name: string): string {
	const v = data.get(name);
	return typeof v === 'string' ? v : '';
}

function readForm(data: FormData) {
	return {
		username: field(data, 'username').trim(),
		password: field(data, 'password')
	};
}

export const actions: Actions = {
	login: async ({ request, locals, cookies, url }) => {
		const { username, password } = readForm(await request.formData());
		if (!username || !password) {
			return fail(400, { mode: 'login' as const, username, error: 'missing' as const });
		}

		const [found] = await locals.db
			.select()
			.from(user)
			.where(eq(user.usernameKey, username.toLowerCase()));
		// Hash anyway when the user does not exist, so timing does not reveal valid names.
		const ok = found
			? await verifyPassword(password, found.passwordHash)
			: (await hashPassword(password), false);
		if (!found || !ok) {
			return fail(400, {
				mode: 'login' as const,
				username,
				error: 'invalid' as const
			});
		}

		const { token, expiresAt } = await createSession(locals.db, found.id);
		setSessionCookie(cookies, token, expiresAt);
		redirect(303, safeRedirect(url.searchParams.get('redirectTo')));
	},

	register: async ({ request, locals, cookies, url }) => {
		const { username, password } = readForm(await request.formData());
		if (!USERNAME_RE.test(username)) {
			return fail(400, {
				mode: 'register' as const,
				username,
				error: 'badUsername' as const
			});
		}
		if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
			return fail(400, {
				mode: 'register' as const,
				username,
				error: 'badPassword' as const
			});
		}

		const usernameKey = username.toLowerCase();
		const [taken] = await locals.db
			.select({ id: user.id })
			.from(user)
			.where(eq(user.usernameKey, usernameKey));
		if (taken) {
			return fail(400, { mode: 'register' as const, username, error: 'taken' as const });
		}

		const id = newId();
		try {
			await locals.db.insert(user).values({
				id,
				username,
				usernameKey,
				passwordHash: await hashPassword(password),
				createdAt: new Date()
			});
		} catch {
			// Unique constraint race with a simultaneous registration.
			return fail(400, { mode: 'register' as const, username, error: 'taken' as const });
		}

		const { token, expiresAt } = await createSession(locals.db, id);
		setSessionCookie(cookies, token, expiresAt);
		redirect(303, safeRedirect(url.searchParams.get('redirectTo')));
	}
};
