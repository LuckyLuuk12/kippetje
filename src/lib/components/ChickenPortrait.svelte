<script lang="ts">
	import { onMount } from 'svelte';
	import { CHICKEN_TYPES, type ChickenKind } from '#lib/game/chickens.ts';
	import { chickenPortraits, loadChickenPortraits } from '#lib/game/portraits.svelte.ts';

	let { kind, size = 56 }: { kind: ChickenKind; size?: number } = $props();
	const type = $derived(CHICKEN_TYPES[kind]);
	const src = $derived(chickenPortraits.value?.[kind]);

	onMount(loadChickenPortraits);
</script>

<span class="portrait" class:bonus={type.bonus} style:--size="{size}px" style:--c={type.swatch}>
	{#if src}
		<img {src} alt="" width={size} height={size} />
	{:else}
		<span class="blob"></span>
	{/if}
</span>

<style>
	.portrait {
		position: relative;
		flex: none;
		display: grid;
		place-items: center;
		width: var(--size);
		height: var(--size);
		border-radius: 28%;
		/* A small patch of sky, so dark chickens stay visible in both themes. */
		background: radial-gradient(circle at 50% 35%, #e4f2ff, #a9d3f5 70%, #8cc0ea);
		box-shadow:
			inset 0 -6px 10px -6px rgb(40 90 40 / 0.45),
			0 2px 6px rgb(0 0 0 / 0.15);
		overflow: hidden;
	}

	.portrait.bonus {
		outline: 2px solid #ffd23f;
		outline-offset: -2px;
		box-shadow:
			0 0 14px rgb(255 200 60 / 0.6),
			0 2px 6px rgb(0 0 0 / 0.15);
	}

	img {
		width: 100%;
		height: 100%;
		object-fit: contain;
		animation: pop 0.3s ease-out;
	}

	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0.85);
		}
	}

	.blob {
		width: 55%;
		height: 48%;
		border-radius: 55% 60% 50% 50%;
		background: radial-gradient(
			circle at 35% 30%,
			color-mix(in srgb, var(--c) 55%, white),
			var(--c)
		);
	}
</style>
