<script lang="ts">
	import { onMount } from 'svelte';
	import ChickenGuide from './ChickenGuide.svelte';
	import HowToPlay from './HowToPlay.svelte';
	import RunSetup from './RunSetup.svelte';
	import type { ChickenGame, GameState, GameStats, Popup, RunOptions } from '#lib/game/engine.ts';
	import {
		DEFAULT_DIFFICULTY,
		DIFFICULTIES,
		isDifficulty,
		normalizeSeed,
		randomSeed,
		type Difficulty
	} from '#lib/game/rules.ts';
	import type { GameAudio } from '#lib/game/audio.ts';
	import type { Challenge, RunResult } from '#lib/types.ts';
	import { t } from '#lib/i18n/t.svelte.ts';

	let {
		bests = {},
		guest = false,
		challenge = null,
		preset = { seed: null, difficulty: null }
	}: {
		/** The player's best score per difficulty. */
		bests?: Partial<Record<Difficulty, number>>;
		/** Guests play without saving runs; their best is kept on this device only. */
		guest?: boolean;
		/** A shared run to beat. */
		challenge?: Challenge | null;
		/** Seed and difficulty from a "play this seed" link. */
		preset?: { seed: string | null; difficulty: Difficulty | null };
	} = $props();
	const m = $derived(t());

	const DIFFICULTY_KEY = 'kippetje:difficulty';
	const GUEST_BEST_KEY = 'kippetje:guest-best';
	// Props only seed the initial choice; the pickers own the value afterwards.
	// svelte-ignore state_referenced_locally
	let difficulty = $state<Difficulty>(preset.difficulty ?? DEFAULT_DIFFICULTY);
	// svelte-ignore state_referenced_locally
	let seedInput = $state(preset.seed ?? '');
	let run = $state<RunOptions | null>(null);
	let copied = $state(false);
	let shared = $state(false);
	/** Id of the last run the server saved, for challenge links. */
	let savedRunId = $state<string | null>(null);
	let guestNewBest = $state(false);

	type SaveError = 'offline' | 'rejected' | 'saveFailed';

	let canvas: HTMLCanvasElement;
	let game: ChickenGame | null = null;
	/** The music speeds up over this long, then keeps that tempo. */
	const MUSIC_RAMP_MS = 150_000;
	let audio: GameAudio | null = null;
	let loading = $state(true);
	let loadError = $state(false);
	let phase = $state<'ready' | GameState>('ready');
	let stats = $state<GameStats>({ score: 0, timeMs: 0, lives: 3, dodged: 0, golden: 0 });
	let popups = $state<Popup[]>([]);
	let result = $state<RunResult | null>(null);
	let submitError = $state<SaveError | null>(null);
	let submitting = $state(false);
	let musicOn = $state(true);
	let sfxOn = $state(true);
	let overAt = 0;
	let runRequest: Promise<string | null> | null = null;
	let latestBests = $state<Partial<Record<Difficulty, number>>>({});
	const best = $derived(latestBests[difficulty] ?? bests[difficulty] ?? null);
	const maxLives = $derived(DIFFICULTIES[run?.difficulty ?? difficulty].lives);
	/** The challenge applies while its seed and difficulty are selected. */
	const challengeActive = $derived(
		!!challenge &&
			normalizeSeed(seedInput) === challenge.seed &&
			difficulty === challenge.difficulty
	);
	const challengeRun = $derived(
		!!challenge && run?.seed === challenge.seed && run.difficulty === challenge.difficulty
	);

	const fmtTime = (ms: number) => {
		const s = Math.floor(ms / 1000);
		return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
	};
	const fmt = (n: number) => n.toLocaleString(m.locale);

	// Music follows the game: playing, muffled while paused, silent otherwise.
	// Read the state before calling: `audio?.fn(x)` skips evaluating `x` while audio is still
	// loading, and an effect that never reads `phase` never runs again.
	$effect(() => {
		const mood = phase === 'playing' ? 'play' : phase === 'paused' ? 'paused' : 'off';
		audio?.setMood(mood);
	});
	$effect(() => {
		const timeMs = stats.timeMs;
		audio?.setIntensity(timeMs / MUSIC_RAMP_MS);
	});

	// Remember the chosen difficulty, unless a shared link picked it.
	$effect(() => {
		try {
			localStorage.setItem(DIFFICULTY_KEY, difficulty);
		} catch {
			// Storage unavailable.
		}
	});

	onMount(() => {
		if (guest) latestBests = readGuestBests();
		if (!preset.difficulty) {
			try {
				const saved = localStorage.getItem(DIFFICULTY_KEY);
				if (isDifficulty(saved)) difficulty = saved;
			} catch {
				// Storage unavailable.
			}
		}
		let destroyed = false;
		const dark = window.matchMedia('(prefers-color-scheme: dark)');
		const onScheme = () => game?.setTheme(dark.matches ? 'night' : 'day');
		dark.addEventListener('change', onScheme);

		void (async () => {
			try {
				const [{ ChickenGame }, { GameAudio }] = await Promise.all([
					import('#lib/game/engine.ts'),
					import('#lib/game/audio.ts')
				]);
				if (destroyed) return;
				audio = new GameAudio();
				musicOn = audio.settings.music;
				sfxOn = audio.settings.sfx;
				game = new ChickenGame(
					canvas,
					{
						onStats: (s) => (stats = s),
						onState: (s) => {
							if (s !== 'attract') phase = s;
						},
						onGameOver: (s) => void finishRun(s),
						onPopup: (p) => {
							popups.push(p);
							const life = p.kind === 'warn' ? 1200 : 900;
							setTimeout(() => (popups = popups.filter((x) => x.id !== p.id)), life);
						},
						onSound: (e) => audio?.play(e)
					},
					dark.matches ? 'night' : 'day'
				);
			} catch (e) {
				console.error(e);
				loadError = true;
			} finally {
				loading = false;
			}
		})();
		return () => {
			destroyed = true;
			dark.removeEventListener('change', onScheme);
			game?.destroy();
			game = null;
			audio?.dispose();
			audio = null;
		};
	});

	function readGuestBests(): Partial<Record<Difficulty, number>> {
		try {
			const raw = JSON.parse(localStorage.getItem(GUEST_BEST_KEY) ?? '{}') as Record<
				string,
				unknown
			>;
			const out: Partial<Record<Difficulty, number>> = {};
			for (const [k, v] of Object.entries(raw))
				if (isDifficulty(k) && typeof v === 'number') out[k] = v;
			return out;
		} catch {
			return {};
		}
	}

	/** Guests keep their best per difficulty in this browser only. */
	function saveGuestScore(opts: RunOptions, score: number) {
		const prev = latestBests[opts.difficulty];
		guestNewBest = score > 0 && (prev === undefined || score > prev);
		if (!guestNewBest) return;
		latestBests[opts.difficulty] = score;
		try {
			localStorage.setItem(GUEST_BEST_KEY, JSON.stringify(latestBests));
		} catch {
			// Storage unavailable.
		}
		setTimeout(() => audio?.fanfare(), 1700);
	}

	async function createRun(opts: RunOptions): Promise<string | null> {
		try {
			const res = await fetch('/api/runs', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(opts)
			});
			if (!res.ok) return null;
			return (await res.json<{ runId: string }>()).runId;
		} catch {
			return null;
		}
	}

	/** Start a run with the typed seed (or a random one), or replay a given seed. */
	function start(seed?: string) {
		if (!game || submitting) return;
		audio?.unlock();
		result = null;
		submitError = null;
		copied = false;
		shared = false;
		savedRunId = null;
		guestNewBest = false;
		const opts: RunOptions = {
			seed: seed ?? (normalizeSeed(seedInput) || randomSeed()),
			difficulty
		};
		run = opts;
		runRequest = guest ? null : createRun(opts);
		game.start(opts);
		canvas.focus();
	}

	function newSeed() {
		seedInput = '';
		start();
	}

	async function copySeed() {
		if (!run) return;
		try {
			await navigator.clipboard.writeText(run.seed);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {
			// Clipboard blocked; the seed is still on screen.
		}
	}

	/** Share a challenge (saved runs) or just the seed (guests), via the share sheet or clipboard. */
	async function share() {
		if (!run) return;
		const diffName = m.difficulty.names[run.difficulty];
		const url = new URL('/play', location.origin);
		if (savedRunId) url.searchParams.set('challenge', savedRunId);
		else {
			url.searchParams.set('seed', run.seed);
			url.searchParams.set('difficulty', run.difficulty);
		}
		const text = savedRunId
			? m.game.shareText(stats.score, run.seed, diffName)
			: m.game.seedShareText(run.seed, diffName);
		try {
			if (navigator.share) {
				await navigator.share({ title: m.brand, text, url: url.href });
				return;
			}
		} catch (e) {
			// Closing the share sheet is not an error; fall back to copying otherwise.
			if (e instanceof DOMException && e.name === 'AbortError') return;
		}
		try {
			await navigator.clipboard.writeText(`${text} ${url.href}`);
			shared = true;
			setTimeout(() => (shared = false), 2000);
		} catch {
			// Clipboard blocked.
		}
	}

	async function finishRun(s: GameStats) {
		overAt = performance.now();
		if (guest) {
			if (run) saveGuestScore(run, s.score);
			return;
		}
		submitting = true;
		try {
			const runId = await runRequest;
			if (!runId) {
				submitError = 'offline';
				return;
			}
			const res = await fetch(`/api/runs/${runId}`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					score: s.score,
					durationMs: s.timeMs,
					dodged: s.dodged,
					golden: s.golden,
					flags: s.flags ?? []
				})
			});
			if (!res.ok) {
				submitError = res.status === 400 ? 'rejected' : 'saveFailed';
				return;
			}
			result = await res.json<RunResult>();
			savedRunId = runId;
			latestBests[result.difficulty] = result.best;
			if (result.newBest && s.score > 0) setTimeout(() => audio?.fanfare(), 1700);
		} catch {
			submitError = 'offline';
		} finally {
			submitting = false;
		}
	}

	function toggleMusic() {
		audio?.unlock();
		musicOn = !musicOn;
		audio?.setMusic(musicOn);
	}

	function toggleSfx() {
		audio?.unlock();
		sfxOn = !sfxOn;
		audio?.setSfx(sfxOn);
	}

	function onKey(e: KeyboardEvent) {
		if (e.repeat) return;
		const target = e.target as HTMLElement | null;
		if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
		if (e.code === 'KeyM') {
			const on = !(musicOn || sfxOn);
			if (musicOn !== on) toggleMusic();
			if (sfxOn !== on) toggleSfx();
			return;
		}
		const go = e.code === 'Space' || e.code === 'Enter';
		if (!go) return;
		if (phase === 'ready') {
			e.preventDefault();
			start();
		} else if (phase === 'over' && performance.now() - overAt > 800) {
			// Space replays: the same typed seed, or a fresh random one.
			e.preventDefault();
			start();
		} else if (phase === 'paused' && e.code === 'Enter') {
			game?.setPaused(false);
		}
	}
</script>

<svelte:window onkeydown={onKey} />

<div class="stage">
	<canvas bind:this={canvas} tabindex="-1" aria-label={m.game.gameArea}></canvas>

	{#if phase === 'playing' || phase === 'paused'}
		<div class="hud">
			<div class="score">
				<span class="label">{m.game.score}</span>
				<span class="value">{fmt(stats.score)}</span>
				{#if run}
					<span class="run-info">
						{m.game.seedLine(run.seed, m.difficulty.names[run.difficulty])}
					</span>
				{/if}
			</div>
			<div class="right">
				<span class="time">{fmtTime(stats.timeMs)}</span>
				<span class="lives" aria-label={m.game.livesLeft(stats.lives)}>
					{#each { length: maxLives }, i (i)}
						<svg class:lost={i >= stats.lives} viewBox="0 0 24 24" aria-hidden="true">
							<path
								d="M12 21s-7.5-4.6-9.6-9.2C.8 8.2 3 4.5 6.6 4.5c2.1 0 3.6 1.1 4.4 2.5.8-1.4 2.3-2.5 4.4-2.5 3.6 0 5.8 3.7 4.2 7.3C19.5 16.4 12 21 12 21z"
							/>
						</svg>
					{/each}
				</span>
				<button
					class="round"
					onclick={() => game?.setPaused(phase === 'playing')}
					aria-label={m.game.pause}
				>
					{phase === 'paused' ? '▶' : 'II'}
				</button>
			</div>
		</div>
	{/if}

	{#snippet soundButtons()}
		<button
			class="round"
			class:off={!musicOn}
			onclick={toggleMusic}
			aria-pressed={musicOn}
			aria-label={m.game.music}
			title="{m.game.music} (M)"
		>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path
					d="M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
				/>
			</svg>
		</button>
		<button
			class="round"
			class:off={!sfxOn}
			onclick={toggleSfx}
			aria-pressed={sfxOn}
			aria-label={m.game.sound}
			title="{m.game.sound} (M)"
		>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M4 9v6h4l5 4V5L8 9H4Z" /><path
					d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"
				/>
			</svg>
		</button>
	{/snippet}

	{#if phase !== 'ready' || loading || loadError}
		<div class="sound">
			{@render soundButtons()}
		</div>
	{/if}

	{#each popups as p (p.id)}
		<span class="popup {p.kind}" style:left="{p.x}px" style:top="{p.y}px">
			{p.kind === 'hit' ? m.game.popupHit : p.kind === 'ko' ? m.game.popupKo : p.text}
		</span>
	{/each}

	{#if loading}
		<div class="overlay"><div class="panel small">{m.game.loading}</div></div>
	{:else if loadError}
		<div class="overlay"><div class="panel small">{m.game.webglError}</div></div>
	{:else if phase === 'ready'}
		<div class="overlay ready">
			<div class="panel wide">
				<h2>
					{challengeActive && challenge
						? m.game.challengeTitle(challenge.username, challenge.score)
						: m.game.ready}
				</h2>
				<div class="ready-grid">
					<section class="howto">
						<h3>{m.howTo.title}</h3>
						<HowToPlay />
					</section>
					<section class="guide">
						<h3>{m.guide.title}</h3>
						<p class="hint small">{m.guide.hint}</p>
						<ChickenGuide {difficulty} />
					</section>
					<div class="launch">
						<RunSetup bind:difficulty bind:seed={seedInput} onsubmit={() => start()} />
						<div class="start-row">
							<div class="inline-sound">{@render soundButtons()}</div>
							{#if guest}
								<p class="best guest-note" title={m.game.guestSaved}>
									<span>{best !== null ? m.game.guestBest(best) : m.game.guest}</span>
									<a href="/login?mode=register&redirectTo=/play">{m.game.guestCta}</a>
								</p>
							{:else if best !== null}
								<p class="best">{m.game.yourBest(best)}</p>
							{/if}
							<button class="btn big" onclick={() => start()}>
								{m.game.start} <kbd>Space</kbd>
							</button>
						</div>
					</div>
				</div>
			</div>
		</div>
	{:else if phase === 'paused'}
		<div class="overlay">
			<div class="panel small">
				<h2>{m.game.paused}</h2>
				<button class="btn" onclick={() => game?.setPaused(false)}>{m.game.resume}</button>
				<p class="hint">{m.game.pressEsc} <kbd>Esc</kbd></p>
			</div>
		</div>
	{:else if phase === 'over'}
		<div class="overlay over">
			<div class="panel">
				<h2>{m.game.gameOver}</h2>
				<p class="final">{fmt(stats.score)}</p>
				<p class="sub">{m.game.summary(fmtTime(stats.timeMs), stats.dodged, stats.golden)}</p>
				{#if run}
					<p class="seed-line">
						<span>{m.game.seedLine(run.seed, m.difficulty.names[run.difficulty])}</span>
						<button class="copy" onclick={copySeed}>{copied ? m.seed.copied : m.seed.copy}</button>
					</p>
				{/if}
				{#if challengeRun && challenge && !submitting}
					<p class="status challenge" class:won={stats.score > challenge.score}>
						{stats.score > challenge.score
							? m.game.challengeWon(challenge.username, challenge.score)
							: m.game.challengeLost(challenge.username, challenge.score - stats.score)}
					</p>
				{/if}
				{#if guest}
					<p class="status">
						{#if guestNewBest}<strong class="pb">{m.game.newBest}</strong>{/if}
						{m.game.guestSaved}
						<a href="/login?mode=register&redirectTo=/play">{m.game.guestCta}</a>
					</p>
				{:else if submitting}
					<p class="status">{m.game.saving}</p>
				{:else if submitError}
					<p class="status error">{m.game[submitError]}</p>
				{:else if result}
					<p class="status">
						{#if result.newBest}<strong class="pb">{m.game.newBest}</strong>{/if}
						{m.game.bestLine(result.best)}
						{#if result.rank}· {m.game.rankLine(result.rank)}{/if}
					</p>
				{/if}
				<div class="actions">
					<button class="btn big" onclick={() => run && start(run.seed)} disabled={submitting}>
						{m.game.sameSeed}
					</button>
					<button class="btn secondary" onclick={newSeed} disabled={submitting}>
						{m.game.newSeed}
					</button>
				</div>
				<div class="actions small">
					<button class="link share" onclick={share} disabled={submitting}>
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" />
						</svg>
						{shared ? m.game.linkCopied : savedRunId ? m.game.share : m.game.shareSeed}
					</button>
					<button class="link" onclick={() => (phase = 'ready')} disabled={submitting}>
						{m.game.menu}
					</button>
					<a class="link" href="/leaderboard?difficulty={run?.difficulty ?? difficulty}">
						{m.game.leaderboard}
					</a>
				</div>
			</div>
		</div>
	{/if}
</div>

<style>
	.stage {
		position: relative;
		height: calc(100vh - 64px);
		height: calc(100dvh - 64px);
		min-height: 420px;
		overflow: hidden;
		background: linear-gradient(#8cc8f5, #d7eefc);
	}

	@media (prefers-color-scheme: dark) {
		.stage {
			background: linear-gradient(#1c274c, #2c3a63);
		}
	}

	.stage {
		user-select: none;
		touch-action: none;
	}

	canvas {
		display: block;
		width: 100%;
		height: 100%;
		outline: none;
		cursor: crosshair;
	}

	.hud {
		position: absolute;
		inset: 0 0 auto;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		padding: 1rem 1.4rem;
		pointer-events: none;
		color: white;
		text-shadow: 0 2px 8px rgb(0 0 0 / 0.35);
	}

	.score {
		display: grid;
	}

	.run-info {
		margin-top: 0.3rem;
		font-size: 0.8rem;
		font-weight: 600;
		letter-spacing: 0.06em;
		opacity: 0.85;
	}

	.label {
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.12em;
		opacity: 0.9;
	}

	.value {
		font-size: 2.6rem;
		font-weight: 700;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}

	.right {
		display: flex;
		align-items: center;
		gap: 1rem;
	}

	.time {
		font-size: 1.4rem;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.lives {
		display: flex;
		gap: 0.2rem;
	}

	.lives svg {
		width: 30px;
		height: 30px;
		fill: #ff4f5e;
		filter: drop-shadow(0 2px 3px rgb(0 0 0 / 0.3));
		transition:
			transform 0.3s,
			opacity 0.3s;
	}

	.lives svg.lost {
		fill: white;
		opacity: 0.35;
		transform: scale(0.8);
	}

	.round {
		pointer-events: auto;
		font: inherit;
		font-weight: 700;
		width: 40px;
		height: 40px;
		border-radius: 11px;
		border: 2px solid rgb(255 255 255 / 0.7);
		background: rgb(0 0 0 / 0.15);
		color: white;
		cursor: pointer;
	}

	.round svg {
		width: 18px;
		height: 18px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
		vertical-align: middle;
	}

	.round.off {
		opacity: 0.55;
		background:
			linear-gradient(
				to top right,
				transparent calc(50% - 1.5px),
				white calc(50% - 1.5px),
				white calc(50% + 1.5px),
				transparent calc(50% + 1.5px)
			),
			rgb(0 0 0 / 0.15);
	}

	.sound {
		position: absolute;
		right: 1.4rem;
		bottom: 1.2rem;
		display: flex;
		gap: 0.5rem;
		z-index: 2;
	}

	.popup {
		position: absolute;
		transform: translate(-50%, -50%);
		pointer-events: none;
		font-weight: 700;
		font-size: 1.3rem;
		color: white;
		text-shadow:
			0 2px 0 rgb(0 0 0 / 0.25),
			0 0 12px rgb(0 0 0 / 0.25);
		animation: rise 0.9s ease-out forwards;
	}

	.popup.golden {
		color: #ffe27a;
		font-size: 1.9rem;
	}

	.popup.life {
		color: #ff6b7d;
		font-size: 1.9rem;
	}

	/* Sprinter warning, far behind the field. */
	.popup.warn {
		color: #ffd23f;
		font-size: 2.4rem;
		font-weight: 800;
		animation: warn 1.2s ease-out forwards;
	}

	@keyframes warn {
		0%,
		40%,
		80% {
			opacity: 1;
			transform: translate(-50%, -110%) scale(1.1);
		}
		20%,
		60% {
			opacity: 0.35;
			transform: translate(-50%, -110%) scale(0.95);
		}
		to {
			opacity: 0;
			transform: translate(-50%, -110%) scale(1);
		}
	}

	.popup.hit,
	.popup.ko {
		color: #ff6b5e;
		font-size: 1.7rem;
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translate(-50%, -30%) scale(0.7);
		}
		20% {
			opacity: 1;
			transform: translate(-50%, -60%) scale(1.1);
		}
		to {
			opacity: 0;
			transform: translate(-50%, -190%) scale(1);
		}
	}

	.overlay {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		padding: 1rem 1rem 4.2rem;
		background: radial-gradient(circle, rgb(40 25 10 / 0.15), rgb(40 25 10 / 0.4));
		backdrop-filter: blur(2px);
		animation: fade 0.25s ease-out;
	}

	/* The panel only reaches the sound buttons in the corner on narrower screens. */
	@media (min-width: 1180px) {
		.overlay {
			padding-bottom: 1rem;
		}
	}

	/* The ready panel holds its own sound buttons, so it can use the full height. */
	.overlay.ready {
		padding-bottom: 1rem;
	}

	.inline-sound {
		display: flex;
		gap: 0.4rem;
	}

	.inline-sound .round {
		border-color: var(--line);
		background: var(--paper);
		color: var(--ink);
	}

	.inline-sound .round.off {
		background:
			linear-gradient(
				to top right,
				transparent calc(50% - 1.5px),
				var(--ink-soft) calc(50% - 1.5px),
				var(--ink-soft) calc(50% + 1.5px),
				transparent calc(50% + 1.5px)
			),
			var(--paper);
	}

	.overlay.over {
		animation-duration: 0.8s;
	}

	@keyframes fade {
		from {
			opacity: 0;
		}
	}

	.panel {
		width: min(640px, 100%);
		max-height: 100%;
		overflow: auto;
		background: var(--overlay);
		border-radius: 24px;
		border: 2px solid var(--line);
		box-shadow: 0 30px 60px -20px rgb(0 0 0 / 0.45);
		padding: 1.8rem 2rem;
		text-align: center;
		display: grid;
		gap: 1rem;
		justify-items: center;
	}

	.panel.small {
		width: auto;
		min-width: 260px;
	}

	.panel h2 {
		font-size: 2rem;
		margin: 0;
	}

	.panel.wide {
		width: min(1180px, 100%);
		padding: 1rem 1.6rem 1.2rem;
		gap: 0.8rem;
	}

	/* Start sits under the how-to on wide screens, and last when the columns stack. */
	.ready-grid {
		width: 100%;
		display: grid;
		grid-template-columns: 0.9fr 1.2fr;
		grid-template-areas:
			'howto guide'
			'launch launch';
		gap: 1rem 1.6rem;
		text-align: left;
	}

	.howto {
		grid-area: howto;
	}

	.launch {
		grid-area: launch;
		display: flex;
		align-items: center;
		gap: 1rem 1.6rem;
		padding: 0.8rem 1rem;
		border-radius: 16px;
		border: 2px solid var(--line);
		background: var(--cream);
	}

	.launch > :global(.setup) {
		flex: 1;
	}

	.guide {
		grid-area: guide;
	}

	.ready-grid h3 {
		font-size: 1.15rem;
		margin: 0 0 0.45rem;
	}

	.hint.small {
		font-size: 0.9rem;
		line-height: 1.4;
		margin: -0.3rem 0 0.6rem;
	}

	/* Short screens: the cards explain themselves on hover, so the hint can go. */
	@media (max-height: 740px) {
		.guide .hint.small {
			display: none;
		}
		.panel.wide {
			padding-top: 0.7rem;
		}
	}

	.start-row {
		display: flex;
		align-items: center;
		gap: 1rem;
		text-align: right;
	}

	.start-row .btn {
		flex: none;
	}

	.start-row .best {
		line-height: 1.3;
	}

	@media (max-width: 820px) {
		.ready-grid {
			grid-template-columns: 1fr;
			grid-template-rows: auto;
			grid-template-areas: 'howto' 'guide' 'launch';
		}
		.launch {
			flex-direction: column;
			align-items: stretch;
		}
		.start-row {
			justify-content: center;
		}
	}

	.hint {
		margin: 0;
		color: var(--ink-soft);
		line-height: 1.7;
	}

	.btn kbd {
		background: rgb(255 255 255 / 0.2);
		border-color: rgb(255 255 255 / 0.35);
		color: white;
	}

	.best {
		margin: 0;
		color: var(--ink-soft);
	}

	.final {
		font-size: 4rem;
		font-weight: 700;
		line-height: 1;
		margin: 0;
		color: var(--red);
		font-variant-numeric: tabular-nums;
	}

	.sub,
	.status {
		margin: 0;
		color: var(--ink-soft);
	}

	.status.error {
		color: var(--error-ink);
	}

	.pb {
		display: block;
		color: var(--gold-ink);
		font-size: 1.2rem;
	}

	.actions {
		display: flex;
		gap: 0.8rem;
		flex-wrap: wrap;
		justify-content: center;
	}

	.actions.small {
		gap: 1.4rem;
		margin-top: -0.3rem;
	}

	.link {
		font: inherit;
		font-weight: 600;
		background: none;
		border: 0;
		padding: 0;
		color: var(--ink-soft);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	.link:hover {
		color: var(--ink);
	}

	.link.share {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		color: var(--red);
	}

	.link.share svg {
		width: 16px;
		height: 16px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.status.challenge {
		font-weight: 650;
		color: var(--ink);
	}

	.status.challenge.won {
		color: var(--green);
	}

	.guest-note {
		display: grid;
		justify-items: end;
		font-size: 0.85rem;
		line-height: 1.35;
	}

	.guest-note a,
	.status a {
		white-space: nowrap;
	}

	.seed-line {
		margin: 0;
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
		font-size: 0.95rem;
		color: var(--ink-soft);
	}

	.copy {
		font: inherit;
		font-family: system-ui, sans-serif;
		font-size: 0.8rem;
		font-weight: 600;
		padding: 0.15rem 0.55rem;
		border-radius: 8px;
		border: 2px solid var(--line);
		background: var(--paper);
		color: var(--ink);
		cursor: pointer;
	}
</style>
