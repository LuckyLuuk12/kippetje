import { en, type Messages } from './en.ts';
import { nl } from './nl.ts';

export type Lang = 'nl' | 'en';
export type { Messages };

export const LANG_COOKIE = 'lang';
export const messages: Record<Lang, Messages> = { nl, en };

export function isLang(v: unknown): v is Lang {
	return v === 'nl' || v === 'en';
}

/** Countries where Dutch is an official language. */
const DUTCH_COUNTRIES = new Set(['NL', 'BE', 'SR', 'AW', 'CW', 'SX', 'BQ']);

/**
 * Dutch is the default for Dutch-speaking visitors: an explicit choice (cookie) wins,
 * then the browser's preferred languages, then the visitor's country. Everyone else
 * gets English.
 */
export function detectLang(opts: {
	cookie?: string;
	acceptLanguage?: string | null;
	country?: string | null;
}): Lang {
	if (isLang(opts.cookie)) return opts.cookie;

	const preferred = (opts.acceptLanguage ?? '')
		.split(',')
		.map((part) => {
			const [tag, ...params] = part.trim().toLowerCase().split(';');
			const q = params.find((p) => p.trim().startsWith('q='));
			return { tag, q: q ? Number(q.trim().slice(2)) || 0 : 1 };
		})
		.filter((p) => p.tag && p.q > 0)
		.sort((a, b) => b.q - a.q);
	if (preferred[0]?.tag.startsWith('nl')) return 'nl';

	if (opts.country && DUTCH_COUNTRIES.has(opts.country.toUpperCase())) return 'nl';
	return 'en';
}
