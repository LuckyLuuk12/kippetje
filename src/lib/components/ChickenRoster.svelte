<script lang="ts">
	import { CHICKEN_TYPES } from '#lib/game/chickens.ts';
	import { t } from '#lib/i18n/t.svelte.ts';
	import ChickenPortrait from './ChickenPortrait.svelte';

	let { compact = false }: { compact?: boolean } = $props();
	const m = $derived(t());
	const types = Object.values(CHICKEN_TYPES).sort((a, b) => a.unlockAt - b.unlockAt);
</script>

<ul class:compact>
	{#each types as c (c.kind)}
		<li class:bonus={c.bonus}>
			<ChickenPortrait kind={c.kind} size={compact ? 36 : 52} />
			<div>
				<strong>{m.chickens[c.kind].name}</strong>
				<span class="meta">{c.bonus ? m.bonus : `+${c.points}`}</span>
				{#if !compact}<p>{m.chickens[c.kind].blurb}</p>{/if}
			</div>
		</li>
	{/each}
</ul>

<style>
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
		gap: 0.75rem;
	}

	ul.compact {
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 0.4rem 0.9rem;
	}

	li {
		display: flex;
		gap: 0.8rem;
		align-items: center;
	}

	.compact li {
		align-items: center;
	}

	strong {
		font-weight: 600;
	}

	.meta {
		margin-left: 0.3em;
		font-size: 0.8em;
		font-weight: 600;
		color: var(--green);
	}

	.bonus .meta {
		color: var(--gold-ink);
	}

	p {
		margin: 0.15rem 0 0;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}
</style>
