import {
  sqliteTable,
  text,
  integer,
  real,
  primaryKey,
  index,
} from "drizzle-orm/sqlite-core";
import type {
  BuildConfig,
  BuildMod,
  EquipmentItem,
  MainSkillConfig,
  PatchConstants,
} from "../core/build/types";

export interface FarmLineItem {
  itemId?: string;
  label?: string;
  qty: number;
  manualPrice?: number | null;
  manualCurrency?: "divine" | "exalted" | "chaos";
}

export const leagues = sqliteTable("leagues", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  realm: text("realm").notNull().default("poe2"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  startedAt: text("started_at"),
  endedAt: text("ended_at"),
});

export const items = sqliteTable("items", {
  id: text("id").primaryKey(),
  nameEn: text("name_en").notNull(),
  nameJa: text("name_ja"),
  category: text("category").notNull(),
  baseType: text("base_type"),
  iconUrl: text("icon_url"),
  metadata: text("metadata", { mode: "json" }).$type<Record<string, unknown> | null>(),
  updatedAt: text("updated_at").notNull(),
});

export const itemSourceMappings = sqliteTable(
  "item_source_mappings",
  {
    source: text("source").notNull(),
    externalId: text("external_id").notNull(),
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.source, table.externalId] })]
);

export const priceSnapshots = sqliteTable(
  "price_snapshots",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    leagueId: text("league_id")
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    source: text("source").notNull(),
    priceExalted: real("price_exalted"),
    priceDivine: real("price_divine"),
    priceChaos: real("price_chaos"),
    listingCount: integer("listing_count"),
    lowConfidence: integer("low_confidence", { mode: "boolean" })
      .notNull()
      .default(false),
    fetchedAt: text("fetched_at").notNull(),
  },
  (table) => [
    index("idx_price_snapshots_lookup").on(
      table.leagueId,
      table.itemId,
      table.fetchedAt
    ),
  ]
);

export const farmStrategies = sqliteTable("farm_strategies", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  mechanic: text("mechanic").notNull().default("mapping"),
  leaguePhase: text("league_phase").notNull().default("any"),
  difficulty: text("difficulty").notNull().default("mid"),
  estimatedMinutesPerRun: real("estimated_minutes_per_run"),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const farmRunLogs = sqliteTable(
  "farm_run_logs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    leagueId: text("league_id")
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    strategyId: text("strategy_id")
      .notNull()
      .references(() => farmStrategies.id, { onDelete: "cascade" }),
    runCount: integer("run_count").notNull(),
    durationMinutes: real("duration_minutes").notNull(),
    costs: text("costs", { mode: "json" }).$type<FarmLineItem[]>().notNull(),
    drops: text("drops", { mode: "json" }).$type<FarmLineItem[]>().notNull(),
    memo: text("memo"),
    recordedAt: text("recorded_at").notNull(),
  },
  (table) => [
    index("idx_farm_run_logs_lookup").on(
      table.leagueId,
      table.strategyId,
      table.recordedAt
    ),
  ]
);

export const gamePatches = sqliteTable("game_patches", {
  version: text("version").primaryKey(),
  label: text("label").notNull(),
  isDefault: integer("is_default", { mode: "boolean" }).notNull().default(false),
  constants: text("constants", { mode: "json" }).$type<PatchConstants>().notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const buildProfiles = sqliteTable("build_profiles", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  className: text("class_name").notNull(),
  patchVersion: text("patch_version")
    .notNull()
    .references(() => gamePatches.version),
  mainSkill: text("main_skill", { mode: "json" }).$type<MainSkillConfig>().notNull(),
  equipment: text("equipment", { mode: "json" }).$type<EquipmentItem[]>().notNull(),
  passiveMods: text("passive_mods", { mode: "json" }).$type<BuildMod[]>().notNull(),
  config: text("config", { mode: "json" }).$type<BuildConfig>().notNull(),
  notes: text("notes"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const discordWatchlist = sqliteTable("discord_watchlist", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  itemId: text("item_id")
    .notNull()
    .references(() => items.id, { onDelete: "cascade" }),
  axis: text("axis").notNull().default("divine"),
  direction: text("direction").notNull().default("below"),
  threshold: real("threshold").notNull(),
  note: text("note"),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at").notNull(),
});

export const discordNotificationLogs = sqliteTable(
  "discord_notification_logs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    dedupeKey: text("dedupe_key").notNull(),
    kind: text("kind").notNull(),
    summary: text("summary").notNull(),
    sentAt: text("sent_at").notNull(),
  },
  (table) => [
    index("idx_discord_logs_lookup").on(table.dedupeKey, table.sentAt),
  ]
);

export const metaBuildSnapshots = sqliteTable(
  "meta_build_snapshots",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    leagueId: text("league_id")
      .notNull()
      .references(() => leagues.id, { onDelete: "cascade" }),
    entityType: text("entity_type").notNull().default("class"),
    entityName: text("entity_name").notNull(),
    percentage: real("percentage").notNull(),
    trend: integer("trend").notNull().default(0),
    totalBuilds: integer("total_builds").notNull().default(0),
    fetchedAt: text("fetched_at").notNull(),
  },
  (table) => [
    index("idx_meta_build_snapshots_lookup").on(
      table.leagueId,
      table.entityType,
      table.fetchedAt
    ),
  ]
);

export type League = typeof leagues.$inferSelect;
export type NewLeague = typeof leagues.$inferInsert;
export type Item = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;
export type PriceSnapshot = typeof priceSnapshots.$inferSelect;
export type NewPriceSnapshot = typeof priceSnapshots.$inferInsert;
export type FarmStrategy = typeof farmStrategies.$inferSelect;
export type NewFarmStrategy = typeof farmStrategies.$inferInsert;
export type FarmRunLog = typeof farmRunLogs.$inferSelect;
export type NewFarmRunLog = typeof farmRunLogs.$inferInsert;
export type GamePatch = typeof gamePatches.$inferSelect;
export type BuildProfileRow = typeof buildProfiles.$inferSelect;
export type DiscordWatchlistRow = typeof discordWatchlist.$inferSelect;
export type DiscordNotificationLogRow = typeof discordNotificationLogs.$inferSelect;

export type MetaBuildSnapshotRow = typeof metaBuildSnapshots.$inferSelect;
