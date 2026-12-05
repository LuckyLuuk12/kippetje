<script lang="ts">
	import ChickenRoster from '#lib/components/ChickenRoster.svelte';
	import LeaderboardTable from '#lib/components/LeaderboardTable.svelte';
	import { t } from '#lib/i18n/t.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const m = $derived(t());
</script>

<section class="hero">
	<div class="copy">
		<p class="kicker">{m.home.kicker}</p>
		<h1>{m.brand}</h1>
		<p class="lead">{m.home.lead}</p>
		<div class="actions">
			{#if data.user}
				<a class="btn big" href="/play">{m.home.play}</a>
			{:else}
				<a class="btn big" href="/login?redirectTo=/play">{m.home.signupPlay}</a>
				<a class="btn secondary" href="/play">{m.home.guestPlay}</a>
			{/if}
			<a class="btn secondary" href="/leaderboard">{m.nav.leaderboard}</a>
		</div>
		{#if data.me}
			<p class="me">{m.home.yourBest(data.me.best, data.me.rank)}</p>
		{/if}
	</div>

	<div class="card controls">
		<h3>{m.controls.title}</h3>
		<dl>
			<dt><kbd>A</kbd><kbd>D</kbd><kbd>←</kbd><kbd>→</kbd></dt>
			<dd>{m.controls.move}</dd>
			<dt><kbd>Space</kbd><kbd>W</kbd><kbd>↑</kbd></dt>
			<dd>{m.controls.jump}</dd>
			<dt><kbd>S</kbd><kbd>↓</kbd></dt>
			<dd>{m.controls.fastFall}</dd>
			<dt><span class="mouse">{m.controls.pointer}</span></dt>
			<dd>{m.controls.pointerHint}</dd>
			<dt><kbd>Esc</kbd><kbd>P</kbd></dt>
			<dd>{m.controls.pause}</dd>
			<dt><kbd>M</kbd></dt>
			<dd>{m.controls.mute}</dd>
		</dl>
	</div>
</section>

<section class="grid">
	<div class="card">
		<h2>{m.home.flockTitle}</h2>
		<p class="sub">{m.home.flockSub}</p>
		<ChickenRoster />
	</div>
	<div class="card">
		<h2>{m.home.topTitle} <span class="diff">· {m.difficulty.names.normal}</span></h2>
		<LeaderboardTable entries={data.top} highlight={data.user?.username} showGames={false} />
		<p class="more"><a href="/leaderboard">{m.home.fullLeaderboard}</a></p>
	</div>
</section>

<style>
	h2 .diff {
		color: var(--ink-soft);
		font-size: 0.75em;
		font-weight: 500;
	}

	.hero {
		display: grid;
		grid-template-columns: 1.5fr 1fr;
		gap: 2rem;
		align-items: center;
		padding: 2.5rem 0 2rem;
	}

	.kicker {
		margin: 0 0 0.6rem;
		font-weight: 600;
		color: var(--red);
		letter-spacing: 0.04em;
	}

	h1 {
		font-size: clamp(2.6rem, 6vw, 4.4rem);
		font-weight: 700;
		letter-spacing: -0.01em;
	}

	.lead {
		font-size: 1.2rem;
		line-height: 1.5;
		color: var(--ink-soft);
		max-width: 36em;
	}

	.actions {
		display: flex;
		gap: 0.8rem;
		flex-wrap: wrap;
		margin-top: 1.5rem;
	}

	.me {
		margin-top: 1rem;
		color: var(--ink-soft);
	}

	.controls dl {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.6rem 1rem;
		margin: 0;
		align-items: center;
	}

	dt {
		display: flex;
		gap: 0.25rem;
	}

	dd {
		margin: 0;
		color: var(--ink-soft);
	}

	.mouse {
		font-weight: 600;
	}

	.grid {
		display: grid;
		grid-template-columns: 1.5fr 1fr;
		gap: 1.5rem;
		align-items: start;
	}

	.sub {
		margin-top: -0.2rem;
		color: var(--ink-soft);
	}

	.more {
		margin: 1rem 0 0;
	}

	@media (max-width: 820px) {
		.hero,
		.grid {
			grid-template-columns: 1fr;
		}
	}
</style>
