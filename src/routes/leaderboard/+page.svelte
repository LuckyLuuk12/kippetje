<script lang="ts">
	import LeaderboardTable from '#lib/components/LeaderboardTable.svelte';
	import { DIFFICULTY_IDS } from '#lib/game/rules.ts';
	import { t } from '#lib/i18n/t.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const m = $derived(t());
</script>

<svelte:head><title>{m.nav.leaderboard} · {m.brand}</title></svelte:head>

<div class="head">
	<div>
		<h1>{m.leaderboard.title}</h1>
		<p>{m.leaderboard.sub}</p>
	</div>
	<a class="btn" href="/play?difficulty={data.difficulty}">{m.leaderboard.play}</a>
</div>

<nav class="tabs" aria-label={m.difficulty.label}>
	{#each DIFFICULTY_IDS as id (id)}
		<a
			href="?difficulty={id}"
			class={id}
			class:on={data.difficulty === id}
			aria-current={data.difficulty === id ? 'page' : undefined}
			data-sveltekit-noscroll
		>
			{m.difficulty.names[id]}
		</a>
	{/each}
</nav>

{#if data.me}
	<p class="me card">{m.leaderboard.you(data.me.rank, data.me.best, data.me.games)}</p>
{/if}

<div class="card">
	<LeaderboardTable
		entries={data.entries}
		highlight={data.user?.username}
		seedsFor={data.difficulty}
	/>
</div>

<style>
	.head {
		display: flex;
		align-items: end;
		justify-content: space-between;
		gap: 1rem;
		padding: 2rem 0 1.2rem;
	}

	.head p {
		margin: 0;
		color: var(--ink-soft);
	}

	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0 0 1rem;
	}

	.tabs a {
		padding: 0.45rem 1rem;
		border-radius: 10px;
		border: 2px solid var(--line);
		background: var(--paper);
		color: var(--ink-soft);
		font-weight: 650;
		text-decoration: none;
	}

	.tabs a:hover {
		color: var(--ink);
		background: var(--hover);
	}

	.tabs a.on {
		color: white;
		border-color: transparent;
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

	.me {
		padding: 0.9rem 1.2rem;
		margin: 0 0 1rem;
	}
</style>
