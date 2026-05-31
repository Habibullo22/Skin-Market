import {
  db,
  skinsTable,
  casesTable,
  caseItemsTable,
  usersTable,
  recentDropsTable,
  noveltiesTable,
} from "@workspace/db";
import { sql, eq } from "drizzle-orm";
import { buildSkinSeeds, CASE_DEFS, BOT_NAMES, NOVELTY_DEFS, type SkinSeed } from "./seed-data";
import { logger } from "./logger";

function avatarFor(seed: string) {
  return `https://api.dicebear.com/9.x/bottts-neutral/svg?seed=${encodeURIComponent(seed)}`;
}

function rarityWeight(s: SkinSeed): number {
  // Steam-ish drop odds. Higher = more common.
  let base: number;
  switch (s.rarity) {
    case "consumer":
      base = 100;
      break;
    case "industrial":
      base = 80;
      break;
    case "milspec":
      base = 50;
      break;
    case "restricted":
      base = 18;
      break;
    case "classified":
      base = 6;
      break;
    case "covert":
      base = 1.6;
      break;
    case "contraband":
      base = 0.5;
      break;
    case "gold":
      base = 0.26; // knives ~ 1 / 400
      break;
    default:
      base = 1;
  }
  // Further reduce high-value skins so expensive items are harder to get
  if (s.price >= 10000) base *= 0.1;
  else if (s.price >= 5000) base *= 0.2;
  else if (s.price >= 2000) base *= 0.35;
  else if (s.price >= 1000) base *= 0.5;
  else if (s.price >= 500) base *= 0.65;
  return base;
}

export async function seedMissingCases() {
  // Runs on every startup — inserts any CASE_DEFS that are not yet in the DB
  const existing = await db.select({ id: casesTable.id, image: casesTable.image }).from(casesTable);
  const existingIds = new Set(existing.map((r) => r.id));
  const missing = CASE_DEFS.filter((c) => !existingIds.has(c.id));

  // Patch images/names/prices for existing cases in case they changed in seed-data
  for (const c of CASE_DEFS) {
    if (existingIds.has(c.id)) {
      const row = existing.find((r) => r.id === c.id);
      if (row && row.image !== c.image) {
        await db.update(casesTable).set({ image: c.image, name: c.name, price: c.price, tag: c.tag ?? null }).where(eq(casesTable.id, c.id));
      }
    }
  }

  if (missing.length === 0) return;

  logger.info({ count: missing.length }, "Seeding missing cases...");
  const skins = buildSkinSeeds();

  for (const c of missing) {
    await db.insert(casesTable).values({ id: c.id, name: c.name, image: c.image, price: c.price, tag: c.tag ?? null });
    const pool = skins.filter(c.filter);
    if (pool.length === 0) continue;
    const sorted = [...pool].sort((a, b) => a.price - b.price);
    const trimmed = sorted.length > 30 ? [...sorted.slice(0, 18), ...sorted.slice(-12)] : sorted;
    await db.insert(caseItemsTable).values(trimmed.map((s) => ({ caseId: c.id, skinId: s.id, weight: rarityWeight(s) })));
    logger.info({ caseId: c.id, items: trimmed.length }, "Seeded missing case");
  }
}

export async function seedIfEmpty() {
  const existing = await db.select({ c: sql<number>`count(*)` }).from(skinsTable);
  if ((existing[0]?.c ?? 0) > 0) {
    logger.info("Seed already present; skipping");
    return;
  }
  logger.info("Seeding skins, cases, bots, and drops...");

  const skins = buildSkinSeeds();
  // Insert in batches to keep payload under any limits.
  const BATCH = 200;
  for (let i = 0; i < skins.length; i += BATCH) {
    const slice = skins.slice(i, i + BATCH);
    await db.insert(skinsTable).values(
      slice.map((s) => ({
        id: s.id,
        name: s.name,
        weapon: s.weapon,
        rarity: s.rarity,
        wear: s.wear,
        image: s.image,
        price: s.price,
        collection: s.collection,
        statTrak: s.statTrak,
      })),
    );
  }
  logger.info({ count: skins.length }, "Inserted skins");

  // Insert cases + case items
  for (const c of CASE_DEFS) {
    await db.insert(casesTable).values({
      id: c.id,
      name: c.name,
      image: c.image,
      price: c.price,
      tag: c.tag ?? null,
    });
    const pool = skins.filter(c.filter);
    if (pool.length === 0) continue;
    // Cap pool to keep cases cohesive
    const sorted = [...pool].sort((a, b) => a.price - b.price);
    const trimmed =
      sorted.length > 30
        ? [
            ...sorted.slice(0, 18),
            ...sorted.slice(-12),
          ]
        : sorted;
    await db.insert(caseItemsTable).values(
      trimmed.map((s) => ({
        caseId: c.id,
        skinId: s.id,
        weight: rarityWeight(s),
      })),
    );
  }
  logger.info({ count: CASE_DEFS.length }, "Inserted cases");

  // Bots
  const botRows = BOT_NAMES.map((n) => ({
    username: n,
    avatar: avatarFor(n),
    balance: 50000,
    totalWinnings: Math.floor(Math.random() * 50000) + 5000,
    isBot: true,
  }));
  const insertedBots = await db.insert(usersTable).values(botRows).returning();
  logger.info({ count: insertedBots.length }, "Inserted bots");

  // Initial recent drops feed
  const dropPool = skins.filter((s) => s.price >= 30 && s.price <= 4000);
  const drops = [];
  for (let i = 0; i < 28; i++) {
    const bot = insertedBots[Math.floor(Math.random() * insertedBots.length)];
    const skin = dropPool[Math.floor(Math.random() * dropPool.length)];
    drops.push({
      userId: bot.id,
      username: bot.username,
      avatar: bot.avatar,
      skinId: skin.id,
      droppedAt: new Date(Date.now() - i * 1000 * 60 * (1 + Math.random() * 4)),
    });
  }
  await db.insert(recentDropsTable).values(drops);

  // Novelties
  if (NOVELTY_DEFS.length > 0) {
    await db.insert(noveltiesTable).values(NOVELTY_DEFS);
    logger.info({ count: NOVELTY_DEFS.length }, "Inserted novelties");
  }

  logger.info("Seed complete");
}
