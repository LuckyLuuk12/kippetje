import { page } from '$app/state';
import { messages, isLang, type Lang } from './index.ts';

/** Current language, from the root layout data. */
export function lang(): Lang {
	const l: unknown = page.data.lang;
	return isLang(l) ? l : 'en';
}

/** Messages for the current language. Reactive when read inside templates or `$derived`. */
export function t() {
	return messages[lang()];
}
