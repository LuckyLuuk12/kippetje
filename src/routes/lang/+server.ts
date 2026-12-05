import { redirect } from '@sveltejs/kit';
import { LANG_COOKIE, isLang } from '#lib/i18n/index.ts';
import type { RequestHandler } from './$types';

/** Remember an explicit language choice, then go back to where the visitor was. */
export const POST: RequestHandler = async ({ request, cookies }) => {
	const data = await request.formData();
	const lang = data.get('lang');
	const back = data.get('redirectTo');
	if (isLang(lang)) {
		cookies.set(LANG_COOKIE, lang, {
			path: '/',
			httpOnly: false,
			sameSite: 'lax',
			maxAge: 60 * 60 * 24 * 365
		});
	}
	const target =
		typeof back === 'string' && back.startsWith('/') && !back.startsWith('//') ? back : '/';
	redirect(303, target);
};
