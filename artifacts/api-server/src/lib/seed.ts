import {
  db,
  skinsTable,
  casesTable,
  caseItemsTable,
  usersTable,
  recentDropsTable,
  noveltiesTable,
} from "@workspace/db";
import { sql } from "drizzle-orm";
import { buildSkinSeeds, CASE_DEFS, BOT_NAMES, NOVELTY_DEFS, type SkinSeed } from "./seed-data";
import { logger } from "./logger";

function avatarFor(seed: string) {
  return `https://api.dicebear.com/9.x/bottts-neutral/svg?seed=${encodeURIComponent(seed)}`;
}

function rarityWeight(s: SkinSeed): number {
  // Steam-ish drop odds. Higher = more common.
  switch (s.rarity) {
    case "consumer":
      return 100;
    case "industrial":
      return 80;
    case "milspec":
      return 50;
    case "restricted":
      return 18;
    case "classified":
      return 6;
    case "covert":
      return 1.6;
    case "contraband":
      return 0.5;
    case "gold":
      return 0.26; // knives ~ 1 / 400
    default:
      return 1;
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
