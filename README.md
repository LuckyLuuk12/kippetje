# Het Kippetjes Spel

A browser game: chickens fall from the sky and you dodge them as a farmer on the ground.
Accounts and the global leaderboards (one per difficulty) are stored in Cloudflare D1.

- **SvelteKit 3** (TypeScript, Svelte 5 runes) with `@sveltejs/adapter-cloudflare` → Cloudflare Workers
- **three.js** for the 3D scene (all models are procedural, no image assets)
- **Drizzle ORM** on **Cloudflare D1**
- **bun** as package manager / script runner

## Gameplay

| Input               | Action                                |
| ------------------- | ------------------------------------- |
| `A D` / `← →`       | Walk                                  |
| `Space` / `W` / `↑` | Jump (hold for a higher jump)         |
| `S` / `↓`           | Drop faster while in the air          |
| Mouse / touch       | Follow the pointer, click/tap to jump |
| `Esc` / `P`         | Pause                                 |
| `M`                 | Sound on/off                          |

The farmer is always under the same gravity: jumping is the only way up. You score 10 points
per second survived, plus points for every chicken that gets past you. Roosters charge along the
ground after landing and sprinters dash across from far behind the field, so you have to jump over
them. Bouncers bounce a few times before they settle and can hit you on every bounce. The plofkip
explodes when it lands: a red circle on the ground shows where the blast costs you a life, and a much
larger blast wave zaps every other chicken in range (even in the air) into a skeleton, which still
scores its points. At most two plofkips are in the air at once. The Rhode Island Red (a real
breed, with a glowing heart) gives back one life when caught; it only appears while you are
missing a life, at most once every 20 seconds. The golden chicken is a bonus: catch it for +100 (scaled by difficulty, like all
points). New chicken types unlock as the run goes on
(see `src/lib/game/chickens.ts`).

## Difficulty and seeds

| Difficulty | Lives | Spawns      | Speed | Points |
| ---------- | ----- | ----------- | ----- | ------ |
| Easy       | 5     | calmer      | ×0.8  | ×0.75  |
| Normal     | 3     | –           | ×1    | ×1     |
| Hard       | 3     | busier      | ×1.2  | ×1.25  |
| Insane     | 1     | much busier | ×1.45 | ×1.6   |

Each difficulty has its own leaderboard (`/leaderboard?difficulty=hard`). The settings live in
`src/lib/game/rules.ts` and are shared with the server's score check.

Every run has a **seed**: a short code such as `K7Q2MX`. All gameplay randomness (which chicken,
where, when, bounce and run direction) comes from a PRNG seeded with the seed and the difficulty,
and spawns are scheduled on the run clock rather than per frame, so the same seed and difficulty
always drop the same chickens. Leave the seed empty for a random one. The leaderboard shows the
seed of each player's best run; clicking it opens `/play?seed=…&difficulty=…` to try the same run.

After a game you can **share** it. A saved run gives a challenge link, `/play?challenge=<runId>`: it
opens the same seed and difficulty and shows whose score to beat. Guests share a plain seed link.

**Guests** can play without an account (`/play` while logged out, or "Play as guest" on the home
and login pages). Their runs are never sent to the server, so they don't appear on any
leaderboard; their best score per difficulty is kept in the browser's `localStorage`.

## Language, theme and sound

- **Language:** Dutch for Dutch-speaking visitors, English for everyone else. An explicit choice
  (the NL/EN button, stored in a `lang` cookie) wins, then the browser's preferred language, then
  the visitor's country from Cloudflare (`request.cf.country`). Texts live in `src/lib/i18n/`;
  `nl.ts` is type-checked against `en.ts`, so a missing translation fails `bun run check`.
- **Theme:** follows `prefers-color-scheme`. Dark mode also switches the game to a night scene.
- **Sound:** all effects and the music are synthesised with the Web Audio API
  (`src/lib/game/audio.ts`), so there are no audio files. Music and effects can be toggled
  separately; the choice is saved in `localStorage`.

## Development

```sh
bun install
bun run db:migrate:local   # create the local D1 database in .wrangler/
bun run dev
```

Bindings (D1) are provided in dev through the Cloudflare adapter's platform proxy, which reads
`wrangler.jsonc`. Server code reads them with `import { env } from 'cloudflare:workers'`.

Local test account used during development: username `testkip`, password `kippetje-dev-123`
(only exists in your local `.wrangler` database).

Useful scripts:

| Script                      | What it does                                   |
| --------------------------- | ---------------------------------------------- |
| `bun run check`             | Type-check (svelte-check + wrangler types)     |
| `bun run lint`              | Prettier + ESLint                              |
| `bun run db:generate`       | Generate a new SQL migration from `schema.ts`  |
| `bun run db:migrate:local`  | Apply migrations to the local D1 database      |
| `bun run db:migrate:remote` | Apply migrations to the production D1 database |
| `bun run gen`               | Regenerate `worker-configuration.d.ts`         |
| `bun run deploy`            | Build and deploy with wrangler                 |

## Deploying to Cloudflare Workers

1. `bunx wrangler login`
2. `bunx wrangler d1 create kippetje` and paste the printed `database_id` into `wrangler.jsonc`
3. `bun run db:migrate:remote`
4. `bun run deploy`

## How it fits together

- `src/hooks.server.ts` – attaches the Drizzle client and resolves the session cookie on every request
- `src/lib/server/auth.ts` – PBKDF2 password hashing (Web Crypto) and hashed session tokens
- `src/routes/login` – log in / register form actions
- `src/routes/api/runs` – `POST` starts a run (with seed and difficulty); `POST /api/runs/:id` finishes it with a score
- `src/lib/game/` – the three.js engine, chicken and player models, scenery and scoring rules

### About cheating

The game runs in the browser, so scores can't be fully trusted. The server records when each run
starts and rejects scores that are impossible for the elapsed time and difficulty
(`src/lib/game/rules.ts`), or that score more chickens (or golden chickens) than could have spawned.
Each run can be submitted once.

The client also runs cheap checks twice a second (`src/lib/game/integrity.ts`) and sends the result
as `flags` with the run:

- **Hard flags** (`bounds`, `state`, `clock`): the farmer left the field, the lives or points are
  impossible, or game time ran ahead of real time. The server closes the run without a score.
- **Soft flags** (`devtools`, `script`, `natives`): dev tools look open, a `<script>` tag was injected,
  or browser timing functions were replaced. These are only stored in `game_run.flags` for review,
  since extensions and plain curiosity trigger them too.

Seeds would make a full server-side replay possible later, if inputs were recorded too. All of this
stops casual tampering, not a determined cheater.
