import { defineConfig } from 'drizzle-kit';

// `db:generate` only needs the schema. The remote credentials are only required for
// `db:studio` against the production D1 database. Migrations are applied with wrangler
// (see the `db:migrate:*` scripts), which reads `migrations_dir` from wrangler.jsonc.
const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_DATABASE_ID, CLOUDFLARE_D1_TOKEN } = process.env;
const remote = CLOUDFLARE_ACCOUNT_ID && CLOUDFLARE_DATABASE_ID && CLOUDFLARE_D1_TOKEN;

export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle',
	dialect: 'sqlite',
	...(remote
		? {
				driver: 'd1-http',
				dbCredentials: {
					accountId: CLOUDFLARE_ACCOUNT_ID,
					databaseId: CLOUDFLARE_DATABASE_ID,
					token: CLOUDFLARE_D1_TOKEN
				}
			}
		: {}),
	verbose: true,
	strict: true
});
