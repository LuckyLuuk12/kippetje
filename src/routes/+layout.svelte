<script lang="ts">
	import '@fontsource-variable/fredoka';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { t } from '#lib/i18n/t.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();
	const m = $derived(t());
	const current = (path: string) => (page.url.pathname === path ? 'page' : undefined);
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>{m.brand}</title>
	<meta name="description" content={m.meta.description} />
</svelte:head>

<header>
	<a class="brand" href="/">
		<img src={favicon} alt="" width="34" height="34" />
		<span>{m.brand}</span>
	</a>
	<nav>
		<a href="/play" aria-current={current('/play')}>{m.nav.play}</a>
		<a href="/leaderboard" aria-current={current('/leaderboard')}>{m.nav.leaderboard}</a>
		{#if data.user}
			<span class="who">{data.user.username}</span>
			<form method="POST" action="/logout">
				<button class="link">{m.nav.logout}</button>
			</form>
		{:else}
			<a href="/login" aria-current={current('/login')}>{m.nav.login}</a>
		{/if}
		<form method="POST" action="/lang">
			<input type="hidden" name="lang" value={data.lang === 'nl' ? 'en' : 'nl'} />
			<input type="hidden" name="redirectTo" value={page.url.pathname + page.url.search} />
			<button class="lang" title={m.nav.language} aria-label={m.nav.language}>
				{m.nav.languageShort}
			</button>
		</form>
	</nav>
</header>

<main class:full={page.url.pathname === '/play'}>
	{@render children()}
</main>

<style>
	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.9rem clamp(1rem, 4vw, 2.5rem);
		height: 64px;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 0.55rem;
		font-weight: 650;
		font-size: 1.25rem;
		color: var(--ink);
		text-decoration: none;
	}

	nav {
		display: flex;
		align-items: center;
		gap: 1.2rem;
		font-weight: 500;
	}

	nav a {
		color: var(--ink);
		text-decoration: none;
		padding: 0.2em 0;
		border-bottom: 3px solid transparent;
	}

	nav a:hover,
	nav a[aria-current='page'] {
		border-color: var(--yellow);
	}

	.who {
		color: var(--ink-soft);
		padding: 0.2em 0.7em;
		border-radius: 999px;
		background: var(--highlight);
	}

	form {
		display: contents;
	}

	.link {
		font: inherit;
		background: none;
		border: none;
		padding: 0;
		color: var(--ink-soft);
		cursor: pointer;
	}

	.link:hover {
		color: var(--red);
	}

	.lang {
		font: inherit;
		font-size: 0.8rem;
		font-weight: 700;
		letter-spacing: 0.05em;
		padding: 0.3em 0.6em;
		border-radius: 8px;
		border: 2px solid var(--line);
		background: var(--paper);
		color: var(--ink-soft);
		cursor: pointer;
	}

	.lang:hover {
		color: var(--ink);
		border-color: var(--yellow);
	}

	main {
		padding: 0 clamp(1rem, 4vw, 2.5rem) 3rem;
		max-width: 1100px;
		margin: 0 auto;
	}

	main.full {
		max-width: none;
		padding: 0;
	}

	@media (max-width: 600px) {
		.brand span {
			display: none;
		}
		nav {
			gap: 0.8rem;
		}
	}
</style>
