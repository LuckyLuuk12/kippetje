<script lang="ts">
	import type { LeaderboardEntry } from '#lib/types.ts';
	import type { Difficulty } from '#lib/game/rules.ts';
	import { t } from '#lib/i18n/t.svelte.ts';

	let {
		entries,
		highlight = null,
		showGames = true,
		seedsFor = null
	}: {
		entries: LeaderboardEntry[];
		highlight?: string | null;
		showGames?: boolean;
		/** Show each best run's seed, linking to a replay on this difficulty. */
		seedsFor?: Difficulty | null;
	} = $props();
	const m = $derived(t());
</script>

{#if entries.length === 0}
	<p class="empty">{m.leaderboard.empty}</p>
{:else}
	<table class="table">
		<thead>
			<tr>
				<th>{m.leaderboard.rank}</th>
				<th>{m.leaderboard.player}</th>
				<th class="num">{m.leaderboard.best}</th>
				{#if showGames}<th class="num">{m.leaderboard.games}</th>{/if}
				{#if seedsFor}<th class="seed">{m.leaderboard.seed}</th>{/if}
			</tr>
		</thead>
		<tbody>
			{#each entries as e (e.username)}
				<tr class:me={highlight === e.username}>
					<td><span class="medal r{e.rank}">{e.rank}</span></td>
					<td>{e.username}</td>
					<td class="num"><strong>{e.best.toLocaleString(m.locale)}</strong></td>
					{#if showGames}<td class="num">{e.games}</td>{/if}
					{#if seedsFor}
						<td class="seed">
							{#if e.seed}
								<a
									href="/play?seed={encodeURIComponent(e.seed)}&difficulty={seedsFor}"
									title={m.seed.play(e.seed)}
								>
									<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
									{e.seed}
								</a>
							{:else}
								<span class="none">–</span>
							{/if}
						</td>
					{/if}
				</tr>
			{/each}
		</tbody>
	</table>
{/if}

<style>
	.seed {
		text-align: right;
		width: 1%;
		white-space: nowrap;
	}

	.seed a {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.2rem 0.55rem;
		border-radius: 8px;
		border: 2px solid var(--line);
		background: var(--cream);
		color: var(--ink);
		text-decoration: none;
		font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
		font-size: 0.88rem;
		letter-spacing: 0.06em;
	}

	.seed a:hover {
		border-color: var(--red);
		background: var(--hover);
	}

	.seed svg {
		width: 12px;
		height: 12px;
		fill: var(--red);
	}

	.none {
		color: var(--ink-soft);
	}

	.empty {
		color: var(--ink-soft);
		margin: 0.5rem 0;
	}
</style>
