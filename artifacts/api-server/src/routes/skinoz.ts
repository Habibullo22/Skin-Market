import { Router, type IRouter } from "express";
import { eq, and, desc, sql, ilike, or, gte, lte, asc, inArray } from "drizzle-orm";
import {
  db,
  usersTable,
  skinsTable,
  casesTable,
  caseItemsTable,
  inventoryTable,
  marketListingsTable,
  battlesTable,
  battlePlayersTable,
  battleRoundsTable,
  recentDropsTable,
  noveltiesTable,
  noveltyInventoryTable,
  withdrawalRequestsTable,
  depositRequestsTable,
  type Skin,
  type Case,
} from "@workspace/db";
import {
  GetMeResponse,
  DepositBody,
  ListSkinsResponse,
  ListCasesResponse,
  GetCaseResponse,
  OpenCaseResponse,
  ListBattlesResponse,
  CreateBattleBody,
  GetBattleResponse,
  JoinBattleBody,
  ListMarketResponse,
  CreateListingBody,
  GetInventoryResponse,
  GetStatsOverviewResponse,
  GetRecentDropsResponse,
  GetTopPlayersResponse,
  RegisterBody,
  LoginBody,
  UpgradeItemBody,
  AdminUpdateUserBody,
  AdminUpdateCaseBody,
  ListNoveltiesQueryParams,
  BuyNoveltyParams,
  WithdrawItemParams,
  WithdrawItemBody,
  BuySkinParams,
  AdminListWithdrawalsQueryParams,
  AdminUpdateWithdrawalParams,
  AdminUpdateWithdrawalBody,
  CreateDepositRequestBody,
  AdminListDepositsQueryParams,
  AdminUpdateDepositParams,
  AdminUpdateDepositBody,
} from "@workspace/api-zod";
import bcrypt from "bcryptjs";
import {
  requireAuth,
  requireAdmin,
  setSessionCookie,
  clearSessionCookie,
  avatarForSeed,
} from "../lib/session";

const router: IRouter = Router();

// ── Bot auto-fill timer ───────────────────────────────────────────────────────
const BOT_POOL = [
  "alex_97", "mikeR", "tomski", "darkjay", "lena_k", "stefan_p", "julia_m",
  "marco_v", "nina_s", "chris_w", "peter_b", "sarah_l", "david_n", "emma_t",
  "lucas_h", "anna_r", "james_f", "lisa_g", "ryan_c", "mia_d", "oliver_x",
  "chloe_j", "ethan_q", "zoe_b", "noah_z", "ava_p", "liam_y", "ella_s",
  "mason_r", "grace_v", "logan_k", "harper_m", "aiden_t", "lily_w",
  "scarlett_c", "carter_b", "aria_l", "wyatt_n", "layla_h", "grayson_d",
  "nora_x", "jayden_r", "riley_g", "luke_q", "zoey_j", "henry_p", "stella_z",
  "eli_y", "violet_s", "owen_k", "aurora_v", "leo_m", "penelope_t", "daniel_f",
];

function botNameForSlot(battleId: string, slot: number): string {
  // Deterministic but not obviously a bot
  let hash = 0;
  const key = `${battleId}-${slot}`;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return BOT_POOL[hash % BOT_POOL.length];
}

const battleTimers = new Map<string, ReturnType<typeof setTimeout>>();

async function autoFillAndStartBattle(battleId: string) {
  const [b] = await db.select().from(battlesTable).where(eq(battlesTable.id, battleId)).limit(1);
  if (!b || b.status !== "waiting") return;

  const players = await db
    .select()
    .from(battlePlayersTable)
    .where(eq(battlePlayersTable.battleId, battleId));
  if (players.length >= b.playerCount) return;

  const taken = new Set(players.map((p) => p.slot));
  for (let s = 0; s < b.playerCount; s++) {
    if (!taken.has(s)) {
      const bName = botNameForSlot(battleId, s);
      await db.insert(battlePlayersTable).values({
        battleId,
        slot: s,
        isBot: true,
        botName: bName,
      });
    }
  }
  await db.update(battlesTable).set({ status: "in_progress" }).where(eq(battlesTable.id, battleId));
  await startBattle(battleId);
}

function scheduleAutoFill(battleId: string) {
  const existing = battleTimers.get(battleId);
  if (existing) clearTimeout(existing);
  const t = setTimeout(async () => {
    battleTimers.delete(battleId);
    try { await autoFillAndStartBattle(battleId); } catch { /* ignore - battle may have started */ }
  }, 7000);
  battleTimers.set(battleId, t);
}

function userToDto(u: typeof usersTable.$inferSelect) {
  return {
    id: u.id,
    username: u.username,
    avatar: u.avatar,
    balance: Number(u.balance),
    totalWinnings: Number(u.totalWinnings),
    isAdmin: u.isAdmin,
    isBanned: u.isBanned,
    createdAt: u.createdAt.toISOString(),
  };
}

function skinToDto(s: typeof skinsTable.$inferSelect) {
  return {
    id: s.id,
    name: s.name,
    weapon: s.weapon,
    rarity: s.rarity as
      | "consumer"
      | "industrial"
      | "milspec"
      | "restricted"
      | "classified"
      | "covert"
      | "contraband"
      | "gold",
    wear: s.wear as "FN" | "MW" | "FT" | "WW" | "BS",
    image: s.image,
    price: Number(s.price),
    collection: s.collection,
    statTrak: s.statTrak,
  };
}

function caseToDto(c: typeof casesTable.$inferSelect, itemCount: number, highestValue: number) {
  return {
    id: c.id,
    name: c.name,
    image: c.image,
    price: Number(c.price),
    itemCount,
    highestValue,
    tag: c.tag ?? undefined,
  };
}

// --- AUTH ---

const RANDOM_AVATAR_SEEDS = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot"];

router.post("/auth/register", async (req, res) => {
  const body = RegisterBody.parse(req.body);
  const username = body.username.trim();
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
    res.status(400).json({ error: "Username must be 3-20 chars (letters, numbers, underscore)" });
    return;
  }
  const existing = await db.select().from(usersTable).where(eq(usersTable.username, username)).limit(1);
  if (existing.length > 0) {
    res.status(400).json({ error: "Username already taken" });
    return;
  }
  const passwordHash = await bcrypt.hash(body.password, 10);
  // First user with no existing admin becomes admin (also "admin" username always)
  const existingAdminCount = await db
    .select({ c: sql<number>`count(*)` })
    .from(usersTable)
    .where(eq(usersTable.isAdmin, true));
  const isFirstUser =
    Number(existingAdminCount[0]?.c ?? 0) === 0 || username.toLowerCase() === "admin";
  const [created] = await db
    .insert(usersTable)
    .values({
      username,
      passwordHash,
      avatar: avatarForSeed(username),
      balance: 0,
      totalWinnings: 0,
      isBot: false,
      isAdmin: isFirstUser,
    })
    .returning();
  setSessionCookie(res, created.id);
  res.json(GetMeResponse.parse(userToDto(created)));
});

router.post("/auth/login", async (req, res) => {
  const body = LoginBody.parse(req.body);
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.username, body.username.trim()))
    .limit(1);
  if (!user || !user.passwordHash) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }
  const ok = await bcrypt.compare(body.password, user.passwordHash);
  if (!ok) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }
  if (user.isBanned) {
    res.status(403).json({ error: "Account banned" });
    return;
  }
  setSessionCookie(res, user.id);
  res.json(userToDto(user));
});

router.post("/auth/logout", (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

// All routes below require authentication
router.use(requireAuth);

// --- USER ---

router.get("/me", async (req, res) => {
  const [u] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId)).limit(1);
  if (!u) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(GetMeResponse.parse(userToDto(u)));
});

router.post("/me/deposit", async (req, res) => {
  const body = DepositBody.parse(req.body);
  const [updated] = await db
    .update(usersTable)
    .set({ balance: sql`${usersTable.balance} + ${body.amount}` })
    .where(eq(usersTable.id, req.userId))
    .returning();
  res.json(userToDto(updated));
});

// --- SKINS ---

router.get("/skins", async (req, res) => {
  const q = (req.query.q as string | undefined)?.trim();
  const rarity = req.query.rarity as string | undefined;
  const weapon = req.query.weapon as string | undefined;
  const limit = Math.min(200, Number(req.query.limit ?? 48));
  const offset = Math.max(0, Number(req.query.offset ?? 0));

  const wheres = [] as any[];
  if (q) {
    wheres.push(or(ilike(skinsTable.name, `%${q}%`), ilike(skinsTable.weapon, `%${q}%`)));
  }
  if (rarity) wheres.push(eq(skinsTable.rarity, rarity));
  if (weapon) wheres.push(eq(skinsTable.weapon, weapon));
  const where = wheres.length > 0 ? and(...wheres) : undefined;

  const [items, totalRow] = await Promise.all([
    db
      .select()
      .from(skinsTable)
      .where(where as any)
      .orderBy(desc(skinsTable.price))
      .limit(limit)
      .offset(offset),
    db.select({ c: sql<number>`count(*)` }).from(skinsTable).where(where as any),
  ]);
  res.json(
    ListSkinsResponse.parse({
      items: items.map(skinToDto),
      total: Number(totalRow[0]?.c ?? 0),
    }),
  );
});

// --- CASES ---

async function caseSummary(c: Case) {
  const items = await db
    .select({ price: skinsTable.price })
    .from(caseItemsTable)
    .innerJoin(skinsTable, eq(skinsTable.id, caseItemsTable.skinId))
    .where(eq(caseItemsTable.caseId, c.id));
  const itemCount = items.length;
  const highestValue = items.reduce((m, i) => Math.max(m, Number(i.price)), 0);
  return caseToDto(c, itemCount, highestValue);
}

router.get("/cases", async (_req, res) => {
  const cases = await db.select().from(casesTable).orderBy(asc(casesTable.price));
  const summaries = await Promise.all(cases.map(caseSummary));
  res.json(ListCasesResponse.parse(summaries));
});

router.get("/cases/:caseId", async (req, res) => {
  const caseId = req.params.caseId;
  const [c] = await db.select().from(casesTable).where(eq(casesTable.id, caseId)).limit(1);
  if (!c) {
    res.status(404).json({ error: "Case not found" });
    return;
  }
  const rows = await db
    .select({ skin: skinsTable, weight: caseItemsTable.weight })
    .from(caseItemsTable)
    .innerJoin(skinsTable, eq(skinsTable.id, caseItemsTable.skinId))
    .where(eq(caseItemsTable.caseId, caseId));

  const totalWeight = rows.reduce((s, r) => s + Number(r.weight), 0);
  const itemCount = rows.length;
  const highestValue = rows.reduce((m, r) => Math.max(m, Number(r.skin.price)), 0);

  res.json(
    GetCaseResponse.parse({
      ...caseToDto(c, itemCount, highestValue),
      items: rows
        .map((r) => ({
          skin: skinToDto(r.skin),
          odds: Number(r.weight) / totalWeight,
        }))
        .sort((a, b) => b.skin.price - a.skin.price),
    }),
  );
});

function pickWeighted<T>(items: T[], weightOf: (t: T) => number): T {
  const total = items.reduce((s, i) => s + weightOf(i), 0);
  let r = Math.random() * total;
  for (const item of items) {
    r -= weightOf(item);
    if (r <= 0) return item;
  }
  return items[items.length - 1];
}

async function pickFromCase(
  caseId: string,
): Promise<{ skin: typeof skinsTable.$inferSelect; pool: typeof skinsTable.$inferSelect[] }> {
  const rows = await db
    .select({ skin: skinsTable, weight: caseItemsTable.weight })
    .from(caseItemsTable)
    .innerJoin(skinsTable, eq(skinsTable.id, caseItemsTable.skinId))
    .where(eq(caseItemsTable.caseId, caseId));
  const winner = pickWeighted(rows, (r) => Number(r.weight)).skin;
  return { skin: winner, pool: rows.map((r) => r.skin) };
}

function buildRollSequence(
  pool: typeof skinsTable.$inferSelect[],
  winner: typeof skinsTable.$inferSelect,
  length = 80,
) {
  const seq: typeof skinsTable.$inferSelect[] = [];
  for (let i = 0; i < length; i++) {
    seq.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  // Place winner at a deterministic late position (gives a long spin and consistent client landing)
  const winnerIndex = length - 8;
  seq[winnerIndex] = winner;
  return { seq, winnerIndex };
}

router.post("/cases/:caseId/open", async (req, res) => {
  const caseId = req.params.caseId;
  const [c] = await db.select().from(casesTable).where(eq(casesTable.id, caseId)).limit(1);
  if (!c) {
    res.status(404).json({ error: "Case not found" });
    return;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId)).limit(1);
  if (Number(user.balance) < Number(c.price)) {
    res.status(400).json({ error: "Insufficient balance" });
    return;
  }
  const { skin, pool } = await pickFromCase(caseId);
  const newBalance = Number(user.balance) - Number(c.price);
  const winnings = Math.max(0, Number(skin.price) - Number(c.price));
  await db
    .update(usersTable)
    .set({
      balance: newBalance,
      totalWinnings: sql`${usersTable.totalWinnings} + ${winnings}`,
    })
    .where(eq(usersTable.id, req.userId));
  const [invRow] = await db
    .insert(inventoryTable)
    .values({
      userId: req.userId,
      skinId: skin.id,
      source: "case",
    })
    .returning();
  // Live drops: log rare wins
  if (Number(skin.price) >= 25) {
    await db.insert(recentDropsTable).values({
      userId: user.id,
      username: user.username,
      avatar: user.avatar,
      skinId: skin.id,
    });
  }

  const { seq, winnerIndex } = buildRollSequence(pool, skin);
  res.json(
    OpenCaseResponse.parse({
      skin: skinToDto(skin),
      newBalance,
      inventoryItemId: invRow.id,
      rollSequence: seq.map(skinToDto),
      winnerIndex,
    }),
  );
});

// --- INVENTORY ---

router.get("/inventory", async (req, res) => {
  const rows = await db
    .select({
      inv: inventoryTable,
      skin: skinsTable,
      listing: marketListingsTable,
    })
    .from(inventoryTable)
    .innerJoin(skinsTable, eq(skinsTable.id, inventoryTable.skinId))
    .leftJoin(
      marketListingsTable,
      and(
        eq(marketListingsTable.inventoryItemId, inventoryTable.id),
        eq(marketListingsTable.status, "active"),
      ),
    )
    .where(eq(inventoryTable.userId, req.userId))
    .orderBy(desc(inventoryTable.acquiredAt));

  res.json(
    GetInventoryResponse.parse(
      rows.map((r) => ({
        id: r.inv.id,
        acquiredAt: r.inv.acquiredAt.toISOString(),
        source: r.inv.source as "case" | "battle" | "market" | "deposit",
        listed: !!r.listing,
        listingPrice: r.listing ? Number(r.listing.price) : undefined,
        skin: skinToDto(r.skin),
      })),
    ),
  );
});

router.post("/inventory/:itemId/sell", async (req, res) => {
  const itemId = req.params.itemId;
  const [item] = await db
    .select({ inv: inventoryTable, skin: skinsTable })
    .from(inventoryTable)
    .innerJoin(skinsTable, eq(skinsTable.id, inventoryTable.skinId))
    .where(and(eq(inventoryTable.id, itemId), eq(inventoryTable.userId, req.userId)))
    .limit(1);
  if (!item) {
    res.status(404).json({ error: "Item not found" });
    return;
  }
  // Cancel listing if any
  await db
    .update(marketListingsTable)
    .set({ status: "cancelled" })
    .where(
      and(
        eq(marketListingsTable.inventoryItemId, itemId),
        eq(marketListingsTable.status, "active"),
      ),
    );
  await db.delete(inventoryTable).where(eq(inventoryTable.id, itemId));
  const sellPrice = Number(item.skin.price) * 0.85; // small spread
  const [updated] = await db
    .update(usersTable)
    .set({ balance: sql`${usersTable.balance} + ${sellPrice}` })
    .where(eq(usersTable.id, req.userId))
    .returning();
  res.json(userToDto(updated));
});

// --- MARKET ---

router.get("/market", async (req, res) => {
  const q = (req.query.q as string | undefined)?.trim();
  const rarity = req.query.rarity as string | undefined;
  const minPrice = req.query.minPrice ? Number(req.query.minPrice) : undefined;
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : undefined;
  const sort = (req.query.sort as string | undefined) ?? "newest";
  const limit = Math.min(200, Number(req.query.limit ?? 48));
  const offset = Math.max(0, Number(req.query.offset ?? 0));

  const wheres: any[] = [eq(marketListingsTable.status, "active")];
  if (q) wheres.push(or(ilike(skinsTable.name, `%${q}%`), ilike(skinsTable.weapon, `%${q}%`)));
  if (rarity) wheres.push(eq(skinsTable.rarity, rarity));
  if (minPrice !== undefined) wheres.push(gte(marketListingsTable.price, minPrice));
  if (maxPrice !== undefined) wheres.push(lte(marketListingsTable.price, maxPrice));

  let orderBy: any;
  if (sort === "price_asc") orderBy = asc(marketListingsTable.price);
  else if (sort === "price_desc") orderBy = desc(marketListingsTable.price);
  else orderBy = desc(marketListingsTable.listedAt);

  const baseQuery = db
    .select({
      listing: marketListingsTable,
      seller: usersTable,
      skin: skinsTable,
    })
    .from(marketListingsTable)
    .innerJoin(usersTable, eq(usersTable.id, marketListingsTable.sellerId))
    .innerJoin(inventoryTable, eq(inventoryTable.id, marketListingsTable.inventoryItemId))
    .innerJoin(skinsTable, eq(skinsTable.id, inventoryTable.skinId))
    .where(and(...wheres));

  const items = await baseQuery.orderBy(orderBy).limit(limit).offset(offset);

  const totalRows = await db
    .select({ c: sql<number>`count(*)` })
    .from(marketListingsTable)
    .innerJoin(inventoryTable, eq(inventoryTable.id, marketListingsTable.inventoryItemId))
    .innerJoin(skinsTable, eq(skinsTable.id, inventoryTable.skinId))
    .where(and(...wheres));

  res.json(
    ListMarketResponse.parse({
      items: items.map((r) => ({
        id: r.listing.id,
        price: Number(r.listing.price),
        listedAt: r.listing.listedAt.toISOString(),
        sellerName: r.seller.username,
        sellerAvatar: r.seller.avatar,
        skin: skinToDto(r.skin),
      })),
      total: Number(totalRows[0]?.c ?? 0),
    }),
  );
});

router.post("/market", async (req, res) => {
  const body = CreateListingBody.parse(req.body);
  const [item] = await db
    .select({ inv: inventoryTable, skin: skinsTable })
    .from(inventoryTable)
    .innerJoin(skinsTable, eq(skinsTable.id, inventoryTable.skinId))
    .where(and(eq(inventoryTable.id, body.inventoryItemId), eq(inventoryTable.userId, req.userId)))
    .limit(1);
  if (!item) {
    res.status(404).json({ error: "Inventory item not found" });
    return;
  }
  // Avoid duplicate active listings
  const existing = await db
    .select()
    .from(marketListingsTable)
    .where(
      and(
        eq(marketListingsTable.inventoryItemId, body.inventoryItemId),
        eq(marketListingsTable.status, "active"),
      ),
    );
  if (existing.length > 0) {
    res.status(400).json({ error: "Item is already listed" });
    return;
  }
  const [listing] = await db
    .insert(marketListingsTable)
    .values({
      inventoryItemId: body.inventoryItemId,
      sellerId: req.userId,
      price: body.price,
    })
    .returning();
  const [me] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId)).limit(1);
  res.json({
    id: listing.id,
    price: Number(listing.price),
    listedAt: listing.listedAt.toISOString(),
    sellerName: me.username,
    sellerAvatar: me.avatar,
    skin: skinToDto(item.skin),
  });
});

router.delete("/market/:listingId", async (req, res) => {
  const listingId = req.params.listingId;
  const [listing] = await db
    .select()
    .from(marketListingsTable)
    .where(and(eq(marketListingsTable.id, listingId), eq(marketListingsTable.sellerId, req.userId)))
    .limit(1);
  if (!listing) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }
  await db
    .update(marketListingsTable)
    .set({ status: "cancelled" })
    .where(eq(marketListingsTable.id, listingId));
  res.json({ ok: true });
});

router.post("/market/:listingId/buy", async (req, res) => {
  const listingId = req.params.listingId;
  const [row] = await db
    .select({
      listing: marketListingsTable,
      inv: inventoryTable,
      skin: skinsTable,
      seller: usersTable,
    })
    .from(marketListingsTable)
    .innerJoin(inventoryTable, eq(inventoryTable.id, marketListingsTable.inventoryItemId))
    .innerJoin(skinsTable, eq(skinsTable.id, inventoryTable.skinId))
    .innerJoin(usersTable, eq(usersTable.id, marketListingsTable.sellerId))
    .where(and(eq(marketListingsTable.id, listingId), eq(marketListingsTable.status, "active")))
    .limit(1);
  if (!row) {
    res.status(404).json({ error: "Listing not found" });
    return;
  }
  if (row.listing.sellerId === req.userId) {
    res.status(400).json({ error: "You cannot buy your own listing" });
    return;
  }
  const [buyer] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId)).limit(1);
  if (Number(buyer.balance) < Number(row.listing.price)) {
    res.status(400).json({ error: "Insufficient balance" });
    return;
  }
  // Transfer skin
  await db.update(inventoryTable).set({ userId: req.userId, source: "market" }).where(eq(inventoryTable.id, row.inv.id));
  await db.update(marketListingsTable).set({ status: "sold" }).where(eq(marketListingsTable.id, listingId));
  // Pay seller, charge buyer
  await db.update(usersTable).set({ balance: sql`${usersTable.balance} + ${row.listing.price}` }).where(eq(usersTable.id, row.listing.sellerId));
  const [updatedBuyer] = await db
    .update(usersTable)
    .set({ balance: sql`${usersTable.balance} - ${row.listing.price}` })
    .where(eq(usersTable.id, req.userId))
    .returning();
  res.json(userToDto(updatedBuyer));
});

// --- BATTLES ---

async function buildBattleSummary(b: typeof battlesTable.$inferSelect) {
  const players = await db
    .select({ p: battlePlayersTable, u: usersTable })
    .from(battlePlayersTable)
    .leftJoin(usersTable, eq(usersTable.id, battlePlayersTable.userId))
    .where(eq(battlePlayersTable.battleId, b.id))
    .orderBy(asc(battlePlayersTable.slot));
  const caseIds = (b.caseIds as string[]) ?? [];
  const allCases = caseIds.length
    ? await db.select().from(casesTable).where(inArray(casesTable.id, caseIds))
    : [];
  // Preserve ordering with duplicates
  const caseMap = new Map(allCases.map((c) => [c.id, c]));
  const orderedCases = caseIds.map((id) => caseMap.get(id)).filter(Boolean) as Case[];
  const caseSummaries = await Promise.all(orderedCases.map(caseSummary));

  // Aggregate won skins per slot from rounds
  const rounds = await db
    .select({ r: battleRoundsTable, s: skinsTable })
    .from(battleRoundsTable)
    .innerJoin(skinsTable, eq(skinsTable.id, battleRoundsTable.skinId))
    .where(eq(battleRoundsTable.battleId, b.id))
    .orderBy(asc(battleRoundsTable.roundIndex), asc(battleRoundsTable.slot));
  const wonBySlot = new Map<number, typeof skinsTable.$inferSelect[]>();
  for (const row of rounds) {
    const arr = wonBySlot.get(row.r.slot) ?? [];
    arr.push(row.s);
    wonBySlot.set(row.r.slot, arr);
  }

  return {
    id: b.id,
    status: b.status as "waiting" | "in_progress" | "completed",
    mode: b.mode as "standard" | "crazy" | "group",
    playerCount: b.playerCount,
    players: players.map((p) => ({
      slot: p.p.slot,
      isBot: p.p.isBot,
      totalValue: Number(p.p.totalValue),
      user: p.u
        ? userToDto(p.u)
        : {
            id: `bot-${b.id}-${p.p.slot}`,
            username: p.p.botName ?? botNameForSlot(b.id, p.p.slot),
            avatar: avatarForSeed(`bot-${b.id}-${p.p.slot}`),
            balance: 0,
            totalWinnings: 0,
            createdAt: b.createdAt.toISOString(),
          },
      wonSkins: (wonBySlot.get(p.p.slot) ?? []).map(skinToDto),
    })),
    cases: caseSummaries,
    totalCost: Number(b.totalCost),
    winnerSlot: b.winnerSlot ?? undefined,
    createdAt: b.createdAt.toISOString(),
    rounds: (() => {
      const byRound = new Map<number, { roundIndex: number; drops: { slot: number; skin: ReturnType<typeof skinToDto> }[] }>();
      for (const r of rounds) {
        const ri = r.r.roundIndex;
        if (!byRound.has(ri)) byRound.set(ri, { roundIndex: ri, drops: [] });
        byRound.get(ri)!.drops.push({ slot: r.r.slot, skin: skinToDto(r.s) });
      }
      return Array.from(byRound.values());
    })(),
  };
}

router.get("/battles", async (req, res) => {
  const status = req.query.status as string | undefined;
  const where = status ? eq(battlesTable.status, status) : undefined;
  const battles = await db
    .select()
    .from(battlesTable)
    .where(where as any)
    .orderBy(desc(battlesTable.createdAt))
    .limit(50);
  const summaries = await Promise.all(battles.map(buildBattleSummary));
  // Strip rounds for list shape (not in Battle schema)
  res.json(
    ListBattlesResponse.parse(
      summaries.map(({ rounds, ...rest }) => rest),
    ),
  );
});

router.post("/battles", async (req, res) => {
  const body = CreateBattleBody.parse(req.body);
  if (body.caseIds.length === 0) {
    res.status(400).json({ error: "Need at least one case" });
    return;
  }
  // Validate cases exist
  const cases = await db.select().from(casesTable).where(inArray(casesTable.id, body.caseIds));
  if (cases.length === 0) {
    res.status(400).json({ error: "Invalid cases" });
    return;
  }
  const caseMap = new Map(cases.map((c) => [c.id, c]));
  const totalCost = body.caseIds.reduce((s, id) => s + Number(caseMap.get(id)?.price ?? 0), 0);

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId)).limit(1);
  if (Number(user.balance) < totalCost) {
    res.status(400).json({ error: "Insufficient balance" });
    return;
  }
  await db
    .update(usersTable)
    .set({ balance: sql`${usersTable.balance} - ${totalCost}` })
    .where(eq(usersTable.id, req.userId));

  const [battle] = await db
    .insert(battlesTable)
    .values({
      status: "waiting",
      mode: body.mode,
      playerCount: body.playerCount,
      totalCost,
      caseIds: body.caseIds,
    })
    .returning();
  await db.insert(battlePlayersTable).values({
    battleId: battle.id,
    slot: 0,
    userId: req.userId,
    isBot: false,
  });
  // Schedule auto-fill with bots after 7 seconds if players haven't joined
  if (battle.playerCount > 1) {
    scheduleAutoFill(battle.id);
  }
  const summary = await buildBattleSummary(battle);
  // Strip rounds for Battle list-shape response
  const { rounds: _r, ...battleDto } = summary;
  res.json(battleDto);
});

router.get("/battles/:battleId", async (req, res) => {
  const battleId = req.params.battleId;
  const [b] = await db.select().from(battlesTable).where(eq(battlesTable.id, battleId)).limit(1);
  if (!b) {
    res.status(404).json({ error: "Battle not found" });
    return;
  }
  const summary = await buildBattleSummary(b);
  res.json(GetBattleResponse.parse(summary));
});

async function startBattle(battleId: string) {
  const [b] = await db.select().from(battlesTable).where(eq(battlesTable.id, battleId)).limit(1);
  if (!b || b.status !== "waiting") return;
  const players = await db
    .select()
    .from(battlePlayersTable)
    .where(eq(battlePlayersTable.battleId, battleId))
    .orderBy(asc(battlePlayersTable.slot));
  if (players.length < b.playerCount) return;

  const caseIds = b.caseIds as string[];
  const totals = new Map<number, number>();
  for (const p of players) totals.set(p.slot, 0);

  // For the human player, we award skins to inventory.
  const humanPlayer = players.find((p) => !p.isBot && p.userId);

  for (let roundIndex = 0; roundIndex < caseIds.length; roundIndex++) {
    const caseId = caseIds[roundIndex];
    for (const p of players) {
      const { skin } = await pickFromCase(caseId);
      await db.insert(battleRoundsTable).values({
        battleId,
        roundIndex,
        slot: p.slot,
        skinId: skin.id,
      });
      totals.set(p.slot, (totals.get(p.slot) ?? 0) + Number(skin.price));
      if (humanPlayer && p.id === humanPlayer.id) {
        await db.insert(inventoryTable).values({
          userId: p.userId!,
          skinId: skin.id,
          source: "battle",
        });
      }
    }
  }
  // Update player totals
  for (const p of players) {
    await db
      .update(battlePlayersTable)
      .set({ totalValue: totals.get(p.slot) ?? 0 })
      .where(eq(battlePlayersTable.id, p.id));
  }
  // Determine winner
  let winnerSlot: number;
  const slots = [...totals.entries()];
  if (b.mode === "crazy") {
    slots.sort((a, b2) => a[1] - b2[1]);
  } else {
    slots.sort((a, b2) => b2[1] - a[1]);
  }
  winnerSlot = slots[0][0];

  await db
    .update(battlesTable)
    .set({ status: "completed", winnerSlot })
    .where(eq(battlesTable.id, battleId));

  // If human won, credit winnings (totalCost is already paid by creator; bots are free)
  if (humanPlayer && humanPlayer.slot === winnerSlot) {
    const winValue = totals.get(winnerSlot) ?? 0;
    await db
      .update(usersTable)
      .set({ totalWinnings: sql`${usersTable.totalWinnings} + ${winValue}` })
      .where(eq(usersTable.id, humanPlayer.userId!));
  }
}

router.post("/battles/:battleId/join", async (req, res) => {
  const battleId = req.params.battleId;
  const body = JoinBattleBody.parse(req.body ?? {});
  const [b] = await db.select().from(battlesTable).where(eq(battlesTable.id, battleId)).limit(1);
  if (!b) {
    res.status(404).json({ error: "Battle not found" });
    return;
  }
  if (b.status !== "waiting") {
    res.status(400).json({ error: "Battle already started" });
    return;
  }
  const players = await db
    .select()
    .from(battlePlayersTable)
    .where(eq(battlePlayersTable.battleId, battleId))
    .orderBy(asc(battlePlayersTable.slot));
  const slotsTaken = new Set(players.map((p) => p.slot));
  const meAlreadyIn = players.some((p) => p.userId === req.userId);

  // Add the human if room and not already in
  if (!meAlreadyIn && players.length < b.playerCount && !body.fillBots) {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId)).limit(1);
    if (Number(user.balance) < Number(b.totalCost)) {
      res.status(400).json({ error: "Insufficient balance" });
      return;
    }
    // Joining costs the same as creating
    await db
      .update(usersTable)
      .set({ balance: sql`${usersTable.balance} - ${b.totalCost}` })
      .where(eq(usersTable.id, req.userId));
    let nextSlot = 0;
    while (slotsTaken.has(nextSlot)) nextSlot++;
    await db.insert(battlePlayersTable).values({
      battleId,
      slot: nextSlot,
      userId: req.userId,
      isBot: false,
    });
  }

  // Optionally fill remaining slots with bots immediately
  if (body.fillBots) {
    battleTimers.delete(battleId); // cancel any pending auto-fill
    const refreshed = await db
      .select()
      .from(battlePlayersTable)
      .where(eq(battlePlayersTable.battleId, battleId));
    const taken = new Set(refreshed.map((p) => p.slot));
    for (let s = 0; s < b.playerCount; s++) {
      if (!taken.has(s)) {
        const bName = botNameForSlot(battleId, s);
        await db.insert(battlePlayersTable).values({
          battleId,
          slot: s,
          isBot: true,
          botName: bName,
        });
      }
    }
  } else if (!meAlreadyIn) {
    // A human joined but there are still open slots — reschedule 7s timer
    const currentPlayers = await db
      .select()
      .from(battlePlayersTable)
      .where(eq(battlePlayersTable.battleId, battleId));
    if (currentPlayers.length < b.playerCount) {
      scheduleAutoFill(battleId);
    }
  }

  // If full, auto-start
  const after = await db
    .select()
    .from(battlePlayersTable)
    .where(eq(battlePlayersTable.battleId, battleId));
  if (after.length >= b.playerCount) {
    await db.update(battlesTable).set({ status: "in_progress" }).where(eq(battlesTable.id, battleId));
    await startBattle(battleId);
  }

  const [bb] = await db.select().from(battlesTable).where(eq(battlesTable.id, battleId)).limit(1);
  const summary = await buildBattleSummary(bb);
  res.json(GetBattleResponse.parse(summary));
});

// --- STATS ---

router.get("/stats/overview", async (_req, res) => {
  const [opened] = await db.select({ c: sql<number>`count(*)` }).from(inventoryTable);
  const [battles] = await db.select({ c: sql<number>`count(*)` }).from(battlesTable);
  const dropsRes = await db
    .select({
      d: recentDropsTable,
      s: skinsTable,
    })
    .from(recentDropsTable)
    .innerJoin(skinsTable, eq(skinsTable.id, recentDropsTable.skinId))
    .orderBy(desc(skinsTable.price))
    .limit(1);
  const biggest = dropsRes[0];
  const [usersCount] = await db.select({ c: sql<number>`count(*)` }).from(usersTable);

  res.json(
    GetStatsOverviewResponse.parse({
      totalCasesOpened: Number(opened?.c ?? 0),
      totalBattlesPlayed: Number(battles?.c ?? 0),
      biggestWin: biggest
        ? {
            amount: Number(biggest.s.price),
            username: biggest.d.username,
            skinName: `${biggest.s.weapon} | ${biggest.s.name}`,
            skinImage: biggest.s.image,
          }
        : {
            amount: 0,
            username: "—",
            skinName: "—",
            skinImage: "",
          },
      onlineCount: 1200 + (Number(usersCount?.c ?? 0) % 800),
    }),
  );
});

router.get("/stats/recent-drops", async (_req, res) => {
  const rows = await db
    .select({ d: recentDropsTable, s: skinsTable })
    .from(recentDropsTable)
    .innerJoin(skinsTable, eq(skinsTable.id, recentDropsTable.skinId))
    .orderBy(desc(recentDropsTable.droppedAt))
    .limit(20);
  res.json(
    GetRecentDropsResponse.parse(
      rows.map((r) => ({
        id: r.d.id,
        username: r.d.username,
        avatar: r.d.avatar,
        skin: skinToDto(r.s),
        droppedAt: r.d.droppedAt.toISOString(),
      })),
    ),
  );
});

router.get("/stats/top-players", async (_req, res) => {
  const top = await db
    .select()
    .from(usersTable)
    .orderBy(desc(usersTable.totalWinnings))
    .limit(10);
  // Pick a "biggest skin" for each: pick highest priced inventory if any, else
  // a random covert from skins.
  const result = await Promise.all(
    top.map(async (u) => {
      const inv = await db
        .select({ s: skinsTable })
        .from(inventoryTable)
        .innerJoin(skinsTable, eq(skinsTable.id, inventoryTable.skinId))
        .where(eq(inventoryTable.userId, u.id))
        .orderBy(desc(skinsTable.price))
        .limit(1);
      let biggest;
      if (inv.length > 0) {
        biggest = {
          name: `${inv[0].s.weapon} | ${inv[0].s.name}`,
          image: inv[0].s.image,
          price: Number(inv[0].s.price),
        };
      } else {
        const fallback = await db
          .select()
          .from(skinsTable)
          .orderBy(desc(skinsTable.price))
          .limit(1);
        biggest = {
          name: `${fallback[0].weapon} | ${fallback[0].name}`,
          image: fallback[0].image,
          price: Number(fallback[0].price),
        };
      }
      return {
        username: u.username,
        avatar: u.avatar,
        totalWinnings: Number(u.totalWinnings),
        biggestSkin: biggest,
      };
    }),
  );
  res.json(GetTopPlayersResponse.parse(result));
});

export default router;

// --- UPGRADE ---

const UPGRADE_HOUSE_EDGE = 0.85; // chance = (input * 0.85) / target
const UPGRADE_MIN_CHANCE = 0.60;
const UPGRADE_MAX_CHANCE = 0.85;

function upgradeChance(inputPrice: number, targetPrice: number): number {
  if (targetPrice <= 0) return 0;
  const raw = (inputPrice * UPGRADE_HOUSE_EDGE) / targetPrice;
  return Math.max(0, Math.min(UPGRADE_MAX_CHANCE, raw));
}

router.get("/upgrade/targets", async (req, res) => {
  const inputPrice = Number(req.query.inputPrice);
  if (!Number.isFinite(inputPrice) || inputPrice <= 0) {
    res.status(400).json({ error: "inputPrice required" });
    return;
  }
  const q = (req.query.q as string | undefined)?.trim();
  // Show targets where chance is between MIN and MAX (i.e. worth upgrading and possible to win)
  const minTargetPrice = Math.max(
    inputPrice * 1.05, // strictly more valuable
    (inputPrice * UPGRADE_HOUSE_EDGE) / UPGRADE_MAX_CHANCE, // chance ≤ MAX
  );
  const maxTargetPrice = (inputPrice * UPGRADE_HOUSE_EDGE) / UPGRADE_MIN_CHANCE; // chance ≥ MIN
  const wheres: any[] = [
    gte(skinsTable.price, minTargetPrice),
    lte(skinsTable.price, maxTargetPrice),
  ];
  if (q) {
    wheres.push(or(ilike(skinsTable.name, `%${q}%`), ilike(skinsTable.weapon, `%${q}%`)));
  }
  const rows = await db
    .select()
    .from(skinsTable)
    .where(and(...wheres))
    .orderBy(asc(skinsTable.price))
    .limit(60);
  res.json(rows.map(skinToDto));
});

router.post("/upgrade", async (req, res) => {
  const body = UpgradeItemBody.parse(req.body);
  const [item] = await db
    .select({ inv: inventoryTable, skin: skinsTable })
    .from(inventoryTable)
    .innerJoin(skinsTable, eq(skinsTable.id, inventoryTable.skinId))
    .where(and(eq(inventoryTable.id, body.inventoryItemId), eq(inventoryTable.userId, req.userId)))
    .limit(1);
  if (!item) {
    res.status(404).json({ error: "Inventory item not found" });
    return;
  }
  // Block items that are listed
  const activeListing = await db
    .select()
    .from(marketListingsTable)
    .where(
      and(
        eq(marketListingsTable.inventoryItemId, body.inventoryItemId),
        eq(marketListingsTable.status, "active"),
      ),
    )
    .limit(1);
  if (activeListing.length > 0) {
    res.status(400).json({ error: "Item is listed on market — cancel listing first" });
    return;
  }
  const [target] = await db.select().from(skinsTable).where(eq(skinsTable.id, body.targetSkinId)).limit(1);
  if (!target) {
    res.status(404).json({ error: "Target skin not found" });
    return;
  }
  const inputPrice = Number(item.skin.price);
  const targetPrice = Number(target.price);
  if (targetPrice <= inputPrice) {
    res.status(400).json({ error: "Target must be more valuable than the input" });
    return;
  }
  const chance = upgradeChance(inputPrice, targetPrice);
  if (chance < UPGRADE_MIN_CHANCE) {
    res.status(400).json({ error: "Target too expensive — odds too low" });
    return;
  }
  const roll = Math.random();
  const success = roll <= chance;

  // Always remove the input item
  await db.delete(inventoryTable).where(eq(inventoryTable.id, body.inventoryItemId));

  let wonInventoryItemId: string | undefined;
  if (success) {
    const [inv] = await db
      .insert(inventoryTable)
      .values({ userId: req.userId, skinId: target.id, source: "case" })
      .returning();
    wonInventoryItemId = inv.id;
    const winnings = Math.max(0, targetPrice - inputPrice);
    await db
      .update(usersTable)
      .set({ totalWinnings: sql`${usersTable.totalWinnings} + ${winnings}` })
      .where(eq(usersTable.id, req.userId));
    if (targetPrice >= 25) {
      const [u] = await db.select().from(usersTable).where(eq(usersTable.id, req.userId)).limit(1);
      if (u) {
        await db.insert(recentDropsTable).values({
          userId: u.id,
          username: u.username,
          avatar: u.avatar,
          skinId: target.id,
        });
      }
    }
  }

  res.json({
    success,
    roll,
    chance,
    target: skinToDto(target),
    wonInventoryItemId,
  });
});

// --- ADMIN ---

router.use("/admin", requireAdmin);

router.get("/admin/stats", async (_req, res) => {
  const [users, realUsers, casesOpened, battlesPlayed, coins, invValue] = await Promise.all([
    db.select({ c: sql<number>`count(*)` }).from(usersTable),
    db.select({ c: sql<number>`count(*)` }).from(usersTable).where(eq(usersTable.isBot, false)),
    db.select({ c: sql<number>`count(*)` }).from(inventoryTable).where(eq(inventoryTable.source, "case")),
    db.select({ c: sql<number>`count(*)` }).from(battlesTable),
    db.select({ s: sql<number>`coalesce(sum(${usersTable.balance}),0)` }).from(usersTable).where(eq(usersTable.isBot, false)),
    db
      .select({ s: sql<number>`coalesce(sum(${skinsTable.price}),0)` })
      .from(inventoryTable)
      .innerJoin(skinsTable, eq(skinsTable.id, inventoryTable.skinId)),
  ]);
  res.json({
    totalUsers: Number(users[0]?.c ?? 0),
    totalRealUsers: Number(realUsers[0]?.c ?? 0),
    totalCasesOpened: Number(casesOpened[0]?.c ?? 0),
    totalBattlesPlayed: Number(battlesPlayed[0]?.c ?? 0),
    totalCoinsCirculating: Number(coins[0]?.s ?? 0),
    totalInventoryValue: Number(invValue[0]?.s ?? 0),
  });
});

router.get("/admin/users", async (req, res) => {
  const q = (req.query.q as string | undefined)?.trim();
  const wheres: any[] = [eq(usersTable.isBot, false)];
  if (q) wheres.push(ilike(usersTable.username, `%${q}%`));
  const rows = await db
    .select()
    .from(usersTable)
    .where(and(...wheres))
    .orderBy(desc(usersTable.createdAt))
    .limit(200);
  res.json(rows.map(userToDto));
});

router.patch("/admin/users/:id", async (req, res) => {
  const body = AdminUpdateUserBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (typeof body.balance === "number") updates.balance = body.balance;
  if (typeof body.isAdmin === "boolean") updates.isAdmin = body.isAdmin;
  if (typeof body.isBanned === "boolean") updates.isBanned = body.isBanned;
  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }
  const [u] = await db
    .update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, req.params.id))
    .returning();
  if (!u) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(userToDto(u));
});

router.patch("/admin/cases/:id", async (req, res) => {
  const body = AdminUpdateCaseBody.parse(req.body);
  const updates: Record<string, unknown> = {};
  if (typeof body.price === "number") updates.price = body.price;
  if (body.tag !== undefined) updates.tag = body.tag;
  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "No fields to update" });
    return;
  }
  const [c] = await db
    .update(casesTable)
    .set(updates)
    .where(eq(casesTable.id, req.params.id))
    .returning();
  if (!c) {
    res.status(404).json({ error: "Case not found" });
    return;
  }
  res.json(await caseSummary(c));
});

// ── Steam Withdrawal ─────────────────────────────────────────────────────────

router.post("/inventory/:itemId/withdraw", async (req, res) => {
  const { itemId } = WithdrawItemParams.parse(req.params);
  const body = WithdrawItemBody.parse(req.body);
  const userId = req.userId!;

  const [item] = await db
    .select({ inv: inventoryTable, skin: skinsTable })
    .from(inventoryTable)
    .innerJoin(skinsTable, eq(skinsTable.id, inventoryTable.skinId))
    .where(and(eq(inventoryTable.id, itemId), eq(inventoryTable.userId, userId)))
    .limit(1);

  if (!item) {
    res.status(404).json({ error: "Item not found in your inventory" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);

  // Remove from inventory
  await db.delete(inventoryTable).where(eq(inventoryTable.id, itemId));

  // Create withdrawal request for admin
  const [request] = await db
    .insert(withdrawalRequestsTable)
    .values({
      userId,
      skinName: item.skin.name,
      skinImage: item.skin.image,
      skinPrice: Number(item.skin.price),
      tradeLink: body.tradeLink,
      username: user?.username ?? "unknown",
      status: "pending",
    })
    .returning();

  res.json(request);
});

// ── Shop: Buy skin directly ───────────────────────────────────────────────────

router.post("/skins/:skinId/buy", async (req, res) => {
  const { skinId } = BuySkinParams.parse(req.params);
  const userId = req.userId!;

  const [skin] = await db.select().from(skinsTable).where(eq(skinsTable.id, skinId)).limit(1);
  if (!skin) {
    res.status(404).json({ error: "Skin not found" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (!user || Number(user.balance) < Number(skin.price)) {
    res.status(402).json({ error: "Insufficient balance" });
    return;
  }

  await db
    .update(usersTable)
    .set({ balance: sql`${usersTable.balance} - ${skin.price}` })
    .where(eq(usersTable.id, userId));

  const [inv] = await db
    .insert(inventoryTable)
    .values({ userId, skinId: skin.id, source: "shop" })
    .returning();

  const [updated] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  res.json({ inventoryItemId: inv.id, balance: Number(updated.balance) });
});

// ── Novelties ────────────────────────────────────────────────────────────────

router.get("/novelties", async (req, res) => {
  const { category } = ListNoveltiesQueryParams.parse(req.query);
  const rows = await db
    .select()
    .from(noveltiesTable)
    .where(category ? eq(noveltiesTable.category, category) : undefined)
    .orderBy(asc(noveltiesTable.price));
  res.json(rows);
});

router.post("/novelties/:noveltyId/buy", async (req, res) => {
  const { noveltyId } = BuyNoveltyParams.parse(req.params);
  const userId = req.userId!;

  const [novelty] = await db
    .select()
    .from(noveltiesTable)
    .where(eq(noveltiesTable.id, noveltyId));
  if (!novelty) {
    res.status(404).json({ error: "Novelty not found" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId));
  if (!user || user.balance < novelty.price) {
    res.status(402).json({ error: "Insufficient balance" });
    return;
  }

  const [newBalance] = await db
    .update(usersTable)
    .set({ balance: user.balance - novelty.price })
    .where(eq(usersTable.id, userId))
    .returning({ balance: usersTable.balance });

  const [inv] = await db
    .insert(noveltyInventoryTable)
    .values({ userId, noveltyId: novelty.id })
    .returning();

  res.json({ inventoryItemId: inv.id, balance: newBalance.balance });
});

// ── Admin: Withdrawals ────────────────────────────────────────────────────────

router.get("/admin/withdrawals", requireAdmin, async (req, res) => {
  const { status } = AdminListWithdrawalsQueryParams.parse(req.query);
  const rows = await db
    .select()
    .from(withdrawalRequestsTable)
    .where(status ? eq(withdrawalRequestsTable.status, status) : undefined)
    .orderBy(desc(withdrawalRequestsTable.requestedAt));
  res.json(rows);
});

router.patch("/admin/withdrawals/:id", requireAdmin, async (req, res) => {
  const { id } = AdminUpdateWithdrawalParams.parse(req.params);
  const body = AdminUpdateWithdrawalBody.parse(req.body);

  const [updated] = await db
    .update(withdrawalRequestsTable)
    .set({ status: body.status })
    .where(eq(withdrawalRequestsTable.id, id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Withdrawal request not found" });
    return;
  }
  res.json(updated);
});

// ── Deposit Requests ─────────────────────────────────────────────────────────

router.post("/me/deposit-request", async (req, res) => {
  const userId = req.userId!;
  const body = CreateDepositRequestBody.parse(req.body);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  const [request] = await db
    .insert(depositRequestsTable)
    .values({
      userId,
      username: user?.username ?? "unknown",
      amount: body.amount,
      method: body.method,
      receipt: body.receipt ?? null,
      status: "pending",
    })
    .returning();
  res.status(201).json(request);
});

router.get("/admin/deposits", requireAdmin, async (req, res) => {
  const { status } = AdminListDepositsQueryParams.parse(req.query);
  const rows = await db
    .select()
    .from(depositRequestsTable)
    .where(status ? eq(depositRequestsTable.status, status) : undefined)
    .orderBy(desc(depositRequestsTable.requestedAt));
  res.json(rows);
});

router.patch("/admin/deposits/:id", requireAdmin, async (req, res) => {
  const { id } = AdminUpdateDepositParams.parse(req.params);
  const body = AdminUpdateDepositBody.parse(req.body);

  const [existing] = await db.select().from(depositRequestsTable).where(eq(depositRequestsTable.id, id)).limit(1);
  if (!existing) {
    res.status(404).json({ error: "Deposit request not found" });
    return;
  }

  const [updated] = await db
    .update(depositRequestsTable)
    .set({
      status: body.status,
      note: body.note ?? null,
      processedAt: new Date(),
    })
    .where(eq(depositRequestsTable.id, id))
    .returning();

  // If approved, credit the user
  if (body.status === "approved" && existing.status !== "approved") {
    await db
      .update(usersTable)
      .set({ balance: sql`balance + ${existing.amount}` })
      .where(eq(usersTable.id, existing.userId));
  }

  res.json(updated);
});

router.get("/novelty-inventory", async (req, res) => {
  const userId = req.userId!;
  const rows = await db
    .select({
      id: noveltyInventoryTable.id,
      noveltyId: noveltyInventoryTable.noveltyId,
      acquiredAt: noveltyInventoryTable.acquiredAt,
      novelty: noveltiesTable,
    })
    .from(noveltyInventoryTable)
    .innerJoin(noveltiesTable, eq(noveltyInventoryTable.noveltyId, noveltiesTable.id))
    .where(eq(noveltyInventoryTable.userId, userId))
    .orderBy(desc(noveltyInventoryTable.acquiredAt));
  res.json(rows);
});
