<script lang="ts">
	import { page } from '$app/state';
	import { t } from '#lib/i18n/t.svelte.ts';

	const m = $derived(t());
</script>

<svelte:head><title>{page.status} · {m.brand}</title></svelte:head>

<div class="wrap card">
	<p class="code">{page.status}</p>
	<h1>{page.status === 404 ? m.error.notFound : m.error.title}</h1>
	<a class="btn" href="/">{m.error.home}</a>
</div>

<style>
	.wrap {
		max-width: 480px;
		margin: 4rem auto;
		text-align: center;
		display: grid;
		gap: 0.5rem;
		justify-items: center;
	}

	.code {
		margin: 0;
		font-size: 3.5rem;
		font-weight: 700;
		color: var(--red);
	}
</style>
