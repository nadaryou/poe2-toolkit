"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  formatDisplayItemName,
  formatLocaleDateTime,
  getCategoryLabel,
} from "@/core/i18n/messages";
import {
  formatPercent,
  formatPrice,
  getPriceByAxis,
  type CurrencyAxis,
} from "@/core/price/analytics";
import type { PriceListItem, PriceListResponse } from "@/db/queries/prices";
import { useLocale } from "./LocaleContext";

type SortKey = "name" | "price" | "change24h" | "trend7d" | "volume";
type SortDir = "asc" | "desc";

const AXIS_LABELS: Record<CurrencyAxis, { label: string; unit: string }> = {
  divine: { label: "Divine", unit: "div" },
  exalted: { label: "Exalted", unit: "ex" },
  chaos: { label: "Chaos", unit: "c" },
};

function getChange24hByAxis(
  item: PriceListItem,
  axis: CurrencyAxis
): number | null {
  if (axis === "divine") return item.change24hDivine;
  if (axis === "exalted") return item.change24hExalted;
  return item.change24hChaos;
}

function getChangeClass(val: number | null): string {
  if (val === null || val === 0) return "muted";
  return val > 0 ? "up" : "down";
}

export function PriceTableClient({
  initialData,
}: {
  initialData: PriceListResponse;
}) {
  const { locale } = useLocale();
  const isJa = locale === "ja";

  const [data, setData] = useState<PriceListResponse>(initialData);
  const [isLoadingLeague, setIsLoadingLeague] = useState(false);
  const [axis, setAxis] = useState<CurrencyAxis>("divine");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [hideLowConfidence, setHideLowConfidence] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("price");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of data.items) {
      counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
    }
    const sorted = Array.from(counts.entries())
      .sort((a, b) => {
        if (a[0] === "currency") return -1;
        if (b[0] === "currency") return 1;
        return b[1] - a[1] || a[0].localeCompare(b[0]);
      })
      .map(([cat]) => cat);
    return ["all", ...sorted];
  }, [data.items]);

  async function handleLeagueChange(leagueId: string) {
    setIsLoadingLeague(true);
    try {
      const res = await fetch(
        `/api/prices?league=${encodeURIComponent(leagueId)}`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const nextData = (await res.json()) as PriceListResponse;
      setData(nextData);
      setCategory("all");
    } catch (error) {
      console.error("Failed to switch league:", error);
    } finally {
      setIsLoadingLeague(false);
    }
  }

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
  }

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = data.items.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (hideLowConfidence && item.lowConfidence) return false;
      if (q.length > 0) {
        const hitEn = item.nameEn.toLowerCase().includes(q);
        const hitJa = item.nameJa?.toLowerCase().includes(q) ?? false;
        if (!hitEn && !hitJa) return false;
      }
      return true;
    });

    const dir = sortDir === "asc" ? 1 : -1;

    return [...filtered].sort((a, b) => {
      if (sortKey === "name") {
        const nameA = formatDisplayItemName(a, locale).primary;
        const nameB = formatDisplayItemName(b, locale).primary;
        return nameA.localeCompare(nameB, locale) * dir;
      }

      const getVal = (row: PriceListItem): number | null => {
        if (sortKey === "price") return getPriceByAxis(row, axis);
        if (sortKey === "change24h") return getChange24hByAxis(row, axis);
        if (sortKey === "trend7d") return row.trend7d;
        return row.listingCount;
      };

      const av = getVal(a);
      const bv = getVal(b);
      if (av === null && bv === null) return a.nameEn.localeCompare(b.nameEn);
      if (av === null) return 1;
      if (bv === null) return -1;
      if (av !== bv) return (av - bv) * dir;
      return a.nameEn.localeCompare(b.nameEn);
    });
  }, [
    data.items,
    category,
    hideLowConfidence,
    search,
    sortKey,
    sortDir,
    axis,
    locale,
  ]);

  const sortMark = (key: SortKey) => {
    if (sortKey !== key) return "";
    return sortDir === "desc" ? " ▼" : " ▲";
  };

  return (
    <main className="container">
      <header className="header">
        <div>
          <h1 className="title">
            {isJa ? "PoE2 アイテム価格推移" : "PoE2 Price Tracker"}
          </h1>
          <p className="subtitle">
            {isJa ? "最終更新: " : "Last updated: "}
            {formatLocaleDateTime(data.lastUpdatedAt, locale)}
            {isLoadingLeague
              ? isJa
                ? " (読み込み中...)"
                : " (Loading...)"
              : ""}
          </p>
        </div>

        <div className="controls-top">
          {data.leagues.length > 0 && (
            <select
              className="select"
              aria-label={isJa ? "リーグ選択" : "Select League"}
              value={data.selectedLeague?.id ?? ""}
              onChange={(e) => handleLeagueChange(e.target.value)}
              disabled={isLoadingLeague}
            >
              {data.leagues.map((league) => (
                <option key={league.id} value={league.id}>
                  {league.name}
                </option>
              ))}
            </select>
          )}

          <div
            className="axis-group"
            role="group"
            aria-label={isJa ? "通貨軸切替" : "Currency axis"}
          >
            {(["divine", "exalted", "chaos"] as CurrencyAxis[]).map((key) => (
              <button
                key={key}
                type="button"
                className={`axis-btn ${axis === key ? "active" : ""}`}
                onClick={() => setAxis(key)}
              >
                {AXIS_LABELS[key].label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <section className="toolbar">
        <input
          type="search"
          className="input"
          placeholder={
            isJa
              ? "日本語名または英語名で検索 (例: 神のオーブ, Divine, エッセンス)"
              : "Search by English or Japanese name (e.g. Divine, Mirror, Essence)"
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <label className="toggle-label">
          <input
            type="checkbox"
            checked={hideLowConfidence}
            onChange={(e) => setHideLowConfidence(e.target.checked)}
          />
          {isJa ? "取引量少 (Low) を非表示" : "Hide low confidence"}
        </label>

        <span className="count-text">
          {isJa
            ? `${filteredItems.length} 件表示`
            : `${filteredItems.length} items`}
        </span>
      </section>

      <section className="tabs" style={{ marginBottom: "14px" }}>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`tab-btn ${category === cat ? "active" : ""}`}
            onClick={() => setCategory(cat)}
          >
            {getCategoryLabel(cat, locale)}
          </button>
        ))}
      </section>

      <section className="table-wrap">
        {filteredItems.length === 0 ? (
          <div className="empty">
            {isJa
              ? "該当するアイテムがありません。検索条件またはカテゴリを変更してください。"
              : "No matching items found. Adjust your search or category filter."}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th className="sortable" onClick={() => handleSort("name")}>
                  {isJa ? "アイテム" : "Item"}
                  {sortMark("name")}
                </th>
                <th
                  className="num sortable"
                  onClick={() => handleSort("price")}
                >
                  {isJa
                    ? `価格 (${AXIS_LABELS[axis].label})`
                    : `Price (${AXIS_LABELS[axis].label})`}
                  {sortMark("price")}
                </th>
                <th
                  className="num sortable"
                  onClick={() => handleSort("change24h")}
                >
                  {isJa ? "24h変動 (DB)" : "24h (DB)"}
                  {sortMark("change24h")}
                </th>
                <th
                  className="num sortable"
                  onClick={() => handleSort("trend7d")}
                >
                  {isJa ? "7日推移 (取得元)" : "7d (Source)"}
                  {sortMark("trend7d")}
                </th>
                <th
                  className="num sortable"
                  onClick={() => handleSort("volume")}
                >
                  {isJa ? "取引量" : "Volume"}
                  {sortMark("volume")}
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => {
                const price = getPriceByAxis(item, axis);
                const change24h = getChange24hByAxis(item, axis);
                const display = formatDisplayItemName(item, locale);
                return (
                  <tr key={item.itemId}>
                    <td>
                      <div className="item-cell">
                        {item.iconUrl ? (
                          <img
                            src={item.iconUrl}
                            alt=""
                            className="item-icon"
                            width={28}
                            height={28}
                          />
                        ) : (
                          <span className="item-icon" />
                        )}
                        <div className="item-name-stack">
                          <Link
                            href={`/items/${encodeURIComponent(item.itemId)}`}
                            className="item-link"
                          >
                            {display.primary}
                          </Link>
                          {display.secondary && (
                            <span className="item-sub-name">
                              {display.secondary}
                            </span>
                          )}
                        </div>
                        {item.lowConfidence && (
                          <span
                            className="badge-warn"
                            title={
                              isJa
                                ? "取引量が少なく相場が不安定な可能性があります"
                                : "Low trade volume"
                            }
                          >
                            Low
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="num">
                      <strong>{formatPrice(price)}</strong>
                      <span className="unit">{AXIS_LABELS[axis].unit}</span>
                    </td>
                    <td className={`num ${getChangeClass(change24h)}`}>
                      {formatPercent(change24h)}
                    </td>
                    <td className={`num ${getChangeClass(item.trend7d)}`}>
                      {formatPercent(item.trend7d)}
                    </td>
                    <td className="num muted">
                      {item.listingCount !== null
                        ? item.listingCount.toLocaleString("en-US")
                        : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
