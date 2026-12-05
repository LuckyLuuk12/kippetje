// See https://svelte.dev/docs/kit/types#app.d.ts
import type { Db } from '#lib/server/db/index.ts';
import type { SessionUser } from '#lib/server/auth.ts';
import type { Lang } from '#lib/i18n/index.ts';

declare global {
	namespace App {
		interface Locals {
			db: Db;
			user: SessionUser | null;
			lang: Lang;
		}
	}
}

export {};
