import type { Portraits } from './portraits.ts';

let value = $state<Portraits | null>(null);
let loading = false;

/** Rendered chicken portraits, or null until they are ready (or if WebGL is unavailable). */
export const chickenPortraits = {
	get value() {
		return value;
	}
};

/** Start rendering the portraits in the browser; safe to call many times. */
export function loadChickenPortraits() {
	if (value || loading || typeof window === 'undefined') return;
	loading = true;
	import('./portraits.ts')
		.then((m) => m.getChickenPortraits())
		.then((p) => (value = p))
		.catch((e: unknown) => console.warn('Chicken portraits unavailable', e))
		.finally(() => (loading = false));
}
