import { desc, eq } from "drizzle-orm";
import type { NotifyConfig } from "../../core/notify/discord";
import { getPriceByAxis, type CurrencyAxis } from "../../core/price/analytics";
import { db } from "../client";
import {
  discordNotificationLogs,
  discordWatchlist,
  items,
} from "../schema";
import {
  parseNotifyConfigFromEnv,
  resolveTargetLeague,
} from "./discordNotify";
import type { MarketItemOption } from "./farmDetail";
import { getLatestMarketContext } from "./farms";

export interface WatchlistViewItem {
  id: number;
  itemId: string;
  nameEn: string;
  nameJa: string | null;
  category: string;
  axis: CurrencyAxis;
  direction: "below" | "above";
  threshold: number;
  note: string | null;
  enabled: boolean;
  createdAt: string;
  currentPrice: number | null;
  isTriggered: boolean;
}

export interface NotificationLogViewItem {
  id: number;
  dedupeKey: string;
  kind: string;
  summary: string;
  sentAt: string;
}

export interface DiscordAlertsPageData {
  webhookConfigured: boolean;
  webhookMasked: string | null;
  league: { id: string; name: string } | null;
  priceUpdatedAt: string | null;
  config: NotifyConfig;
  watchlist: WatchlistViewItem[];
  logs: NotificationLogViewItem[];
  marketItems: MarketItemOption[];
}

export interface CreateWatchlistInput {
  itemId: string;
  axis: CurrencyAxis;
  direction: "below" | "above";
  threshold: number;
  note?: string | null;
}

const PINNED_ITEM_IDS = [
  "currency:divine-orb",
  "currency:exalted-orb",
  "currency:chaos-orb",
];

function maskWebhookUrl(raw?: string): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  if (trimmed.length <= 44) return "https://discord.com/api/webhooks/***";
  return `${trimmed.slice(0, 38)}...${trimmed.slice(-6)}`;
}

export function getDiscordAlertsPageData(): DiscordAlertsPageData {
  const webhookRaw = process.env.DISCORD_WEBHOOK_URL?.trim() ?? "";
  const leagueRow = resolveTargetLeague(process.env.POE2_DEFAULT_LEAGUE);
  const config = parseNotifyConfigFromEnv();

  const allItems = db
    .select({
      id: items.id,
      nameEn: items.nameEn,
      nameJa: items.nameJa,
      category: items.category,
    })
    .from(items)
    .orderBy(items.nameEn)
    .all();

  const market = leagueRow
    ? getLatestMarketContext(leagueRow.id)
    : {
        priceMap: new Map(),
        rates: { exaltedPerDivine: null, chaosPerDivine: null },
        priceUpdatedAt: null,
      };

  const itemInfoMap = new Map(allItems.map((i) => [i.id, i]));

  const marketItems: MarketItemOption[] = allItems
    .map((item) => {
      const price = market.priceMap.get(item.id);
      return {
        id: item.id,
        nameEn: item.nameEn,
        nameJa: item.nameJa,
        category: item.category,
        priceDivine: price?.priceDivine ?? null,
        priceExalted: price?.priceExalted ?? null,
        priceChaos: price?.priceChaos ?? null,
      };
    })
    .sort((a, b) => {
      const ai = PINNED_ITEM_IDS.indexOf(a.id);
      const bi = PINNED_ITEM_IDS.indexOf(b.id);
      if (ai !== -1 || bi !== -1) {
        if (ai === -1) return 1;
        if (bi === -1) return -1;
        return ai - bi;
      }
      return a.nameEn.localeCompare(b.nameEn);
    });

  const rawRules = db
    .select()
    .from(discordWatchlist)
    .orderBy(desc(discordWatchlist.id))
    .all();

  const watchlist: WatchlistViewItem[] = rawRules.map((rule) => {
    const info = itemInfoMap.get(rule.itemId);
    const axis: CurrencyAxis =
      rule.axis === "exalted" || rule.axis === "chaos" ? rule.axis : "divine";
    const direction: "below" | "above" =
      rule.direction === "above" ? "above" : "below";
    const latestPrice = market.priceMap.get(rule.itemId);
    const currentPrice = latestPrice ? getPriceByAxis(latestPrice, axis) : null;
    const isTriggered =
      rule.enabled &&
      currentPrice !== null &&
      (direction === "below"
        ? currentPrice <= rule.threshold
        : currentPrice >= rule.threshold);

    return {
      id: rule.id,
      itemId: rule.itemId,
      nameEn: info?.nameEn ?? rule.itemId,
      nameJa: info?.nameJa ?? null,
      category: info?.category ?? "other",
      axis,
      direction,
      threshold: rule.threshold,
      note: rule.note,
      enabled: rule.enabled,
      createdAt: rule.createdAt,
      currentPrice,
      isTriggered,
    };
  });

  const logs = db
    .select({
      id: discordNotificationLogs.id,
      dedupeKey: discordNotificationLogs.dedupeKey,
      kind: discordNotificationLogs.kind,
      summary: discordNotificationLogs.summary,
      sentAt: discordNotificationLogs.sentAt,
    })
    .from(discordNotificationLogs)
    .orderBy(desc(discordNotificationLogs.sentAt), desc(discordNotificationLogs.id))
    .limit(30)
    .all();

  return {
    webhookConfigured: webhookRaw.length > 0,
    webhookMasked: maskWebhookUrl(webhookRaw),
    league: leagueRow ? { id: leagueRow.id, name: leagueRow.name } : null,
    priceUpdatedAt: market.priceUpdatedAt,
    config,
    watchlist,
    logs,
    marketItems,
  };
}

export function createWatchlistRule(input: CreateWatchlistInput) {
  const item = db
    .select({ id: items.id })
    .from(items)
    .where(eq(items.id, input.itemId))
    .limit(1)
    .get();

  if (!item) {
    throw new Error("指定されたアイテムが見つかりません");
  }

  if (!Number.isFinite(input.threshold) || input.threshold <= 0) {
    throw new Error("目標価格は0より大きい数値で指定してください");
  }

  const now = new Date().toISOString();
  return db
    .insert(discordWatchlist)
    .values({
      itemId: input.itemId,
      axis: input.axis,
      direction: input.direction,
      threshold: input.threshold,
      note: input.note?.trim() || null,
      enabled: true,
      createdAt: now,
    })
    .returning()
    .get();
}

export function toggleWatchlistRule(id: number, enabled: boolean): boolean {
  const result = db
    .update(discordWatchlist)
    .set({ enabled })
    .where(eq(discordWatchlist.id, id))
    .run();
  return result.changes > 0;
}

export function deleteWatchlistRule(id: number): boolean {
  const result = db
    .delete(discordWatchlist)
    .where(eq(discordWatchlist.id, id))
    .run();
  return result.changes > 0;
}
