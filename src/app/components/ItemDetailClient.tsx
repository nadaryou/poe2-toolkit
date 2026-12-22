"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  formatDisplayItemName,
  formatLocaleDateTime,
  getCategoryLabel,
} from "@/core/i18n/messages";
import type { Locale } from "@/core/i18n/types";
import {
  formatPercent,
  formatPrice,
  getPriceByAxis,
  type CurrencyAxis,
} from "@/core/price/analytics";
import type {
  ItemDetailResponse,
  PriceRange,
  SnapshotPoint,
} from "@/db/queries/itemDetail";
import { useLocale } from "./LocaleContext";

const AXIS_META: Record<
  CurrencyAxis,
  { labelJa: string; labelEn: string; unit: string }
> = {
  divine: { labelJa: "神のオーブ (Divine)", labelEn: "Divine Orb", unit: "div" },
  exalted: {
    labelJa: "高貴なオーブ (Exalted)",
    labelEn: "Exalted Orb",
    unit: "ex",
  },
  chaos: { labelJa: "混沌のオーブ (Chaos)", labelEn: "Chaos Orb", unit: "c" },
};

const RANGES: PriceRange[] = ["24h", "7d", "30d"];

function PriceChart({
  history,
  axis,
  locale,
}: {
  history: SnapshotPoint[];
  axis: CurrencyAxis;
  locale: Locale;
}) {
  const isJa = locale === "ja";
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = useMemo(() => {
    return history
      .map((snap) => ({
        snap,
        value: getPriceByAxis(snap, axis),
        timeMs: Date.parse(snap.fetchedAt),
      }))
      .filter(
        (p): p is { snap: SnapshotPoint; value: number; timeMs: number } =>
          p.value !== null && Number.isFinite(p.timeMs)
      );
  }, [history, axis]);

  if (points.length === 0) {
    return (
      <div className="empty">
        {isJa
          ? "この期間・通貨軸の価格履歴データがありません。"
          : "No price history data for this range and currency axis."}
      </div>
    );
  }

  const width = 820;
  const height = 260;
  const pad = { top: 20, right: 20, bottom: 34, left: 76 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const rawMin = Math.min(...points.map((p) => p.value));
  const rawMax = Math.max(...points.map((p) => p.value));
  let yMin = rawMin;
  let yMax = rawMax;

  if (yMin === yMax) {
    const delta = yMin === 0 ? 1 : Math.abs(yMin) * 0.05;
    yMin = Math.max(0, yMin - delta);
    yMax = yMax + delta;
  } else {
    const margin = (yMax - yMin) * 0.1;
    yMin = Math.max(0, yMin - margin);
    yMax = yMax + margin;
  }

  const minTime = points[0].timeMs;
  const maxTime = points[points.length - 1].timeMs;
  const timeSpan = maxTime - minTime;

  const coords = points.map((p, idx) => {
    const xRatio =
      points.length === 1
        ? 0.5
        : timeSpan > 0
          ? (p.timeMs - minTime) / timeSpan
          : idx / (points.length - 1);
    const yRatio = (p.value - yMin) / (yMax - yMin);
    return {
      ...p,
      x: pad.left + xRatio * plotW,
      y: pad.top + (1 - yRatio) * plotH,
    };
  });

  const linePath = coords
    .map(
      (c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`
    )
    .join(" ");

  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
          pad.top + plotH
        ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(
          1
        )} Z`
      : "";

  const activePoint =
    hoveredIdx !== null && coords[hoveredIdx]
      ? coords[hoveredIdx]
      : coords[coords.length - 1];

  const yTicks = [yMax, (yMax + yMin) / 2, yMin];

  return (
    <div>
      <div className="chart-readout">
        <span>
          <strong>
            {formatLocaleDateTime(activePoint.snap.fetchedAt, locale, true)}
          </strong>
        </span>
        <span>
          {isJa ? "価格: " : "Price: "}
          <strong className="accent-text">
            {formatPrice(activePoint.value)} {AXIS_META[axis].unit}
          </strong>
        </span>
        <span className="muted">
          {isJa ? "取引量: " : "Volume: "}
          {activePoint.snap.listingCount !== null
            ? activePoint.snap.listingCount.toLocaleString("en-US")
            : "—"}
        </span>
        {points.length < 2 && (
          <span className="muted">
            {isJa
              ? "（定期取得が複数回たまると折れ線推移が表示されます）"
              : "(A trend line will appear once multiple snapshots are collected)"}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label={isJa ? "価格推移チャート" : "Price history chart"}
        onMouseLeave={() => setHoveredIdx(null)}
      >
        <defs>
          <linearGradient id="priceAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d4a853" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#d4a853" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {yTicks.map((tick, i) => {
          const y = pad.top + (i / (yTicks.length - 1)) * plotH;
          return (
            <g key={i}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                stroke="#273042"
                strokeDasharray="4 4"
              />
              <text
                x={pad.left - 10}
                y={y + 4}
                textAnchor="end"
                fill="#93a0b8"
                fontSize="11"
              >
                {formatPrice(tick)}
              </text>
            </g>
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#priceAreaGrad)" />}
        {coords.length >= 2 && (
          <path
            d={linePath}
            fill="none"
            stroke="#d4a853"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        <line
          x1={activePoint.x}
          y1={pad.top}
          x2={activePoint.x}
          y2={pad.top + plotH}
          stroke="#d4a853"
          strokeOpacity="0.35"
          strokeDasharray="3 3"
        />

        {coords.map((c, idx) => (
          <g key={c.snap.id}>
            <circle
              cx={c.x}
              cy={c.y}
              r={activePoint.snap.id === c.snap.id ? 5 : 3}
              fill="#d4a853"
              stroke="#0e1117"
              strokeWidth="1.5"
            />
            <circle
              cx={c.x}
              cy={c.y}
              r={14}
              fill="transparent"
              style={{ cursor: "pointer" }}
              onMouseEnter={() => setHoveredIdx(idx)}
            />
          </g>
        ))}

        <text
          x={pad.left}
          y={height - 10}
          textAnchor="start"
          fill="#93a0b8"
          fontSize="11"
        >
          {formatLocaleDateTime(coords[0].snap.fetchedAt, locale, true)}
        </text>
        {coords.length > 1 && (
          <text
            x={width - pad.right}
            y={height - 10}
            textAnchor="end"
            fill="#93a0b8"
            fontSize="11"
          >
            {formatLocaleDateTime(
              coords[coords.length - 1].snap.fetchedAt,
              locale,
              true
            )}
          </text>
        )}
      </svg>
    </div>
  );
}

export function ItemDetailClient({
  initialData,
}: {
  initialData: ItemDetailResponse;
}) {
  const { locale } = useLocale();
  const isJa = locale === "ja";

  const [data, setData] = useState<ItemDetailResponse>(initialData);
  const [axis, setAxis] = useState<CurrencyAxis>("divine");
  const [isLoading, setIsLoading] = useState(false);

  async function reload(nextLeagueId?: string, nextRange?: PriceRange) {
    setIsLoading(true);
    try {
      const leagueParam = nextLeagueId ?? data.selectedLeague?.id ?? "";
      const rangeParam = nextRange ?? data.range;
      const params = new URLSearchParams();
      if (leagueParam) params.set("league", leagueParam);
      params.set("range", rangeParam);

      const res = await fetch(
        `/api/items/${encodeURIComponent(data.item.id)}?${params.toString()}`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const updated = (await res.json()) as ItemDetailResponse;
      setData(updated);
    } catch (error) {
      console.error("Failed to reload item detail:", error);
    } finally {
      setIsLoading(false);
    }
  }

  const recentSnapshots = useMemo(
    () => [...data.history].reverse().slice(0, 30),
    [data.history]
  );

  const display = formatDisplayItemName(data.item, locale);
  const axisLabel = isJa ? AXIS_META[axis].labelJa : AXIS_META[axis].labelEn;

  return (
    <main className="container">
      <div className="back-row">
        <Link href="/" className="back-link">
          {isJa ? "← 価格一覧へ戻る" : "← Back to Price Tracker"}
        </Link>
      </div>

      <header className="header">
        <div className="item-cell">
          {data.item.iconUrl && (
            <img
              src={data.item.iconUrl}
              alt=""
              width={44}
              height={44}
              className="detail-icon"
            />
          )}
          <div>
            <h1 className="title">{display.primary}</h1>
            <p className="subtitle">
              {display.secondary ? `${display.secondary} / ` : ""}
              {isJa ? "カテゴリ: " : "Category: "}
              {getCategoryLabel(data.item.category, locale)}
              {data.item.trend7d !== null && (
                <>
                  {" / "}
                  {isJa ? "7日推移(取得元): " : "7d Trend (Source): "}
                  <span className={data.item.trend7d >= 0 ? "up" : "down"}>
                    {formatPercent(data.item.trend7d)}
                  </span>
                </>
              )}
              {isLoading ? (isJa ? " (更新中...)" : " (Updating...)") : ""}
            </p>
          </div>
        </div>

        <div className="controls-top">
          {data.leagues.length > 0 && (
            <select
              className="select"
              aria-label={isJa ? "リーグ選択" : "Select League"}
              value={data.selectedLeague?.id ?? ""}
              onChange={(e) => reload(e.target.value, data.range)}
              disabled={isLoading}
            >
              {data.leagues.map((league) => (
                <option key={league.id} value={league.id}>
                  {league.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      <section className="cards-grid">
        {(["divine", "exalted", "chaos"] as CurrencyAxis[]).map((key) => {
          const val = data.latest ? getPriceByAxis(data.latest, key) : null;
          return (
            <button
              key={key}
              type="button"
              className={`price-card ${axis === key ? "active" : ""}`}
              onClick={() => setAxis(key)}
            >
              <span className="card-label">
                {isJa ? AXIS_META[key].labelJa : AXIS_META[key].labelEn}
              </span>
              <span className="card-value">
                {formatPrice(val)}
                <span className="unit">{AXIS_META[key].unit}</span>
              </span>
            </button>
          );
        })}
      </section>

      <section className="panel-box">
        <div className="panel-head">
          <h2 className="section-title">
            {isJa ? `価格推移 (${axisLabel})` : `Price History (${axisLabel})`}
          </h2>
          <div
            className="axis-group"
            role="group"
            aria-label={isJa ? "表示期間" : "Time range"}
          >
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                className={`axis-btn ${data.range === r ? "active" : ""}`}
                onClick={() => reload(data.selectedLeague?.id, r)}
                disabled={isLoading}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
        <PriceChart history={data.history} axis={axis} locale={locale} />
      </section>

      <section className="table-wrap" style={{ marginTop: "20px" }}>
        <div className="panel-head" style={{ padding: "14px 16px 0" }}>
          <h2 className="section-title">
            {isJa ? "直近スナップショット履歴" : "Recent Snapshots"}
          </h2>
          <span className="muted" style={{ fontSize: "0.82rem" }}>
            {isJa
              ? `最新 ${recentSnapshots.length} 件`
              : `Latest ${recentSnapshots.length}`}
          </span>
        </div>
        {recentSnapshots.length === 0 ? (
          <div className="empty">
            {isJa ? "スナップショット履歴がありません。" : "No snapshot history."}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{isJa ? "取得日時" : "Fetched At"}</th>
                <th className="num">Divine</th>
                <th className="num">Exalted</th>
                <th className="num">Chaos</th>
                <th className="num">{isJa ? "取引量" : "Volume"}</th>
                <th>{isJa ? "取得元" : "Source"}</th>
              </tr>
            </thead>
            <tbody>
              {recentSnapshots.map((snap) => (
                <tr key={snap.id}>
                  <td>{formatLocaleDateTime(snap.fetchedAt, locale, true)}</td>
                  <td className="num">{formatPrice(snap.priceDivine)}</td>
                  <td className="num">{formatPrice(snap.priceExalted)}</td>
                  <td className="num">{formatPrice(snap.priceChaos)}</td>
                  <td className="num muted">
                    {snap.listingCount !== null
                      ? snap.listingCount.toLocaleString("en-US")
                      : "—"}
                    {snap.lowConfidence && (
                      <span className="badge-warn">Low</span>
                    )}
                  </td>
                  <td className="muted">{snap.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
