<script lang="ts">
	import { t } from '#lib/i18n/t.svelte.ts';

	const m = $derived(t());
</script>

<div class="howto">
	<ul class="keys">
		<li>
			<span class="caps">
				<kbd>A</kbd><kbd>D</kbd> <i>{m.howTo.or}</i> <kbd>←</kbd><kbd>→</kbd>
			</span>
			<span>{m.howTo.walk}</span>
		</li>
		<li>
			<span class="caps"><kbd class="wide">Space</kbd><kbd>W</kbd><kbd>↑</kbd></span>
			<span>{m.howTo.jump}</span>
		</li>
		<li>
			<span class="caps"><kbd>S</kbd><kbd>↓</kbd></span>
			<span>{m.howTo.drop}</span>
		</li>
		<li>
			<span class="caps"><kbd>Esc</kbd><kbd>M</kbd></span>
			<span>{m.controls.pause} · {m.controls.mute}</span>
		</li>
	</ul>
	<p class="pointer">{m.howTo.pointer}</p>
	<ol class="rules">
		{#each m.howTo.rules as rule, i (i)}
			<li>{rule}</li>
		{/each}
	</ol>
</div>

<style>
	.howto {
		display: grid;
		gap: 0.7rem;
		text-align: left;
	}

	.keys {
		list-style: none;
		margin: 0;
		padding: 0.7rem 0.9rem;
		display: grid;
		gap: 0.45rem;
		border-radius: 16px;
		border: 2px solid var(--line);
		background: var(--cream);
	}

	.keys li {
		display: grid;
		grid-template-columns: 10rem 1fr;
		gap: 0.8rem;
		align-items: center;
	}

	.caps {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		flex-wrap: wrap;
	}

	.caps i {
		font-style: normal;
		color: var(--ink-soft);
		font-size: 0.85rem;
		margin: 0 0.15rem;
	}

	kbd.wide {
		min-width: 3.4em;
	}

	.pointer {
		margin: 0;
		color: var(--ink-soft);
		font-size: 0.92rem;
	}

	.rules {
		margin: 0;
		padding-left: 1.3rem;
		display: grid;
		gap: 0.25rem;
		line-height: 1.38;
	}

	.rules li::marker {
		color: var(--red);
		font-weight: 700;
	}

	@media (max-width: 520px) {
		.keys li {
			grid-template-columns: 1fr;
			gap: 0.3rem;
		}
	}
</style>
