<script lang="ts">
	import Game from '#lib/components/Game.svelte';
	import { t } from '#lib/i18n/t.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const m = $derived(t());
</script>

<svelte:head><title>{m.nav.play} · {m.brand}</title></svelte:head>

<Game bests={data.bests} guest={data.guest} challenge={data.challenge} preset={data.preset} />
