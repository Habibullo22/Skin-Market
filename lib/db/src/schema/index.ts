import {
  pgTable,
  text,
  integer,
  timestamp,
  doublePrecision,
  boolean,
  uuid,
  jsonb,
} from "drizzle-orm/pg-core";

export const usersTable = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash"),
  avatar: text("avatar").notNull(),
  balance: doublePrecision("balance").notNull().default(0),
  totalWinnings: doublePrecision("total_winnings").notNull().default(0),
  isBot: boolean("is_bot").notNull().default(false),
  isAdmin: boolean("is_admin").notNull().default(false),
  isBanned: boolean("is_banned").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const skinsTable = pgTable("skins", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  weapon: text("weapon").notNull(),
  rarity: text("rarity").notNull(),
  wear: text("wear").notNull(),
  image: text("image").notNull(),
  price: doublePrecision("price").notNull(),
  collection: text("collection").notNull(),
  statTrak: boolean("stat_trak").notNull().default(false),
});

export const casesTable = pgTable("cases", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  image: text("image").notNull(),
  price: doublePrecision("price").notNull(),
  tag: text("tag"),
});

export const caseItemsTable = pgTable("case_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  caseId: text("case_id")
    .notNull()
    .references(() => casesTable.id, { onDelete: "cascade" }),
  skinId: text("skin_id")
    .notNull()
    .references(() => skinsTable.id),
  weight: doublePrecision("weight").notNull(),
});

export const inventoryTable = pgTable("inventory", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  skinId: text("skin_id")
    .notNull()
    .references(() => skinsTable.id),
  source: text("source").notNull(),
  acquiredAt: timestamp("acquired_at", { withTimezone: true }).notNull().defaultNow(),
});

export const marketListingsTable = pgTable("market_listings", {
  id: uuid("id").defaultRandom().primaryKey(),
  inventoryItemId: uuid("inventory_item_id")
    .notNull()
    .references(() => inventoryTable.id, { onDelete: "cascade" }),
  sellerId: uuid("seller_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  price: doublePrecision("price").notNull(),
  status: text("status").notNull().default("active"),
  listedAt: timestamp("listed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const battlesTable = pgTable("battles", {
  id: uuid("id").defaultRandom().primaryKey(),
  status: text("status").notNull().default("waiting"),
  mode: text("mode").notNull().default("standard"),
  playerCount: integer("player_count").notNull(),
  totalCost: doublePrecision("total_cost").notNull(),
  winnerSlot: integer("winner_slot"),
  caseIds: jsonb("case_ids").notNull().$type<string[]>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const battlePlayersTable = pgTable("battle_players", {
  id: uuid("id").defaultRandom().primaryKey(),
  battleId: uuid("battle_id")
    .notNull()
    .references(() => battlesTable.id, { onDelete: "cascade" }),
  slot: integer("slot").notNull(),
  userId: uuid("user_id").references(() => usersTable.id),
  isBot: boolean("is_bot").notNull().default(false),
  botName: text("bot_name"),
  totalValue: doublePrecision("total_value").notNull().default(0),
});

export const battleRoundsTable = pgTable("battle_rounds", {
  id: uuid("id").defaultRandom().primaryKey(),
  battleId: uuid("battle_id")
    .notNull()
    .references(() => battlesTable.id, { onDelete: "cascade" }),
  roundIndex: integer("round_index").notNull(),
  slot: integer("slot").notNull(),
  skinId: text("skin_id")
    .notNull()
    .references(() => skinsTable.id),
});

export const recentDropsTable = pgTable("recent_drops", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull(),
  username: text("username").notNull(),
  avatar: text("avatar").notNull(),
  skinId: text("skin_id")
    .notNull()
    .references(() => skinsTable.id),
  droppedAt: timestamp("dropped_at", { withTimezone: true }).notNull().defaultNow(),
});

export const noveltiesTable = pgTable("novelties", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  image: text("image").notNull(),
  price: doublePrecision("price").notNull(),
  rarity: text("rarity").notNull(),
  collection: text("collection").notNull(),
});

export const noveltyInventoryTable = pgTable("novelty_inventory", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  noveltyId: text("novelty_id")
    .notNull()
    .references(() => noveltiesTable.id),
  acquiredAt: timestamp("acquired_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof usersTable.$inferSelect;
export type Skin = typeof skinsTable.$inferSelect;
export type Case = typeof casesTable.$inferSelect;
export type CaseItem = typeof caseItemsTable.$inferSelect;
export type InventoryItem = typeof inventoryTable.$inferSelect;
export type MarketListingRow = typeof marketListingsTable.$inferSelect;
export type BattleRow = typeof battlesTable.$inferSelect;
export type BattlePlayerRow = typeof battlePlayersTable.$inferSelect;
export type BattleRoundRow = typeof battleRoundsTable.$inferSelect;
export type RecentDropRow = typeof recentDropsTable.$inferSelect;
export type Novelty = typeof noveltiesTable.$inferSelect;
export const withdrawalRequestsTable = pgTable("withdrawal_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  skinName: text("skin_name").notNull(),
  skinImage: text("skin_image").notNull(),
  skinPrice: doublePrecision("skin_price").notNull(),
  tradeLink: text("trade_link").notNull(),
  username: text("username").notNull(),
  status: text("status").notNull().default("pending"),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
});

export const depositRequestsTable = pgTable("deposit_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  username: text("username").notNull(),
  amount: doublePrecision("amount").notNull(),
  method: text("method").notNull(),
  receipt: text("receipt"),
  status: text("status").notNull().default("pending"),
  note: text("note"),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  processedAt: timestamp("processed_at", { withTimezone: true }),
});

export type NoveltyInventoryItem = typeof noveltyInventoryTable.$inferSelect;
export type WithdrawalRequest = typeof withdrawalRequestsTable.$inferSelect;
export type DepositRequest = typeof depositRequestsTable.$inferSelect;
