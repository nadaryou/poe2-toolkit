import {
  formatPercent,
  formatPrice,
  getPriceByAxis,
  type AxisPriceHolder,
  type CurrencyAxis,
} from "../price/analytics";

export interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface DiscordEmbed {
  title: string;
  description?: string;
  color: number;
  fields?: DiscordEmbedField[];
  footer?: { text: string };
  timestamp?: string;
}

export interface DiscordWebhookPayload {
  username?: string;
  content?: string;
  embeds: DiscordEmbed[];
}

export interface NotifySnapshotPoint extends AxisPriceHolder {
  listingCount: number | null;
  lowConfidence: boolean;
  fetchedAt: string;
}

export interface NotifyItemState {
  itemId: string;
  nameEn: string;
  nameJa: string | null;
  category: string;
  sparklineChange7d: number | null;
  latest: NotifySnapshotPoint;
  previous: NotifySnapshotPoint | null;
  snapshot24h: NotifySnapshotPoint | null;
}

export interface WatchlistRuleInput {
  id: number;
  itemId: string;
  axis: CurrencyAxis;
  direction: "below" | "above";
  threshold: number;
  note: string | null;
  enabled: boolean;
}

export interface FarmDigestEntry {
  id: string;
  name: string;
  profitPerHourDivine: number;
  roiPercent: number | null;
  totalRuns: number;
  lowSample: boolean;
}

export interface MetaBuildDigestEntry {
  name: string;
  percentage: number;
  trend: number;
  deltaPercentPoints: number | null;
  basisLabel: "24h" | "前回比" | null;
}

export interface MetaBuildDigestSummary {
  totalBuilds: number;
  fetchedAt: string;
  rising: MetaBuildDigestEntry[];
  topClasses: MetaBuildDigestEntry[];
}

export interface EvDigestEntry {
  id: string;
  name: string;
  kind: "conversion" | "boss";
  estimated: boolean;
  costDivine: number;
  expectedValueDivine: number;
  profitDivine: number;
  marginPercent: number | null;
  lowConfidence: boolean;
}

export interface NotifyConfig {
  rateChangeThresholdPercent: number;
  moverThresholdPercent: number;
  moverMinPriceDivine: number;
  equipmentThresholdPercent: number;
  equipmentMinPriceDivine: number;
  equipmentMinDeltaDivine: number;
  equipmentMinListingCount: number;
  evAlertMinMarginPercent: number;
  evAlertMinProfitDivine: number;
  rateCooldownHours: number;
  alertCooldownHours: number;
  digestHoursJst: number[];
  maxMoversPerSide: number;
  maxEquipmentMoversPerSide: number;
}

export const DEFAULT_NOTIFY_CONFIG: NotifyConfig = {
  rateChangeThresholdPercent: 3,
  moverThresholdPercent: 15,
  moverMinPriceDivine: 0.1,
  equipmentThresholdPercent: 15,
  equipmentMinPriceDivine: 1.0,
  equipmentMinDeltaDivine: 0.2,
  equipmentMinListingCount: 10,
  evAlertMinMarginPercent: 10,
  evAlertMinProfitDivine: 0.3,
  rateCooldownHours: 3,
  alertCooldownHours: 12,
  digestHoursJst: [8, 20],
  maxMoversPerSide: 5,
  maxEquipmentMoversPerSide: 3,
};

export function isEquipmentCategory(category: string): boolean {
  return category.startsWith("unique-");
}

export interface MajorRateSnapshot {
  exaltedPerDivine: number | null;
  chaosPerDivine: number | null;
  prevExaltedPerDivine: number | null;
  prevChaosPerDivine: number | null;
  exaltedChangePrevPercent: number | null;
  chaosChangePrevPercent: number | null;
  exaltedChange24hPercent: number | null;
  chaosChange24hPercent: number | null;
}

export interface TriggeredRateAlert {
  dedupeKey: string;
  pairLabel: string;
  currentRate: number;
  previousRate: number;
  changePercent: number;
  unit: string;
}

export interface TriggeredMoverAlert {
  dedupeKey: string;
  itemId: string;
  displayName: string;
  currentDivine: number;
  baselineDivine: number;
  deltaDivine?: number;
  changePercent: number;
  basisLabel: "24h" | "前回比";
  direction: "up" | "down";
}

export interface TriggeredWatchAlert {
  dedupeKey: string;
  ruleId: number;
  itemId: string;
  displayName: string;
  axis: CurrencyAxis;
  direction: "below" | "above";
  threshold: number;
  currentPrice: number;
  note: string | null;
}

export interface HourlyEvaluationResult {
  rates: MajorRateSnapshot;
  rateAlerts: TriggeredRateAlert[];
  gainers: TriggeredMoverAlert[];
  losers: TriggeredMoverAlert[];
  equipmentGainers?: TriggeredMoverAlert[];
  equipmentLosers?: TriggeredMoverAlert[];
  watchAlerts: TriggeredWatchAlert[];
  evAlerts?: EvDigestEntry[];
  dedupeEntries: Array<{ dedupeKey: string; kind: "rate" | "mover" | "watch" | "ev"; summary: string }>;
}

const AXIS_UNIT: Record<CurrencyAxis, string> = {
  divine: "div",
  exalted: "ex",
  chaos: "c",
};

const COLOR_GOLD = 0xd4a853;
const COLOR_GREEN = 0x4ade80;
const COLOR_RED = 0xf87171;
const COLOR_BLUE = 0x60a5fa;
const COLOR_PURPLE = 0xa78bfa;

function pctDiff(current: number | null, base: number | null): number | null {
  if (
    current === null ||
    base === null ||
    !Number.isFinite(current) ||
    !Number.isFinite(base) ||
    base <= 0
  ) {
    return null;
  }
  return Math.round(((current - base) / base) * 10000) / 100;
}

function formatSignedDivineDelta(delta: number): string {
  const sign = delta >= 0 ? "+" : "-";
  return `${sign}${formatPrice(Math.abs(delta))} div`;
}

function formatItemDisplay(item: { nameEn: string; nameJa: string | null }): string {
  if (item.nameJa && item.nameJa !== item.nameEn) {
    return `${item.nameJa} (${item.nameEn})`;
  }
  return item.nameEn;
}

function isInCooldown(
  dedupeKey: string,
  recentLogs: Map<string, string>,
  cooldownHours: number,
  nowMs: number
): boolean {
  const lastSentIso = recentLogs.get(dedupeKey);
  if (!lastSentIso) return false;
  const lastMs = Date.parse(lastSentIso);
  if (!Number.isFinite(lastMs)) return false;
  return nowMs - lastMs < cooldownHours * 3600 * 1000;
}

function extractRateForSnapshot(
  divineSnap: NotifySnapshotPoint | null,
  exaltedSnap: NotifySnapshotPoint | null,
  chaosSnap: NotifySnapshotPoint | null
): { exPerDiv: number | null; chaosPerDiv: number | null } {
  let exPerDiv: number | null = null;
  let chaosPerDiv: number | null = null;

  if (divineSnap?.priceExalted && divineSnap.priceExalted > 0) {
    exPerDiv = divineSnap.priceExalted;
  } else if (exaltedSnap?.priceDivine && exaltedSnap.priceDivine > 0) {
    exPerDiv = 1 / exaltedSnap.priceDivine;
  }

  if (divineSnap?.priceChaos && divineSnap.priceChaos > 0) {
    chaosPerDiv = divineSnap.priceChaos;
  } else if (chaosSnap?.priceDivine && chaosSnap.priceDivine > 0) {
    chaosPerDiv = 1 / chaosSnap.priceDivine;
  }

  return { exPerDiv, chaosPerDiv };
}

export function extractMajorRates(items: NotifyItemState[]): MajorRateSnapshot {
  const map = new Map(items.map((i) => [i.itemId, i]));
  const div = map.get("currency:divine-orb");
  const ex = map.get("currency:exalted-orb");
  const ch = map.get("currency:chaos-orb");

  const cur = extractRateForSnapshot(
    div?.latest ?? null,
    ex?.latest ?? null,
    ch?.latest ?? null
  );
  const prev = extractRateForSnapshot(
    div?.previous ?? null,
    ex?.previous ?? null,
    ch?.previous ?? null
  );
  const h24 = extractRateForSnapshot(
    div?.snapshot24h ?? null,
    ex?.snapshot24h ?? null,
    ch?.snapshot24h ?? null
  );

  return {
    exaltedPerDivine: cur.exPerDiv,
    chaosPerDivine: cur.chaosPerDiv,
    prevExaltedPerDivine: prev.exPerDiv,
    prevChaosPerDivine: prev.chaosPerDiv,
    exaltedChangePrevPercent: pctDiff(cur.exPerDiv, prev.exPerDiv),
    chaosChangePrevPercent: pctDiff(cur.chaosPerDiv, prev.chaosPerDiv),
    exaltedChange24hPercent: pctDiff(cur.exPerDiv, h24.exPerDiv),
    chaosChange24hPercent: pctDiff(cur.chaosPerDiv, h24.chaosPerDiv),
  };
}

export function evaluateHourlyAlerts(params: {
  items: NotifyItemState[];
  watchlist: WatchlistRuleInput[];
  recentLogs: Map<string, string>;
  evEntries?: EvDigestEntry[];
  metaTrend?: MetaBuildDigestSummary | null;
  now?: Date;
  config?: Partial<NotifyConfig>;
}): HourlyEvaluationResult {
  const cfg: NotifyConfig = { ...DEFAULT_NOTIFY_CONFIG, ...params.config };
  const nowMs = (params.now ?? new Date()).getTime();
  const itemMap = new Map(params.items.map((i) => [i.itemId, i]));

  const rates = extractMajorRates(params.items);
  const rateAlerts: TriggeredRateAlert[] = [];
  const dedupeEntries: HourlyEvaluationResult["dedupeEntries"] = [];

  if (
    rates.exaltedPerDivine !== null &&
    rates.prevExaltedPerDivine !== null &&
    rates.exaltedChangePrevPercent !== null &&
    Math.abs(rates.exaltedChangePrevPercent) >= cfg.rateChangeThresholdPercent
  ) {
    const key = "rate:divine-exalted";
    if (!isInCooldown(key, params.recentLogs, cfg.rateCooldownHours, nowMs)) {
      rateAlerts.push({
        dedupeKey: key,
        pairLabel: "1 Divine → Exalted",
        currentRate: rates.exaltedPerDivine,
        previousRate: rates.prevExaltedPerDivine,
        changePercent: rates.exaltedChangePrevPercent,
        unit: "ex",
      });
      dedupeEntries.push({
        dedupeKey: key,
        kind: "rate",
        summary: `Divine/Exalted ${formatPercent(rates.exaltedChangePrevPercent)}`,
      });
    }
  }

  if (
    rates.chaosPerDivine !== null &&
    rates.prevChaosPerDivine !== null &&
    rates.chaosChangePrevPercent !== null &&
    Math.abs(rates.chaosChangePrevPercent) >= cfg.rateChangeThresholdPercent
  ) {
    const key = "rate:divine-chaos";
    if (!isInCooldown(key, params.recentLogs, cfg.rateCooldownHours, nowMs)) {
      rateAlerts.push({
        dedupeKey: key,
        pairLabel: "1 Divine → Chaos",
        currentRate: rates.chaosPerDivine,
        previousRate: rates.prevChaosPerDivine,
        changePercent: rates.chaosChangePrevPercent,
        unit: "c",
      });
      dedupeEntries.push({
        dedupeKey: key,
        kind: "rate",
        summary: `Divine/Chaos ${formatPercent(rates.chaosChangePrevPercent)}`,
      });
    }
  }

  const moverCandidates: TriggeredMoverAlert[] = [];
  const equipmentCandidates: TriggeredMoverAlert[] = [];

  for (const item of params.items) {
    if (item.latest.lowConfidence) continue;
    const currentDiv = item.latest.priceDivine;
    if (currentDiv === null) continue;

    const baselineSnap = item.snapshot24h ?? item.previous;
    if (!baselineSnap || baselineSnap.priceDivine === null) continue;
    const basisLabel: "24h" | "前回比" = item.snapshot24h ? "24h" : "前回比";

    if (isEquipmentCategory(item.category)) {
      if (currentDiv < cfg.equipmentMinPriceDivine) continue;
      if (
        item.latest.listingCount === null ||
        item.latest.listingCount < cfg.equipmentMinListingCount
      ) {
        continue;
      }

      const deltaDiv =
        Math.round((currentDiv - baselineSnap.priceDivine) * 10000) / 10000;
      if (Math.abs(deltaDiv) < cfg.equipmentMinDeltaDivine) continue;

      const change = pctDiff(currentDiv, baselineSnap.priceDivine);
      if (change === null || Math.abs(change) < cfg.equipmentThresholdPercent) {
        continue;
      }

      const direction: "up" | "down" = change >= 0 ? "up" : "down";
      const key = `equip:${item.itemId}:${direction}`;
      if (isInCooldown(key, params.recentLogs, cfg.alertCooldownHours, nowMs)) {
        continue;
      }

      equipmentCandidates.push({
        dedupeKey: key,
        itemId: item.itemId,
        displayName: formatItemDisplay(item),
        currentDivine: currentDiv,
        baselineDivine: baselineSnap.priceDivine,
        deltaDivine: deltaDiv,
        changePercent: change,
        basisLabel,
        direction,
      });
      continue;
    }

    if (currentDiv < cfg.moverMinPriceDivine) continue;

    const change = pctDiff(currentDiv, baselineSnap.priceDivine);
    if (change === null || Math.abs(change) < cfg.moverThresholdPercent) {
      continue;
    }

    const direction: "up" | "down" = change >= 0 ? "up" : "down";
    const key = `mover:${item.itemId}:${direction}`;
    if (isInCooldown(key, params.recentLogs, cfg.alertCooldownHours, nowMs)) {
      continue;
    }

    moverCandidates.push({
      dedupeKey: key,
      itemId: item.itemId,
      displayName: formatItemDisplay(item),
      currentDivine: currentDiv,
      baselineDivine: baselineSnap.priceDivine,
      deltaDivine:
        Math.round((currentDiv - baselineSnap.priceDivine) * 10000) / 10000,
      changePercent: change,
      basisLabel,
      direction,
    });
  }

  const gainers = moverCandidates
    .filter((m) => m.direction === "up")
    .sort((a, b) => b.changePercent - a.changePercent)
    .slice(0, cfg.maxMoversPerSide);

  const losers = moverCandidates
    .filter((m) => m.direction === "down")
    .sort((a, b) => a.changePercent - b.changePercent)
    .slice(0, cfg.maxMoversPerSide);

  const equipmentGainers = equipmentCandidates
    .filter((m) => m.direction === "up")
    .sort((a, b) => b.changePercent - a.changePercent)
    .slice(0, cfg.maxEquipmentMoversPerSide);

  const equipmentLosers = equipmentCandidates
    .filter((m) => m.direction === "down")
    .sort((a, b) => a.changePercent - b.changePercent)
    .slice(0, cfg.maxEquipmentMoversPerSide);

  for (const m of [...gainers, ...losers, ...equipmentGainers, ...equipmentLosers]) {
    dedupeEntries.push({
      dedupeKey: m.dedupeKey,
      kind: "mover",
      summary: `${m.displayName} ${formatPercent(m.changePercent)}`,
    });
  }

  const watchAlerts: TriggeredWatchAlert[] = [];
  for (const rule of params.watchlist) {
    if (!rule.enabled) continue;
    const item = itemMap.get(rule.itemId);
    if (!item) continue;

    const currentPrice = getPriceByAxis(item.latest, rule.axis);
    if (currentPrice === null) continue;

    const hit =
      rule.direction === "below"
        ? currentPrice <= rule.threshold
        : currentPrice >= rule.threshold;
    if (!hit) continue;

    const key = `watch:${rule.id}`;
    if (isInCooldown(key, params.recentLogs, cfg.alertCooldownHours, nowMs)) {
      continue;
    }

    const displayName = formatItemDisplay(item);
    watchAlerts.push({
      dedupeKey: key,
      ruleId: rule.id,
      itemId: rule.itemId,
      displayName,
      axis: rule.axis,
      direction: rule.direction,
      threshold: rule.threshold,
      currentPrice,
      note: rule.note,
    });
    dedupeEntries.push({
      dedupeKey: key,
      kind: "watch",
      summary: `${displayName} ${formatPrice(currentPrice)} ${AXIS_UNIT[rule.axis]}`,
    });
  }

  // 毎時EV通知は確定変換（conversion）かつ流動性十分のみ対象（仮率のボスEVはダイジェスト限定）
  const evAlerts: EvDigestEntry[] = [];
  for (const ev of params.evEntries ?? []) {
    if (ev.kind !== "conversion" || ev.estimated || ev.lowConfidence) continue;
    if (ev.profitDivine < cfg.evAlertMinProfitDivine) continue;
    if ((ev.marginPercent ?? 0) < cfg.evAlertMinMarginPercent) continue;

    const key = `ev:${ev.id}`;
    if (isInCooldown(key, params.recentLogs, cfg.alertCooldownHours, nowMs)) {
      continue;
    }

    evAlerts.push(ev);
    dedupeEntries.push({
      dedupeKey: key,
      kind: "ev",
      summary: `${ev.name} ${formatSignedDivineDelta(ev.profitDivine)}`,
    });
  }

  return {
    rates,
    rateAlerts,
    gainers,
    losers,
    equipmentGainers,
    equipmentLosers,
    watchAlerts,
    evAlerts,
    dedupeEntries,
  };
}

export function buildHourlyAlertPayload(params: {
  leagueName: string;
  evaluation: HourlyEvaluationResult;
  now?: Date;
}): DiscordWebhookPayload | null {
  const { evaluation, leagueName } = params;
  const timestamp = (params.now ?? new Date()).toISOString();
  const embeds: DiscordEmbed[] = [];
  const equipGainers = evaluation.equipmentGainers ?? [];
  const equipLosers = evaluation.equipmentLosers ?? [];
  const evAlerts = evaluation.evAlerts ?? [];

  if (evaluation.rateAlerts.length > 0) {
    const lines = evaluation.rateAlerts.map(
      (r) =>
        `• **${r.pairLabel}**: ${formatPrice(r.previousRate)} → **${formatPrice(r.currentRate)} ${r.unit}** (${formatPercent(r.changePercent)})`
    );
    embeds.push({
      title: `💱 主要レート急変アラート [${leagueName}]`,
      description: lines.join("\n"),
      color: COLOR_GOLD,
      footer: { text: "PoE2 Toolkit • 前回取得比 ±3%以上" },
      timestamp,
    });
  }

  if (
    evaluation.gainers.length > 0 ||
    evaluation.losers.length > 0 ||
    equipGainers.length > 0 ||
    equipLosers.length > 0
  ) {
    const fields: DiscordEmbedField[] = [];
    if (evaluation.gainers.length > 0) {
      fields.push({
        name: "📈 急騰アイテム（消耗品・素材）",
        value: evaluation.gainers
          .map(
            (m) =>
              `• **${m.displayName}**: ${formatPrice(m.currentDivine)} div (**${formatPercent(m.changePercent)}** / ${m.basisLabel})`
          )
          .join("\n")
          .slice(0, 1024),
      });
    }
    if (evaluation.losers.length > 0) {
      fields.push({
        name: "📉 急落アイテム（消耗品・素材）",
        value: evaluation.losers
          .map(
            (m) =>
              `• **${m.displayName}**: ${formatPrice(m.currentDivine)} div (**${formatPercent(m.changePercent)}** / ${m.basisLabel})`
          )
          .join("\n")
          .slice(0, 1024),
      });
    }
    if (equipGainers.length > 0) {
      fields.push({
        name: "⚔️ 装備・高額品 急騰 TOP3",
        value: equipGainers
          .map((m) => {
            const deltaText =
              m.deltaDivine !== undefined
                ? ` / ${formatSignedDivineDelta(m.deltaDivine)}`
                : "";
            return `• **${m.displayName}**: ${formatPrice(m.currentDivine)} div (**${formatPercent(m.changePercent)}**${deltaText} / ${m.basisLabel})`;
          })
          .join("\n")
          .slice(0, 1024),
      });
    }
    if (equipLosers.length > 0) {
      fields.push({
        name: "🛡️ 装備・高額品 急落 TOP3",
        value: equipLosers
          .map((m) => {
            const deltaText =
              m.deltaDivine !== undefined
                ? ` / ${formatSignedDivineDelta(m.deltaDivine)}`
                : "";
            return `• **${m.displayName}**: ${formatPrice(m.currentDivine)} div (**${formatPercent(m.changePercent)}**${deltaText} / ${m.basisLabel})`;
          })
          .join("\n")
          .slice(0, 1024),
      });
    }

    const totalUp = evaluation.gainers.length + equipGainers.length;
    const totalDown = evaluation.losers.length + equipLosers.length;
    embeds.push({
      title: `🚨 相場急変アラート [${leagueName}]`,
      color: totalUp >= totalDown ? COLOR_GREEN : COLOR_RED,
      fields,
      footer: {
        text: "PoE2 Toolkit • 消耗品(±15%) / 装備(1 div以上・±15% & ±0.2 div以上)・12hクールダウン",
      },
      timestamp,
    });
  }

  if (evAlerts.length > 0) {
    const lines = evAlerts.map((e) => {
      const margin = e.marginPercent !== null ? formatPercent(e.marginPercent) : "—";
      return `• **${e.name}**: 原価 ${formatPrice(e.costDivine)} → 売値 ${formatPrice(e.expectedValueDivine)} div (**${formatSignedDivineDelta(e.profitDivine)}** / ${margin})`;
    });
    embeds.push({
      title: `⚖️ 変換差益チャンス [${leagueName}]`,
      description: lines.join("\n").slice(0, 4000),
      color: COLOR_PURPLE,
      footer: { text: "PoE2 Toolkit • 利益+0.3 div以上 & 利益率+10%以上（12hクールダウン）" },
      timestamp,
    });
  }

  if (evaluation.watchAlerts.length > 0) {
    const lines = evaluation.watchAlerts.map((w) => {
      const cond =
        w.direction === "below"
          ? `${formatPrice(w.threshold)} ${AXIS_UNIT[w.axis]} 以下`
          : `${formatPrice(w.threshold)} ${AXIS_UNIT[w.axis]} 以上`;
      const memo = w.note ? ` — ${w.note}` : "";
      return `• **${w.displayName}**: 現在 **${formatPrice(w.currentPrice)} ${AXIS_UNIT[w.axis]}**（条件: ${cond}）${memo}`;
    });

    embeds.push({
      title: `🔔 ウォッチリスト価格到達 [${leagueName}]`,
      description: lines.join("\n").slice(0, 4000),
      color: COLOR_BLUE,
      footer: { text: "PoE2 Toolkit • Watchlist Alert" },
      timestamp,
    });
  }

  if (embeds.length === 0) return null;

  return {
    username: "PoE2 Toolkit Bot",
    embeds,
  };
}

export function buildDigestPayload(params: {
  leagueName: string;
  items: NotifyItemState[];
  topFarms: FarmDigestEntry[];
  evEntries?: EvDigestEntry[];
  now?: Date;
  config?: Partial<NotifyConfig>;
}): DiscordWebhookPayload {
  const cfg: NotifyConfig = { ...DEFAULT_NOTIFY_CONFIG, ...params.config };
  const timestamp = (params.now ?? new Date()).toISOString();
  const rates = extractMajorRates(params.items);

  const exRateText =
    rates.exaltedPerDivine !== null
      ? `**${formatPrice(rates.exaltedPerDivine)} ex**${
          rates.exaltedChange24hPercent !== null
            ? ` (24h: ${formatPercent(rates.exaltedChange24hPercent)})`
            : ""
        }`
      : "—";
  const chaosRateText =
    rates.chaosPerDivine !== null
      ? `**${formatPrice(rates.chaosPerDivine)} c**${
          rates.chaosChange24hPercent !== null
            ? ` (24h: ${formatPercent(rates.chaosChange24hPercent)})`
            : ""
        }`
      : "—";

  const rankedConsumables = params.items
    .filter(
      (i) =>
        !isEquipmentCategory(i.category) &&
        !i.latest.lowConfidence &&
        i.latest.priceDivine !== null &&
        i.latest.priceDivine >= 0.05
    )
    .map((i) => {
      const db24h =
        i.snapshot24h?.priceDivine && i.latest.priceDivine
          ? pctDiff(i.latest.priceDivine, i.snapshot24h.priceDivine)
          : null;
      const change = db24h ?? i.sparklineChange7d;
      const basis = db24h !== null ? "24h" : "7d";
      return { item: i, change, basis };
    })
    .filter((entry): entry is { item: NotifyItemState; change: number; basis: string } =>
      entry.change !== null && Number.isFinite(entry.change)
    );

  const topGainers = [...rankedConsumables]
    .filter((r) => r.change > 0)
    .sort((a, b) => b.change - a.change)
    .slice(0, 5);

  const topLosers = [...rankedConsumables]
    .filter((r) => r.change < 0)
    .sort((a, b) => a.change - b.change)
    .slice(0, 5);

  const rankedEquipment = params.items
    .filter(
      (i) =>
        isEquipmentCategory(i.category) &&
        !i.latest.lowConfidence &&
        i.latest.listingCount !== null &&
        i.latest.listingCount >= cfg.equipmentMinListingCount &&
        i.latest.priceDivine !== null &&
        i.latest.priceDivine >= cfg.equipmentMinPriceDivine
    )
    .map((i) => {
      const currentDiv = i.latest.priceDivine!;
      if (i.snapshot24h?.priceDivine && i.snapshot24h.priceDivine > 0) {
        const change = pctDiff(currentDiv, i.snapshot24h.priceDivine);
        const deltaDivine =
          Math.round((currentDiv - i.snapshot24h.priceDivine) * 10000) / 10000;
        return { item: i, change, deltaDivine, basis: "24h" };
      }
      if (i.sparklineChange7d !== null && Number.isFinite(i.sparklineChange7d)) {
        const change = i.sparklineChange7d;
        const denom = 1 + change / 100;
        const estBase = denom > 0.01 ? currentDiv / denom : 0;
        const deltaDivine =
          Math.round((currentDiv - estBase) * 10000) / 10000;
        return { item: i, change, deltaDivine, basis: "7d" };
      }
      return { item: i, change: null, deltaDivine: null, basis: "7d" };
    })
    .filter(
      (
        entry
      ): entry is {
        item: NotifyItemState;
        change: number;
        deltaDivine: number;
        basis: string;
      } =>
        entry.change !== null &&
        entry.deltaDivine !== null &&
        Number.isFinite(entry.change) &&
        Math.abs(entry.change) >= cfg.equipmentThresholdPercent &&
        Math.abs(entry.deltaDivine) >= cfg.equipmentMinDeltaDivine
    );

  const topEquipGainers = [...rankedEquipment]
    .filter((r) => r.change > 0)
    .sort((a, b) => b.change - a.change)
    .slice(0, cfg.maxEquipmentMoversPerSide);

  const topEquipLosers = [...rankedEquipment]
    .filter((r) => r.change < 0)
    .sort((a, b) => a.change - b.change)
    .slice(0, cfg.maxEquipmentMoversPerSide);

  const fields: DiscordEmbedField[] = [
    {
      name: "💰 主要カレンシーレート（1 Divine あたり）",
      value: `• Exalted Orb: ${exRateText}\n• Chaos Orb: ${chaosRateText}`,
    },
    {
      name: "📈 消耗品・素材 値上がり TOP5",
      value:
        topGainers.length > 0
          ? topGainers
              .map(
                (r, idx) =>
                  `${idx + 1}. **${formatItemDisplay(r.item)}** — ${formatPrice(r.item.latest.priceDivine)} div (**${formatPercent(r.change)}** / ${r.basis})`
              )
              .join("\n")
              .slice(0, 1024)
          : "該当データなし",
    },
    {
      name: "📉 消耗品・素材 値下がり TOP5",
      value:
        topLosers.length > 0
          ? topLosers
              .map(
                (r, idx) =>
                  `${idx + 1}. **${formatItemDisplay(r.item)}** — ${formatPrice(r.item.latest.priceDivine)} div (**${formatPercent(r.change)}** / ${r.basis})`
              )
              .join("\n")
              .slice(0, 1024)
          : "該当データなし",
    },
    {
      name: "⚔️ 装備・高額品 値上がり TOP3",
      value:
        topEquipGainers.length > 0
          ? topEquipGainers
              .map(
                (r, idx) =>
                  `${idx + 1}. **${formatItemDisplay(r.item)}** — ${formatPrice(r.item.latest.priceDivine)} div (**${formatPercent(r.change)}** / ${formatSignedDivineDelta(r.deltaDivine)} / ${r.basis})`
              )
              .join("\n")
              .slice(0, 1024)
          : "該当なし（1 div以上 / ±15% & ±0.2 div以上）",
    },
    {
      name: "🛡️ 装備・高額品 値下がり TOP3",
      value:
        topEquipLosers.length > 0
          ? topEquipLosers
              .map(
                (r, idx) =>
                  `${idx + 1}. **${formatItemDisplay(r.item)}** — ${formatPrice(r.item.latest.priceDivine)} div (**${formatPercent(r.change)}** / ${formatSignedDivineDelta(r.deltaDivine)} / ${r.basis})`
              )
              .join("\n")
              .slice(0, 1024)
          : "該当なし（1 div以上 / ±15% & ±0.2 div以上）",
    },
  ];

  if (params.evEntries && params.evEntries.length > 0) {
    const convLines = params.evEntries
      .filter((e) => e.kind === "conversion")
      .slice(0, 3)
      .map((e) => {
        const margin = e.marginPercent !== null ? formatPercent(e.marginPercent) : "—";
        const lowTag = e.lowConfidence ? " (低流動)" : "";
        return `• **${e.name}**: 原価 ${formatPrice(e.costDivine)} → ${formatPrice(e.expectedValueDivine)} div (**${formatSignedDivineDelta(e.profitDivine)}** / ${margin})${lowTag}`;
      });

    const bossLines = params.evEntries
      .filter((e) => e.kind === "boss")
      .slice(0, 3)
      .map((e) => {
        const margin = e.marginPercent !== null ? formatPercent(e.marginPercent) : "—";
        const estTag = e.estimated ? " ※仮率" : "";
        const lowTag = e.lowConfidence ? " (低流動)" : "";
        return `• **${e.name}**: 入場 ${formatPrice(e.costDivine)} → EV ${formatPrice(e.expectedValueDivine)} div (**${formatSignedDivineDelta(e.profitDivine)}** / ${margin}${estTag})${lowTag}`;
      });

    const combined = [...convLines, ...bossLines];
    if (combined.length > 0) {
      fields.push({
        name: "⚖️ ボス期待値＆変換チャンス",
        value: combined.join("\n").slice(0, 1024),
      });
    }
  }

  if (
    params.metaTrend &&
    (params.metaTrend.rising.length > 0 || params.metaTrend.topClasses.length > 0)
  ) {
    const fmtMeta = (e: MetaBuildDigestEntry): string => {
      if (e.deltaPercentPoints !== null && e.basisLabel) {
        const sign = e.deltaPercentPoints >= 0 ? "+" : "";
        return `**${e.name}** ${e.percentage.toFixed(1)}% (${sign}${e.deltaPercentPoints.toFixed(2)}pt / ${e.basisLabel})`;
      }
      const arrow = e.trend > 0 ? "↑" : e.trend < 0 ? "↓" : "→";
      return `**${e.name}** ${e.percentage.toFixed(1)}% (${arrow})`;
    };
    const lines: string[] = [];
    if (params.metaTrend.rising.length > 0) {
      lines.push(`• 上昇中: ${params.metaTrend.rising.map(fmtMeta).join(" / ")}`);
    }
    if (params.metaTrend.topClasses.length > 0) {
      lines.push(`• シェア上位: ${params.metaTrend.topClasses.map(fmtMeta).join(" / ")}`);
    }
    const countLabel =
      params.metaTrend.totalBuilds > 0
        ? `（${params.metaTrend.totalBuilds.toLocaleString("en-US")}キャラ集計）`
        : "";
    fields.push({
      name: `🔮 メタビルド採用トレンド${countLabel}`,
      value: lines.join("\n").slice(0, 1024),
    });
  }

  if (params.topFarms.length > 0) {
    fields.push({
      name: "🌾 最新相場ベース おいしいファーム時給 TOP3",
      value: params.topFarms
        .slice(0, 3)
        .map((f, idx) => {
          const roi = f.roiPercent !== null ? `ROI ${formatPercent(f.roiPercent)}` : "ROI —";
          const lowTag = f.lowSample ? " (サンプル少)" : "";
          return `${idx + 1}. **${f.name}** — **${formatPrice(f.profitPerHourDivine)} div/h** (${roi} / ${f.totalRuns}周${lowTag})`;
        })
        .join("\n")
        .slice(0, 1024),
    });
  }

  return {
    username: "PoE2 Toolkit Bot",
    embeds: [
      {
        title: `📊 PoE2 定時相場＆ファームダイジェスト [${params.leagueName}]`,
        color: COLOR_GOLD,
        fields,
        footer: { text: "PoE2 Toolkit • 1日2回 総合ダイジェスト (JST 08:00 / 20:00)" },
        timestamp,
      },
    ],
  };
}

export function buildTestWebhookPayload(leagueName: string): DiscordWebhookPayload {
  return {
    username: "PoE2 Toolkit Bot",
    embeds: [
      {
        title: "✅ Discord Webhook 接続テスト成功",
        description: `**PoE2 Toolkit** からの通知設定が完了しました。\n対象リーグ: **${leagueName}**\n\n• 毎時チェック：消耗品急変 (±15%)・装備高額品急変 (1 div以上 / ±15% & ±0.2 div以上)・変換差益 (+0.3 div & +10%以上)・主要レート急変 (±3%)・ウォッチリスト到達時のみ通知\n• 定期ダイジェスト：毎日 JST 08:00 / 20:00 に消耗品TOP5・装備TOP3・ボスEV＆変換・ファーム時給TOP3を通知`,
        color: COLOR_GREEN,
        footer: { text: "PoE2 Toolkit" },
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

export function getJstDigestSlot(
  now: Date,
  digestHoursJst: number[] = DEFAULT_NOTIFY_CONFIG.digestHoursJst
): { isDigestHour: boolean; slotKey: string; jstHour: number } {
  const jst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const y = jst.getUTCFullYear();
  const m = String(jst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(jst.getUTCDate()).padStart(2, "0");
  const h = jst.getUTCHours();
  const hh = String(h).padStart(2, "0");
  return {
    isDigestHour: digestHoursJst.includes(h),
    slotKey: `digest:${y}-${m}-${d}:${hh}`,
    jstHour: h,
  };
}

export async function sendDiscordWebhook(
  webhookUrl: string,
  payload: DiscordWebhookPayload
): Promise<void> {
  const trimmed = webhookUrl.trim();
  if (!trimmed) {
    throw new Error("DISCORD_WEBHOOK_URL が設定されていません");
  }

  const res = await fetch(trimmed, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Discord Webhook failed: HTTP ${res.status} ${text}`);
  }
}
