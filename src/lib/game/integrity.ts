/**
 * Light-weight cheat detection. Everything here runs in the player's browser, so a determined
 * cheater can get around it; it is meant to stop casual tampering (console edits, debugger
 * pokes, speed hacks) without costing frame time. The server does its own checks too.
 *
 * - Hard flags mean the game state itself is impossible: the server refuses the score.
 * - Soft flags only describe the environment (dev tools open, an injected script, patched
 *   browser functions). They are stored with the run for review but never block it, because
 *   extensions and ordinary developers trigger them too.
 */
export const HARD_FLAGS = ['bounds', 'state', 'clock'] as const;
export const SOFT_FLAGS = ['devtools', 'script', 'natives'] as const;
export type IntegrityFlag = (typeof HARD_FLAGS)[number] | (typeof SOFT_FLAGS)[number];

const ALL_FLAGS: readonly string[] = [...HARD_FLAGS, ...SOFT_FLAGS];

export function isHardFlag(flag: IntegrityFlag): boolean {
	return (HARD_FLAGS as readonly string[]).includes(flag);
}

/** Keeps only known flag names from untrusted input (used by the server). */
export function parseFlags(v: unknown): IntegrityFlag[] {
	if (!Array.isArray(v)) return [];
	return [...new Set(v.filter((f): f is IntegrityFlag => ALL_FLAGS.includes(f as string)))];
}

function isNative(fn: unknown): boolean {
	try {
		return (
			typeof fn === 'function' &&
			/\{\s*\[native code\]\s*\}/.test(Function.prototype.toString.call(fn))
		);
	} catch {
		return false;
	}
}

export class IntegrityWatch {
	private flags = new Set<IntegrityFlag>();
	private observer: MutationObserver | null = null;

	/** Starts watching a new run. */
	begin() {
		this.flags.clear();
		this.checkNatives();
		this.checkDevtools();
		this.watchScripts();
	}

	end() {
		this.observer?.disconnect();
		this.observer = null;
	}

	flag(flag: IntegrityFlag) {
		this.flags.add(flag);
	}

	get list(): IntegrityFlag[] {
		return [...this.flags];
	}

	/**
	 * Docked dev tools take a large slice of the window. Only a rough hint (browser zoom
	 * and side panels can look the same), which is why it is a soft flag.
	 */
	checkDevtools() {
		const w = window.outerWidth - window.innerWidth;
		const h = window.outerHeight - window.innerHeight;
		if (window.outerWidth > 0 && (w > 240 || h > 320)) this.flag('devtools');
	}

	/** Time and frame functions the game relies on should be the browser's own. */
	private checkNatives() {
		// Only inspected (toString), never called, so losing `this` does not matter here.
		/* eslint-disable @typescript-eslint/unbound-method */
		const fns = [
			window.requestAnimationFrame,
			performance.now,
			Date.now,
			Function.prototype.toString
		];
		/* eslint-enable @typescript-eslint/unbound-method */
		if (!fns.every(isNative)) this.flag('natives');
	}

	/**
	 * Watches for <script> tags added while playing. Only direct children of the document,
	 * head and body are observed, so the game's own DOM updates cost nothing.
	 */
	private watchScripts() {
		this.observer?.disconnect();
		this.observer = new MutationObserver((records) => {
			for (const r of records) {
				for (const n of r.addedNodes) if (n.nodeName === 'SCRIPT') this.flag('script');
			}
		});
		for (const el of [document.documentElement, document.head, document.body]) {
			if (el) this.observer.observe(el, { childList: true });
		}
	}
}
