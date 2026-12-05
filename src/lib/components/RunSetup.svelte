<script lang="ts">
	import {
		DIFFICULTIES,
		DIFFICULTY_IDS,
		SEED_MAX_LENGTH,
		normalizeSeed,
		randomSeed,
		type Difficulty
	} from '#lib/game/rules.ts';
	import { t } from '#lib/i18n/t.svelte.ts';

	let {
		difficulty = $bindable(),
		seed = $bindable(),
		onsubmit
	}: { difficulty: Difficulty; seed: string; onsubmit?: () => void } = $props();
	const m = $derived(t());
	const d = $derived(DIFFICULTIES[difficulty]);
</script>

<div class="setup">
	<div class="field">
		<span class="label" id="difficulty-label">{m.difficulty.label}</span>
		<div class="segments" role="radiogroup" aria-labelledby="difficulty-label">
			{#each DIFFICULTY_IDS as id (id)}
				<button
					type="button"
					role="radio"
					aria-checked={difficulty === id}
					class:on={difficulty === id}
					class={id}
					onclick={() => (difficulty = id)}
				>
					{m.difficulty.names[id]}
				</button>
			{/each}
		</div>
		<p class="sub">{m.difficulty.hint(d.lives, d.scoreMul)}</p>
	</div>

	<div class="field">
		<label class="label" for="seed-input">{m.seed.label}</label>
		<div class="seed">
			<input
				id="seed-input"
				type="text"
				inputmode="text"
				autocomplete="off"
				spellcheck="false"
				maxlength={SEED_MAX_LENGTH}
				placeholder={m.seed.placeholder}
				title={m.seed.hint}
				aria-describedby="seed-hint"
				value={seed}
				oninput={(e) => {
					const el = e.currentTarget;
					seed = normalizeSeed(el.value);
					el.value = seed;
				}}
				onkeydown={(e) => {
					if (e.key === 'Enter') {
						e.preventDefault();
						onsubmit?.();
					}
				}}
			/>
			<button
				type="button"
				class="dice"
				onclick={() => (seed = randomSeed())}
				title={m.seed.randomize}
				aria-label={m.seed.randomize}
			>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<rect x="3.5" y="3.5" width="17" height="17" rx="4" />
					<circle cx="8.5" cy="8.5" r="1.4" />
					<circle cx="15.5" cy="8.5" r="1.4" />
					<circle cx="12" cy="12" r="1.4" />
					<circle cx="8.5" cy="15.5" r="1.4" />
					<circle cx="15.5" cy="15.5" r="1.4" />
				</svg>
			</button>
		</div>
		<p class="sub" id="seed-hint">{m.seed.hint}</p>
	</div>
</div>

<style>
	.setup {
		display: flex;
		flex-wrap: wrap;
		gap: 0.8rem 1.4rem;
	}

	.field {
		display: grid;
		gap: 0.3rem;
		flex: 1 1 15rem;
		max-width: 24rem;
	}

	.field:first-child {
		flex: none;
	}

	.label {
		font-weight: 650;
		font-size: 0.9rem;
	}

	.sub {
		margin: 0;
		font-size: 0.8rem;
		color: var(--ink-soft);
		line-height: 1.3;
	}

	.segments {
		display: grid;
		grid-template-columns: repeat(4, auto);
		border: 2px solid var(--line);
		border-radius: 10px;
		overflow: hidden;
		background: var(--paper);
	}

	.segments button {
		font: inherit;
		font-size: 0.85rem;
		font-weight: 600;
		padding: 0.35rem 0.55rem;
		border: 0;
		border-left: 2px solid var(--line);
		background: transparent;
		color: var(--ink-soft);
		cursor: pointer;
		white-space: nowrap;
	}

	.segments button:first-child {
		border-left: 0;
	}

	.segments button:hover {
		background: var(--hover);
		color: var(--ink);
	}

	.segments button.on {
		color: white;
		background: var(--diff);
	}

	.easy {
		--diff: #3f9a5a;
	}
	.normal {
		--diff: #d38a1f;
	}
	.hard {
		--diff: #d4563a;
	}
	.insane {
		--diff: #8a3fb5;
	}

	.seed {
		display: flex;
		gap: 0.4rem;
	}

	input {
		flex: 1;
		min-width: 0;
		font: inherit;
		font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
		font-size: 0.95rem;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		padding: 0.3rem 0.6rem;
		border-radius: 10px;
		border: 2px solid var(--line);
		background: var(--field);
		color: var(--ink);
	}

	input::placeholder {
		letter-spacing: normal;
		text-transform: none;
		color: var(--ink-soft);
		font-family: inherit;
	}

	input:focus-visible {
		outline: 3px solid var(--yellow);
		outline-offset: 0;
	}

	.dice {
		flex: none;
		width: 2.3rem;
		display: grid;
		place-items: center;
		border-radius: 10px;
		border: 2px solid var(--line);
		background: var(--paper);
		color: var(--ink);
		cursor: pointer;
		transition: transform 0.15s;
	}

	.dice:hover {
		background: var(--hover);
	}

	.dice:active {
		transform: rotate(-20deg) scale(0.92);
	}

	.dice svg {
		width: 20px;
		height: 20px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
	}

	.dice circle {
		fill: currentColor;
		stroke: none;
	}
</style>
