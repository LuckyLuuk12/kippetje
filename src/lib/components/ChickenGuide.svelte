<script lang="ts">
	import { CHICKEN_TYPES, type ChickenKind, type ChickenType } from '#lib/game/chickens.ts';
	import { GOLDEN_POINTS, pointsFor, type Difficulty } from '#lib/game/rules.ts';
	import type { Messages } from '#lib/i18n/en.ts';
	import { t } from '#lib/i18n/t.svelte.ts';
	import ChickenPortrait from './ChickenPortrait.svelte';

	/** Points shown are what this difficulty actually awards. */
	let { difficulty }: { difficulty: Difficulty } = $props();
	const m = $derived(t());
	const pts = (c: ChickenType) => pointsFor(c.bonus ? GOLDEN_POINTS : c.points, difficulty);
	const types = Object.values(CHICKEN_TYPES).sort((a, b) => a.unlockAt - b.unlockAt);

	// Hovering selects too, and the last chicken stays shown after the pointer leaves.
	let selected = $state<ChickenKind>('hen');
	const active = $derived(CHICKEN_TYPES[selected]);

	/** 1–5 dots; divers count as fastest because of their dive. */
	const speedRating = (c: ChickenType) =>
		c.accel > 0 || c.behaviour === 'sprint'
			? 5
			: Math.max(1, Math.min(5, Math.round(c.speed / 2.2)));

	/** Warning or tip shown above the stats, for chickens that need more than a side-step. */
	function callout(c: ChickenType, g: Messages['guide']) {
		if (c.heals) return { tone: 'life', title: g.lifeTitle, text: g.lifeText };
		if (c.explodes) return { tone: 'danger', title: g.explodeTitle, text: g.explodeText };
		if (c.charges) return { tone: 'danger', title: g.groundTitle, text: g.groundText };
		if (c.behaviour === 'sprint')
			return { tone: 'danger', title: g.sprintTitle, text: g.sprintText };
		if (c.behaviour === 'bounce')
			return { tone: 'danger', title: g.bounceTitle, text: g.bounceText };
		if (c.bonus) return { tone: 'good', title: g.catchTitle, text: g.catchText };
		return null;
	}

	function pointsText(c: ChickenType, g: Messages['guide']) {
		if (c.heals) return g.pointsLife;
		if (c.bonus) return g.pointsCaught(pts(c));
		if (c.behaviour === 'sprint') return g.pointsPassed(pts(c));
		if (c.behaviour === 'bounce') return g.pointsSettled(pts(c));
		return g.pointsLanded(pts(c));
	}
	const sizeLabel = (c: ChickenType) =>
		c.scale < 0.8
			? m.guide.sizes.small
			: c.scale > 1.2
				? m.guide.sizes.large
				: m.guide.sizes.medium;
</script>

<div class="guide">
	<div class="grid" role="tablist" aria-label={m.guide.title}>
		{#each types as c (c.kind)}
			<button
				role="tab"
				aria-selected={active.kind === c.kind}
				aria-controls="chicken-detail"
				class:active={active.kind === c.kind}
				onclick={() => (selected = c.kind)}
				onfocus={() => (selected = c.kind)}
				onmouseenter={() => (selected = c.kind)}
			>
				<ChickenPortrait kind={c.kind} size={34} />
				<span class="name">{m.chickens[c.kind].name}</span>
				<span class="pts" class:gold={c.bonus && !c.heals} class:life={c.heals}>
					{c.heals ? '+1 ♥' : `+${pts(c)}`}
				</span>
			</button>
		{/each}
	</div>

	<!-- Every chicken's details share one grid cell, so the box is always as tall as the
	     longest description and the layout never jumps while hovering. -->
	<div class="detail" id="chicken-detail" role="tabpanel" aria-live="polite">
		{#each types as c (c.kind)}
			{@const shown = c.kind === active.kind}
			{@const note = callout(c, m.guide)}
			<div class="detail-inner" class:shown aria-hidden={!shown}>
				<span class="big"><ChickenPortrait kind={c.kind} size={88} /></span>
				<div class="text">
					<h4>{m.chickens[c.kind].name}</h4>
					<p>{m.chickens[c.kind].detail}</p>
					{#if note}
						<p class="callout {note.tone}">
							<strong>{note.title}</strong>
							{note.text}
						</p>
					{/if}
					<dl>
						<dt>{m.guide.speed}</dt>
						<dd class="dots" aria-label="{speedRating(c)}/5">
							{#each [1, 2, 3, 4, 5] as i (i)}
								<span class:on={i <= speedRating(c)}></span>
							{/each}
						</dd>
						<dt>{m.guide.size}</dt>
						<dd>{sizeLabel(c)}</dd>
						<dt>{m.guide.points}</dt>
						<dd>{pointsText(c, m.guide)}</dd>
						<dt>{m.guide.appears}</dt>
						<dd>{c.unlockAt === 0 ? m.guide.fromStart : m.guide.after(c.unlockAt)}</dd>
					</dl>
				</div>
			</div>
		{/each}
	</div>
</div>

<style>
	.guide {
		display: grid;
		gap: 0.6rem;
		container-type: inline-size;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(78px, 1fr));
		gap: 0.5rem;
	}

	.grid button {
		font: inherit;
		color: var(--ink);
		display: grid;
		justify-items: center;
		gap: 0.15rem;
		padding: 0.55rem 0.3rem 0.45rem;
		border-radius: 14px;
		border: 2px solid var(--line);
		background: var(--paper);
		cursor: pointer;
		transition:
			transform 0.12s,
			border-color 0.12s,
			background 0.12s;
	}

	.grid button:hover {
		transform: translateY(-2px);
	}

	.grid button.active {
		border-color: var(--yellow);
		background: var(--highlight);
	}

	.name {
		font-weight: 600;
		font-size: 0.78rem;
		line-height: 1.12;
		hyphens: auto;
		overflow-wrap: break-word;
		text-align: center;
	}

	.pts {
		font-size: 0.75rem;
		font-weight: 700;
		color: var(--green);
	}

	.pts.life {
		color: var(--red);
	}

	.pts.gold {
		color: var(--gold-ink);
	}

	.detail {
		text-align: left;
		padding: 0.75rem 1rem;
		border-radius: 16px;
		border: 2px solid var(--line);
		background: var(--cream);
		display: grid;
		container-type: inline-size;
	}

	.detail-inner {
		grid-area: 1 / 1;
		display: flex;
		gap: 1rem;
		align-items: flex-start;
		visibility: hidden;
	}

	/* The card above already shows the chicken; drop the big image when space is tight. */
	@container (max-width: 600px) {
		.big {
			display: none;
		}
	}

	.detail-inner.shown {
		visibility: visible;
		animation: in 0.18s ease-out;
	}

	@keyframes in {
		from {
			opacity: 0;
			transform: translateY(4px);
		}
	}

	h4 {
		margin: 0 0 0.3rem;
		font-size: 1.2rem;
		font-weight: 650;
	}

	.text p {
		margin: 0 0 0.6rem;
		color: var(--ink-soft);
		line-height: 1.45;
	}

	dl {
		display: grid;
		grid-template-columns: auto 1fr auto 1fr;
		gap: 0.25rem 0.8rem;
		margin: 0;
		font-size: 0.9rem;
	}

	dt {
		font-weight: 600;
	}

	dd {
		margin: 0;
		color: var(--ink-soft);
	}

	.dots {
		display: flex;
		gap: 4px;
		align-items: center;
	}

	.dots span {
		width: 10px;
		height: 10px;
		border-radius: 3px;
		background: var(--line);
	}

	.dots span.on {
		background: var(--red);
	}

	.callout {
		margin: 0 0 0.7rem;
		padding: 0.6rem 0.8rem;
		border-radius: 12px;
		font-size: 0.92rem;
		line-height: 1.4;
	}

	.callout strong {
		display: block;
	}

	.callout.danger {
		background: var(--error-bg);
		color: var(--error-ink);
	}

	.callout.life {
		background: var(--error-bg);
		color: var(--error-ink);
	}

	.callout.good {
		background: var(--highlight);
		color: var(--gold-ink);
	}

	@media (max-width: 520px) {
		.detail-inner {
			flex-direction: column;
			align-items: center;
			text-align: center;
		}
		dl {
			text-align: left;
			grid-template-columns: auto 1fr;
		}
	}

	/* Two even rows on medium widths, every chicken on one row when there is room,
	   so the panel stays short. Kept last so it overrides the default grid above. */
	@container (min-width: 520px) {
		.grid {
			grid-template-columns: repeat(6, minmax(0, 1fr));
			gap: 0.35rem;
		}
		/* Compact cards: picture on the left, name and points beside it. */
		.grid button {
			grid-template-columns: auto minmax(0, 1fr);
			align-items: center;
			justify-items: start;
			column-gap: 0.3rem;
			row-gap: 0;
			padding: 0.25rem 0.35rem;
			border-radius: 12px;
			text-align: left;
		}
		.grid button > :first-child {
			grid-row: span 2;
		}
		.grid .name {
			text-align: left;
			align-self: end;
		}
		.grid .pts {
			align-self: start;
		}
	}
	@container (min-width: 900px) {
		.grid {
			grid-template-columns: repeat(11, minmax(0, 1fr));
		}
	}
</style>
