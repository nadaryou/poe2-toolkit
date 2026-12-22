import { and, desc, eq, isNull } from "drizzle-orm";
import { evaluateEvRecipes } from "../../core/ev/calculator";
import { DEFAULT_EV_RECIPES } from "../../core/ev/recipes";
import { lookupItemNameJa } from "../../core/i18n/itemNamesJa";
import {
  buildMetaTrendSummary,
  fetchLeagueMetaBuildSnapshots,
  type MetaBuildSnapshotPoint,
} from "../../core/meta/tracker";
import {
  buildDigestPayload,
  buildHourlyAlertPayload,
  buildTestWebhookPayload,
  DEFAULT_NOTIFY_CONFIG,
  evaluateHourlyAlerts,
  getJstDigestSlot,
  sendDiscordWebhook,
  type FarmDigestEntry,
  type MetaBuildDigestSummary,
  type NotifyConfig,
  type NotifyItemState,
  type NotifySnapshotPoint,
  type WatchlistRuleInput,
} from "../../core/notify/discord";
import type { CurrencyAxis } from "../../core/price/analytics";
import { db } from "../client";
import {
  discordNotificationLogs,
  discordWatchlist,
  items,
  leagues,
  metaBuildSnapshots,
  priceSnapshots,
} from "../schema";
import { getFarmRankingData } from "./farms";

export function parseNotifyConfigFromEnv(): NotifyConfig {
  const num = (key: string, fallback: number): number => {
    const raw = process.env[key];
    if (!raw) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  };

  const hoursRaw = process.env.DISCORD_DIGEST_HOURS;
  const digestHoursJst = hoursRaw
    ? hoursRaw
        .split(",")
        .map((s) => Number(s.trim()))
        .filter((h) => Number.isInteger(h) && h >= 0 && h <= 23)
    : DEFAULT_NOTIFY_CONFIG.digestHoursJst;

  return {
    rateChangeThresholdPercent: num(
      "DISCORD_RATE_THRESHOLD_PCT",
      DEFAULT_NOTIFY_CONFIG.rateChangeThresholdPercent
    ),
    moverThresholdPercent: num(
      "DISCORD_MOVER_THRESHOLD_PCT",
      DEFAULT_NOTIFY_CONFIG.moverThresholdPercent
    ),
    moverMinPriceDivine: num(
      "DISCORD_MOVER_MIN_DIVINE",
      DEFAULT_NOTIFY_CONFIG.moverMinPriceDivine
    ),
    equipmentThresholdPercent: num(
      "DISCORD_EQUIP_THRESHOLD_PCT",
      DEFAULT_NOTIFY_CONFIG.equipmentThresholdPercent
    ),
    equipmentMinPriceDivine: num(
      "DISCORD_EQUIP_MIN_DIVINE",
      DEFAULT_NOTIFY_CONFIG.equipmentMinPriceDivine
    ),
    equipmentMinDeltaDivine: num(
      "DISCORD_EQUIP_MIN_DELTA_DIVINE",
      DEFAULT_NOTIFY_CONFIG.equipmentMinDeltaDivine
    ),
    equipmentMinListingCount: num(
      "DISCORD_EQUIP_MIN_LISTING",
      DEFAULT_NOTIFY_CONFIG.equipmentMinListingCount
    ),
    evAlertMinMarginPercent: num(
      "DISCORD_EV_MIN_MARGIN_PCT",
      DEFAULT_NOTIFY_CONFIG.evAlertMinMarginPercent
    ),
    evAlertMinProfitDivine: num(
      "DISCORD_EV_MIN_PROFIT_DIV",
      DEFAULT_NOTIFY_CONFIG.evAlertMinProfitDivine
    ),
    rateCooldownHours: num(
      "DISCORD_RATE_COOLDOWN_HOURS",
      DEFAULT_NOTIFY_CONFIG.rateCooldownHours
    ),
    alertCooldownHours: num(
      "DISCORD_ALERT_COOLDOWN_HOURS",
      DEFAULT_NOTIFY_CONFIG.alertCooldownHours
    ),
    digestHoursJst:
      digestHoursJst.length > 0
        ? digestHoursJst
        : DEFAULT_NOTIFY_CONFIG.digestHoursJst,
    maxMoversPerSide: DEFAULT_NOTIFY_CONFIG.maxMoversPerSide,
    maxEquipmentMoversPerSide: DEFAULT_NOTIFY_CONFIG.maxEquipmentMoversPerSide,
  };
}

export function resolveTargetLeague(requested?: string) {
  const all = db
    .select()
    .from(leagues)
    .orderBy(desc(leagues.isActive), leagues.name)
    .all();

  if (!requested) return all[0] ?? null;

  const lower = requested.trim().toLowerCase();
  return (
    all.find(
      (l) => l.id.toLowerCase() === lower || l.name.toLowerCase() === lower
    ) ??
    all[0] ??
    null
  );
}

export function backfillMissingJapaneseNames(): number {
  const missing = db
    .select({ id: items.id, nameEn: items.nameEn })
    .from(items)
    .where(isNull(items.nameJa))
    .all();

  let updated = 0;
  db.transaction((tx) => {
    for (const row of missing) {
      const ja = lookupItemNameJa(row.nameEn);
      if (ja) {
        tx.update(items)
          .set({ nameJa: ja })
          .where(eq(items.id, row.id))
          .run();
        updated++;
      }
    }
  });
  return updated;
}

export function loadNotifyItemStates(leagueId: string): NotifyItemState[] {
  const rows = db
    .select({
      itemId: items.id,
      nameEn: items.nameEn,
      nameJa: items.nameJa,
      category: items.category,
      metadata: items.metadata,
      priceDivine: priceSnapshots.priceDivine,
      priceExalted: priceSnapshots.priceExalted,
      priceChaos: priceSnapshots.priceChaos,
      listingCount: priceSnapshots.listingCount,
      lowConfidence: priceSnapshots.lowConfidence,
      fetchedAt: priceSnapshots.fetchedAt,
    })
    .from(priceSnapshots)
    .innerJoin(items, eq(priceSnapshots.itemId, items.id))
    .where(eq(priceSnapshots.leagueId, leagueId))
    .orderBy(desc(priceSnapshots.fetchedAt), desc(priceSnapshots.id))
    .all();

  const grouped = new Map<
    string,
    {
      nameEn: string;
      nameJa: string | null;
      category: string;
      sparklineChange7d: number | null;
      latest: NotifySnapshotPoint;
      latestMs: number;
      previous: NotifySnapshotPoint | null;
      snapshot24h: NotifySnapshotPoint | null;
      best24hDiff: number;
    }
  >();

  const SIX_HOURS_MS = 6 * 3600 * 1000;
  const TARGET_24H_MS = 24 * 3600 * 1000;
  const MAX_36H_MS = 36 * 3600 * 1000;

  for (const row of rows) {
    const snap: NotifySnapshotPoint = {
      priceDivine: row.priceDivine,
      priceExalted: row.priceExalted,
      priceChaos: row.priceChaos,
      listingCount: row.listingCount,
      lowConfidence: row.lowConfidence,
      fetchedAt: row.fetchedAt,
    };
    const snapMs = Date.parse(row.fetchedAt);
    const existing = grouped.get(row.itemId);

    if (!existing) {
      const rawSpark =
        row.metadata && typeof row.metadata.sparklineChange === "number"
          ? row.metadata.sparklineChange
          : null;
      grouped.set(row.itemId, {
        nameEn: row.nameEn,
        nameJa: row.nameJa,
        category: row.category,
        sparklineChange7d: rawSpark,
        latest: snap,
        latestMs: snapMs,
        previous: null,
        snapshot24h: null,
        best24hDiff: Number.POSITIVE_INFINITY,
      });
      continue;
    }

    if (!existing.previous && row.fetchedAt !== existing.latest.fetchedAt) {
      existing.previous = snap;
    }

    if (Number.isFinite(existing.latestMs) && Number.isFinite(snapMs)) {
      const ageMs = existing.latestMs - snapMs;
      if (ageMs >= SIX_HOURS_MS && ageMs <= MAX_36H_MS) {
        const diff = Math.abs(ageMs - TARGET_24H_MS);
        if (diff < existing.best24hDiff) {
          existing.best24hDiff = diff;
          existing.snapshot24h = snap;
        }
      }
    }
  }

  return Array.from(grouped.entries()).map(([itemId, g]) => ({
    itemId,
    nameEn: g.nameEn,
    nameJa: g.nameJa,
    category: g.category,
    sparklineChange7d: g.sparklineChange7d,
    latest: g.latest,
    previous: g.previous,
    snapshot24h: g.snapshot24h,
  }));
}

export function loadWatchlistRules(): WatchlistRuleInput[] {
  const rows = db.select().from(discordWatchlist).all();
  return rows.map((r) => ({
    id: r.id,
    itemId: r.itemId,
    axis:
      r.axis === "exalted" || r.axis === "chaos"
        ? (r.axis as CurrencyAxis)
        : "divine",
    direction: r.direction === "above" ? "above" : "below",
    threshold: r.threshold,
    note: r.note,
    enabled: r.enabled,
  }));
}

export function loadRecentNotificationMap(): Map<string, string> {
  const rows = db
    .select({
      dedupeKey: discordNotificationLogs.dedupeKey,
      sentAt: discordNotificationLogs.sentAt,
    })
    .from(discordNotificationLogs)
    .orderBy(desc(discordNotificationLogs.sentAt), desc(discordNotificationLogs.id))
    .limit(500)
    .all();

  const map = new Map<string, string>();
  for (const row of rows) {
    if (!map.has(row.dedupeKey)) {
      map.set(row.dedupeKey, row.sentAt);
    }
  }
  return map;
}

export function recordNotificationLogs(
  entries: Array<{ dedupeKey: string; kind: string; summary: string }>,
  sentAtIso: string
) {
  if (entries.length === 0) return;
  db.transaction((tx) => {
    for (const entry of entries) {
      tx.insert(discordNotificationLogs)
        .values({
          dedupeKey: entry.dedupeKey,
          kind: entry.kind,
          summary: entry.summary,
          sentAt: sentAtIso,
        })
        .run();
    }
  });
}

export function loadTopFarmsForDigest(leagueId: string): FarmDigestEntry[] {
  const ranking = getFarmRankingData(leagueId);
  return ranking.strategies
    .filter((s) => s.performance.divine.profitPerHour !== null)
    .map((s) => ({
      id: s.id,
      name: s.name,
      profitPerHourDivine: s.performance.divine.profitPerHour!,
      roiPercent: s.performance.divine.roiPercent,
      totalRuns: s.performance.divine.totalRuns,
      lowSample: s.performance.divine.lowSample,
    }))
    .sort((a, b) => b.profitPerHourDivine - a.profitPerHourDivine)
    .slice(0, 3);
}

export async function loadMetaBuildTrendForDigest(
  leagueId: string,
  leagueName: string,
  now: Date,
  dryRun: boolean
): Promise<MetaBuildDigestSummary | null> {
  const MIN_FETCH_INTERVAL_MS = 6 * 3600 * 1000;

  let existingRows: MetaBuildSnapshotPoint[] = [];
  try {
    existingRows = db
      .select({
        entityName: metaBuildSnapshots.entityName,
        percentage: metaBuildSnapshots.percentage,
        trend: metaBuildSnapshots.trend,
        totalBuilds: metaBuildSnapshots.totalBuilds,
        fetchedAt: metaBuildSnapshots.fetchedAt,
      })
      .from(metaBuildSnapshots)
      .where(
        and(
          eq(metaBuildSnapshots.leagueId, leagueId),
          eq(metaBuildSnapshots.entityType, "class")
        )
      )
      .orderBy(desc(metaBuildSnapshots.fetchedAt), desc(metaBuildSnapshots.id))
      .limit(500)
      .all();
  } catch (error) {
    console.warn(
      "[meta-builds] DB read skipped:",
      error instanceof Error ? error.message : String(error)
    );
  }

  const latestMs =
    existingRows.length > 0 ? Date.parse(existingRows[0].fetchedAt) : Number.NaN;
  const isStale =
    !Number.isFinite(latestMs) || now.getTime() - latestMs >= MIN_FETCH_INTERVAL_MS;

  let freshRows: MetaBuildSnapshotPoint[] = [];
  if (isStale) {
    try {
      freshRows = await fetchLeagueMetaBuildSnapshots(
        leagueName,
        undefined,
        now.toISOString()
      );
      if (freshRows.length > 0 && !dryRun) {
        db.transaction((tx) => {
          for (const row of freshRows) {
            tx.insert(metaBuildSnapshots)
              .values({
                leagueId,
                entityType: "class",
                entityName: row.entityName,
                percentage: row.percentage,
                trend: row.trend,
                totalBuilds: row.totalBuilds,
                fetchedAt: row.fetchedAt,
              })
              .run();
          }
        });
      }
    } catch (error) {
      console.warn(
        "[meta-builds] fetch failed (fallback to cached DB):",
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  const merged = freshRows.length > 0 ? [...freshRows, ...existingRows] : existingRows;
  return buildMetaTrendSummary(merged);
}

export async function runDiscordNotification(options: {
  mode: "hourly" | "digest" | "test" | "auto";
  league?: string;
  webhookUrl?: string;
  dryRun?: boolean;
  now?: Date;
}): Promise<{ sentCount: number; details: string[] }> {
  const now = options.now ?? new Date();
  const nowIso = now.toISOString();
  const webhookUrl = options.webhookUrl ?? process.env.DISCORD_WEBHOOK_URL ?? "";
  const dryRun = options.dryRun ?? false;
  const config = parseNotifyConfigFromEnv();
  const league = resolveTargetLeague(options.league);

  if (!league) {
    return {
      sentCount: 0,
      details: ["リーグデータがありません。先に npm run fetch:prices を実行してください。"],
    };
  }

  const details: string[] = [];
  let sentCount = 0;

  if (options.mode === "test") {
    const payload = buildTestWebhookPayload(league.name);
    if (dryRun) {
      details.push(`[dry-run] test payload:\n${JSON.stringify(payload, null, 2)}`);
    } else {
      await sendDiscordWebhook(webhookUrl, payload);
      recordNotificationLogs(
        [{ dedupeKey: `test:${nowIso}`, kind: "test", summary: "Webhook test" }],
        nowIso
      );
      sentCount++;
      details.push(`テスト通知を送信しました (league=${league.name})`);
    }
    return { sentCount, details };
  }

  const itemStates = loadNotifyItemStates(league.id);
  const recentLogs = loadRecentNotificationMap();
  const evEntries = evaluateEvRecipes(
    itemStates.map((i) => ({
      itemId: i.itemId,
      priceDivine: i.latest.priceDivine,
      lowConfidence: i.latest.lowConfidence,
    })),
    DEFAULT_EV_RECIPES
  );

  if (options.mode === "hourly" || options.mode === "auto") {
    const watchlist = loadWatchlistRules();
    const evaluation = evaluateHourlyAlerts({
      items: itemStates,
      watchlist,
      recentLogs,
      evEntries,
      now,
      config,
    });
    const payload = buildHourlyAlertPayload({
      leagueName: league.name,
      evaluation,
      now,
    });

    if (!payload) {
      details.push("毎時チェック: 通知条件に一致する変動・到達なし（送信スキップ）");
    } else if (dryRun) {
      details.push(
        `[dry-run] hourly payload (embeds=${payload.embeds.length}):\n${JSON.stringify(payload, null, 2)}`
      );
    } else {
      await sendDiscordWebhook(webhookUrl, payload);
      recordNotificationLogs(evaluation.dedupeEntries, nowIso);
      sentCount++;
      details.push(
        `毎時アラートを送信しました (rates=${evaluation.rateAlerts.length}, up=${evaluation.gainers.length}, down=${evaluation.losers.length}, equipUp=${evaluation.equipmentGainers?.length ?? 0}, equipDown=${evaluation.equipmentLosers?.length ?? 0}, ev=${evaluation.evAlerts?.length ?? 0}, watch=${evaluation.watchAlerts.length})`
      );
    }
  }

  if (options.mode === "digest" || options.mode === "auto") {
    const slot = getJstDigestSlot(now, config.digestHoursJst);
    const shouldSendDigest =
      options.mode === "digest" ||
      (slot.isDigestHour && !recentLogs.has(slot.slotKey));

    if (shouldSendDigest) {
      const topFarms = loadTopFarmsForDigest(league.id);
      const metaTrend = await loadMetaBuildTrendForDigest(
        league.id,
        league.name,
        now,
        dryRun
      );
      const payload = buildDigestPayload({
        leagueName: league.name,
        items: itemStates,
        topFarms,
        evEntries,
        metaTrend,
        now,
        config,
      });

      if (dryRun) {
        details.push(
          `[dry-run] digest payload (${slot.slotKey}):\n${JSON.stringify(payload, null, 2)}`
        );
      } else {
        await sendDiscordWebhook(webhookUrl, payload);
        recordNotificationLogs(
          [
            {
              dedupeKey: slot.slotKey,
              kind: "digest",
              summary: `Digest sent for ${league.name}`,
            },
          ],
          nowIso
        );
        sentCount++;
        details.push(`総合ダイジェストを送信しました (${slot.slotKey})`);
      }
    } else if (options.mode === "auto") {
      details.push(
        `ダイジェスト: 送信時刻外または送信済み (JST ${slot.jstHour}時 / 対象: ${config.digestHoursJst.join(",")}時)`
      );
    }
  }

  return { sentCount, details };
}
