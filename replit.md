# Skinoz — CS2 Skins Gambling Site

A CSGORoll-style CS2 skins gambling site clone with case opening, case battles, and a player marketplace.

## Architecture

- **Web** (`artifacts/skinoz`) — React + Vite + Tailwind, dark neon gaming theme.
- **API** (`artifacts/api-server`) — Express + Drizzle ORM + Postgres.
- **Schema** (`lib/db/src/schema/index.ts`) — users, skins, cases, case_items,
  inventory, market_listings, battles, battle_players, battle_rounds,
  recent_drops.
- **API contract** (`lib/api-spec/openapi.yaml`) — OpenAPI 3 spec, used by Orval to
  generate typed React-Query hooks (`lib/api-client-react`) and Zod schemas
  (`lib/api-zod`).
- **Auth** — anonymous cookie-based sessions; every visitor automatically gets a
  user with 0 starting coins.
- **Seed data** — 700+ real CS2 skin definitions (with real Steam community CDN
  images via ByMykel/CSGO-API) expanded across 5 wear levels + StatTrak variants
  → 4,600+ unique skin records, 32 cases (including a free Starter Pack), 15 bot
  users, and a populated live-drops feed. Re-seeded automatically on first boot
  when the DB is empty. To force a re-seed, `TRUNCATE case_items, cases, skins
  RESTART IDENTITY CASCADE` and restart the api-server workflow.

## Routes

- `/` — Home with live drops, stats overview, top players, and case grid.
- `/novelties` — CS2 novelty items shop (stickers, music kits, pins, patches, graffiti). Category filter tabs, rarity-coloured cards, buy button deducts balance and tracks purchases in `novelty_inventory`. "My Collection" section shows owned items.
- `/cases/:caseId` — Case detail with framer-motion roulette animation, odds,
  and post-open keep/sell modal.
- `/battles` — Battle lobby (waiting + recent).
- `/battles/new` — Battle creation wizard (1v1 / 2v2 / 3v3 / 4-player; modes:
  standard, crazy, group).
- `/battles/:battleId` — Battle detail with player columns, per-round drops,
  and join button. Bots auto-fill via `fillBots: true`.
- `/market` — Browse, sort, and buy listings.
- `/inventory` — Quick-sell or list items.
- `/skins` — Browse all skins with rarity filter.
- `/profile` — User stats and recent drops.

## Notes for future work

- All API endpoints are mounted at `/api/*` and gated by `ensureUser` middleware
  in `artifacts/api-server/src/lib/session.ts` (sets `skinoz_uid` cookie).
- Drizzle schema lives in `lib/db/src/schema/index.ts`. After edits, run
  `pnpm --filter @workspace/db push` to apply.
- After editing `lib/api-spec/openapi.yaml`, run
  `pnpm --filter @workspace/api-spec codegen` to regenerate hooks + zod.
- Body schemas in OpenAPI are named `*Input` to avoid Orval naming collisions
  with response schemas; the Orval-generated names (e.g. `DepositBody`) are
  derived from operation IDs and used directly in the routes file.
