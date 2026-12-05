import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter()
		})
	],
	environments: {
		ssr: {
			// Pre-bundling Kit for SSR creates a second copy of its classes, which breaks
			// `instanceof` checks such as `fail()` results returned from form actions.
			optimizeDeps: { exclude: ['@sveltejs/kit'] }
		}
	}
});
