<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { t } from '#lib/i18n/t.svelte.ts';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	const m = $derived(t());
	let mode = $state<'login' | 'register'>(
		page.url.searchParams.get('mode') === 'register' ? 'register' : 'login'
	);
	let pending = $state(false);
	// Keep `redirectTo` when posting, since `?/action` replaces the query string.
	const redirectTo = $derived(page.url.searchParams.get('redirectTo'));
	const action = $derived(
		`?/${mode}` + (redirectTo ? `&redirectTo=${encodeURIComponent(redirectTo)}` : '')
	);

	$effect(() => {
		if (form?.mode) mode = form.mode;
	});
</script>

<svelte:head>
	<title>{mode === 'login' ? m.auth.loginTitle : m.auth.registerTitle} · {m.brand}</title>
</svelte:head>

<div class="wrap">
	<div class="card">
		<div class="tabs" role="tablist">
			<button
				role="tab"
				aria-selected={mode === 'login'}
				class:active={mode === 'login'}
				onclick={() => (mode = 'login')}
			>
				{m.auth.loginTitle}
			</button>
			<button
				role="tab"
				aria-selected={mode === 'register'}
				class:active={mode === 'register'}
				onclick={() => (mode = 'register')}
			>
				{m.auth.registerTitle}
			</button>
		</div>

		<form
			method="POST"
			{action}
			use:enhance={() => {
				pending = true;
				return async ({ update }) => {
					await update({ reset: false });
					pending = false;
				};
			}}
		>
			<label>
				<span>{m.auth.username}</span>
				<input
					name="username"
					autocomplete="username"
					required
					minlength={mode === 'register' ? 3 : undefined}
					maxlength="20"
					pattern={mode === 'register' ? '[a-zA-Z0-9_\\-]{3,20}' : undefined}
					value={form?.username ?? ''}
				/>
				{#if mode === 'register'}<small>
						{m.auth.usernameHint}
					</small>{/if}
			</label>
			<label>
				<span>{m.auth.password}</span>
				<input
					name="password"
					type="password"
					autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
					required
					minlength={mode === 'register' ? 8 : undefined}
					maxlength="128"
				/>
				{#if mode === 'register'}<small>{m.auth.passwordHint}</small>{/if}
			</label>

			{#if form?.error && form.mode === mode}
				<p class="error" role="alert">{m.auth.errors[form.error]}</p>
			{/if}

			<button class="btn" disabled={pending}>
				{pending ? m.auth.pending : mode === 'login' ? m.auth.submitLogin : m.auth.submitRegister}
			</button>
		</form>

		<p class="guest">
			{m.auth.orGuest}
			<a href={redirectTo?.startsWith('/play') ? redirectTo : '/play'}>{m.auth.playAsGuest} →</a>
			<small>{m.auth.guestHint}</small>
		</p>
	</div>
</div>

<style>
	.guest {
		margin: 1.2rem 0 0;
		padding-top: 1rem;
		border-top: 2px dashed var(--line);
		text-align: center;
		color: var(--ink-soft);
	}

	.guest a {
		font-weight: 650;
	}

	.guest small {
		display: block;
		margin-top: 0.3rem;
		font-size: 0.82rem;
	}

	.wrap {
		display: grid;
		place-items: center;
		padding: 3rem 0;
	}

	.card {
		width: min(420px, 100%);
	}

	.tabs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		background: var(--cream);
		border-radius: 12px;
		padding: 4px;
		margin-bottom: 1.4rem;
	}

	.tabs button {
		font: inherit;
		font-weight: 600;
		border: none;
		background: none;
		padding: 0.55em;
		border-radius: 9px;
		color: var(--ink-soft);
		cursor: pointer;
	}

	.tabs button.active {
		background: var(--paper);
		color: var(--ink);
		box-shadow: 0 2px 6px rgb(0 0 0 / 0.1);
	}

	form {
		display: grid;
		gap: 1rem;
	}

	label {
		display: grid;
		gap: 0.3rem;
	}

	label span {
		font-weight: 600;
	}

	input {
		font: inherit;
		font-size: 1.05rem;
		padding: 0.65em 0.9em;
		border-radius: 12px;
		border: 2px solid var(--line);
		background: var(--field);
		color: var(--ink);
	}

	input:focus {
		outline: none;
		border-color: var(--yellow);
		box-shadow: 0 0 0 4px rgb(255 201 60 / 0.3);
	}

	small {
		color: var(--ink-soft);
	}

	.error {
		margin: 0;
		padding: 0.6em 0.9em;
		border-radius: 12px;
		background: var(--error-bg);
		color: var(--error-ink);
		font-weight: 500;
	}

	.btn {
		margin-top: 0.4rem;
	}

	.btn:disabled {
		opacity: 0.7;
		cursor: progress;
	}
</style>
