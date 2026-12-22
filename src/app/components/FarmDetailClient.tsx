"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import type { BreakdownItem } from "@/core/farm/calculator";
import {
  formatDisplayItemName,
  formatLocaleDateTime,
  getDifficultyLabel,
  getMechanicLabel,
  getPhaseLabel,
} from "@/core/i18n/messages";
import type { Locale } from "@/core/i18n/types";
import {
  formatPercent,
  formatPrice,
  type CurrencyAxis,
} from "@/core/price/analytics";
import type {
  FarmDetailResponse,
  MarketItemOption,
} from "@/db/queries/farmDetail";
import type { FarmLineItem } from "@/db/schema";
import { useLocale } from "./LocaleContext";

interface DraftLineRow {
  uid: string;
  mode: "market" | "manual";
  itemId: string;
  label: string;
  qty: string;
  manualPrice: string;
  manualCurrency: CurrencyAxis;
}

const AXIS_LABELS: Record<CurrencyAxis, { label: string; unit: string }> = {
  divine: { label: "Divine", unit: "div" },
  exalted: { label: "Exalted", unit: "ex" },
  chaos: { label: "Chaos", unit: "c" },
};

let rowUidSeq = 1;
function createDraftRow(
  defaultItemId: string,
  mode: "market" | "manual" = "market"
): DraftLineRow {
  return {
    uid: `row-${rowUidSeq++}`,
    mode,
    itemId: defaultItemId,
    label: "",
    qty: "",
    manualPrice: "",
    manualCurrency: "exalted",
  };
}

function profitClass(val: number | null): string {
  if (val === null || val === 0) return "muted";
  return val > 0 ? "up" : "down";
}

function resolveDisplayLabel(
  itemId: string | null,
  fallbackLabel: string,
  itemMap: Map<string, MarketItemOption>,
  locale: Locale
): string {
  if (!itemId) return fallbackLabel;
  const info = itemMap.get(itemId);
  if (!info) return fallbackLabel;
  return formatDisplayItemName(info, locale).primary;
}

function BreakdownPanel({
  title,
  items,
  unit,
  emptyText,
  itemMap,
  locale,
}: {
  title: string;
  items: BreakdownItem[];
  unit: string;
  emptyText: string;
  itemMap: Map<string, MarketItemOption>;
  locale: Locale;
}) {
  return (
    <div className="panel-box">
      <h2 className="section-title" style={{ marginBottom: "12px" }}>
        {title}
      </h2>
      {items.length === 0 ? (
        <p className="muted" style={{ margin: 0, fontSize: "0.86rem" }}>
          {emptyText}
        </p>
      ) : (
        <div className="breakdown-list">
          {items.map((item) => (
            <div key={item.key} className="breakdown-item">
              <div className="breakdown-top">
                <span className="breakdown-label">
                  {resolveDisplayLabel(item.itemId, item.label, itemMap, locale)}
                  <span className="muted"> × {item.totalQty}</span>
                </span>
                <span className="num">
                  <strong>{formatPrice(item.totalValue)}</strong>
                  <span className="unit">{unit}</span>
                  <span className="muted"> ({item.sharePercent.toFixed(1)}%)</span>
                </span>
              </div>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{
                    width: `${Math.min(100, Math.max(0, item.sharePercent))}%`,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function LineItemsEditor({
  title,
  rows,
  marketItems,
  onChange,
  defaultItemId,
  locale,
}: {
  title: string;
  rows: DraftLineRow[];
  marketItems: MarketItemOption[];
  onChange: (next: DraftLineRow[]) => void;
  defaultItemId: string;
  locale: Locale;
}) {
  const isJa = locale === "ja";

  function updateRow(uid: string, patch: Partial<DraftLineRow>) {
    onChange(rows.map((r) => (r.uid === uid ? { ...r, ...patch } : r)));
  }

  function removeRow(uid: string) {
    onChange(rows.filter((r) => r.uid !== uid));
  }

  function addRow(mode: "market" | "manual") {
    onChange([...rows, createDraftRow(defaultItemId, mode)]);
  }

  return (
    <div className="line-editor">
      <div className="line-editor-head">
        <span className="field-label">{title}</span>
        <div className="line-editor-actions">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => addRow("market")}
            disabled={marketItems.length === 0}
          >
            {isJa ? "+ 相場アイテム追加" : "+ Add Market Item"}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => addRow("manual")}
          >
            {isJa ? "+ 手動入力追加" : "+ Add Manual Entry"}
          </button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="muted" style={{ margin: "4px 0 0", fontSize: "0.82rem" }}>
          {isJa
            ? "行がありません（必要に応じて上のボタンから追加してください）"
            : "No rows yet. Use the buttons above to add entries."}
        </p>
      ) : (
        <div className="line-rows">
          {rows.map((row) => (
            <div key={row.uid} className="line-row">
              <select
                className="select line-mode"
                value={row.mode}
                onChange={(e) =>
                  updateRow(row.uid, {
                    mode: e.target.value as "market" | "manual",
                  })
                }
              >
                <option value="market" disabled={marketItems.length === 0}>
                  {isJa ? "相場" : "Market"}
                </option>
                <option value="manual">{isJa ? "手動" : "Manual"}</option>
              </select>

              {row.mode === "market" ? (
                <select
                  className="select line-item"
                  value={row.itemId}
                  onChange={(e) =>
                    updateRow(row.uid, { itemId: e.target.value })
                  }
                >
                  {marketItems.map((item) => {
                    const disp = formatDisplayItemName(item, locale);
                    return (
                      <option key={item.id} value={item.id}>
                        {disp.secondary
                          ? `${disp.primary} (${disp.secondary})`
                          : disp.primary}
                      </option>
                    );
                  })}
                </select>
              ) : (
                <>
                  <input
                    type="text"
                    className="input line-item"
                    placeholder={
                      isJa ? "アイテム名 / 売却内容" : "Item name / Sale note"
                    }
                    value={row.label}
                    onChange={(e) =>
                      updateRow(row.uid, { label: e.target.value })
                    }
                  />
                  <input
                    type="number"
                    step="any"
                    min="0"
                    className="input line-price"
                    placeholder={isJa ? "単価" : "Unit price"}
                    value={row.manualPrice}
                    onChange={(e) =>
                      updateRow(row.uid, { manualPrice: e.target.value })
                    }
                  />
                  <select
                    className="select line-curr"
                    value={row.manualCurrency}
                    onChange={(e) =>
                      updateRow(row.uid, {
                        manualCurrency: e.target.value as CurrencyAxis,
                      })
                    }
                  >
                    <option value="divine">div</option>
                    <option value="exalted">ex</option>
                    <option value="chaos">c</option>
                  </select>
                </>
              )}

              <input
                type="number"
                step="any"
                min="0"
                className="input line-qty"
                placeholder={isJa ? "数量" : "Qty"}
                value={row.qty}
                onChange={(e) => updateRow(row.uid, { qty: e.target.value })}
              />

              <button
                type="button"
                className="btn-danger-ghost"
                aria-label={isJa ? "行を削除" : "Remove row"}
                onClick={() => removeRow(row.uid)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function toPayloadLineItems(rows: DraftLineRow[]): FarmLineItem[] {
  const result: FarmLineItem[] = [];
  for (const row of rows) {
    const qty = Number(row.qty);
    if (!Number.isFinite(qty) || qty <= 0) continue;

    if (row.mode === "market") {
      if (!row.itemId) continue;
      result.push({ itemId: row.itemId, qty });
    } else {
      const label = row.label.trim();
      const price = Number(row.manualPrice);
      if (!label || !Number.isFinite(price) || price < 0) continue;
      result.push({
        label,
        qty,
        manualPrice: price,
        manualCurrency: row.manualCurrency,
      });
    }
  }
  return result;
}

export function FarmDetailClient({
  initialData,
}: {
  initialData: FarmDetailResponse;
}) {
  const router = useRouter();
  const { locale } = useLocale();
  const isJa = locale === "ja";

  const [data, setData] = useState<FarmDetailResponse>(initialData);
  const [axis, setAxis] = useState<CurrencyAxis>("divine");
  const [isLoading, setIsLoading] = useState(false);

  const itemMap = useMemo(
    () => new Map(data.marketItems.map((item) => [item.id, item])),
    [data.marketItems]
  );

  const defaultCostItem =
    initialData.marketItems.find((i) => i.id === "currency:exalted-orb")?.id ??
    initialData.marketItems[0]?.id ??
    "";
  const defaultDropItem =
    initialData.marketItems.find((i) => i.id === "currency:divine-orb")?.id ??
    initialData.marketItems[0]?.id ??
    "";

  const [showLogForm, setShowLogForm] = useState(false);
  const [runCount, setRunCount] = useState("1");
  const [durationMinutes, setDurationMinutes] = useState(
    initialData.strategy.estimatedMinutesPerRun
      ? String(initialData.strategy.estimatedMinutesPerRun)
      : "10"
  );
  const [memo, setMemo] = useState("");
  const [costRows, setCostRows] = useState<DraftLineRow[]>(() => [
    createDraftRow(
      defaultCostItem,
      initialData.marketItems.length > 0 ? "market" : "manual"
    ),
  ]);
  const [dropRows, setDropRows] = useState<DraftLineRow[]>(() => [
    createDraftRow(
      defaultDropItem,
      initialData.marketItems.length > 0 ? "market" : "manual"
    ),
  ]);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const perf = data.performance[axis];
  const unit = AXIS_LABELS[axis].unit;

  async function reload(nextLeagueId?: string) {
    setIsLoading(true);
    try {
      const targetLeague = nextLeagueId ?? data.selectedLeague?.id ?? "";
      const params = targetLeague
        ? `?league=${encodeURIComponent(targetLeague)}`
        : "";
      const res = await fetch(
        `/api/farms/${encodeURIComponent(data.strategy.id)}${params}`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const updated = (await res.json()) as FarmDetailResponse;
      setData(updated);
    } catch (error) {
      console.error("Failed to reload farm detail:", error);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleLogSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!data.selectedLeague) {
      setFormError(
        isJa
          ? "対象リーグが存在しません。先に価格データを取り込んでください。"
          : "No active league found. Fetch price data first."
      );
      return;
    }

    const parsedRuns = Number(runCount);
    const parsedMinutes = Number(durationMinutes);
    if (!Number.isInteger(parsedRuns) || parsedRuns < 1) {
      setFormError(
        isJa
          ? "周回数は1以上の整数を入力してください。"
          : "Run count must be an integer >= 1."
      );
      return;
    }
    if (!Number.isFinite(parsedMinutes) || parsedMinutes <= 0) {
      setFormError(
        isJa
          ? "合計所要時間（分）は0より大きい値を入力してください。"
          : "Total duration (minutes) must be greater than 0."
      );
      return;
    }

    const costs = toPayloadLineItems(costRows);
    const drops = toPayloadLineItems(dropRows);

    setIsSubmitting(true);
    try {
      const res = await fetch(
        `/api/farms/${encodeURIComponent(data.strategy.id)}/logs`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            leagueId: data.selectedLeague.id,
            runCount: parsedRuns,
            durationMinutes: parsedMinutes,
            costs,
            drops,
            memo: memo.trim() || null,
          }),
        }
      );

      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }

      setMemo("");
      setCostRows([
        createDraftRow(
          defaultCostItem,
          data.marketItems.length > 0 ? "market" : "manual"
        ),
      ]);
      setDropRows([
        createDraftRow(
          defaultDropItem,
          data.marketItems.length > 0 ? "market" : "manual"
        ),
      ]);
      setShowLogForm(false);
      await reload();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : isJa
            ? "ログの登録に失敗しました。"
            : "Failed to save run log."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteLog(logId: number) {
    if (
      !window.confirm(
        isJa ? "この周回ログを削除しますか？" : "Delete this run log?"
      )
    ) {
      return;
    }
    try {
      const res = await fetch(
        `/api/farms/${encodeURIComponent(data.strategy.id)}/logs/${logId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await reload();
    } catch (error) {
      console.error("Failed to delete log:", error);
    }
  }

  async function handleDeleteStrategy() {
    if (
      !window.confirm(
        isJa
          ? `手法「${data.strategy.name}」と関連する周回ログをすべて削除しますか？`
          : `Delete strategy "${data.strategy.name}" and all its run logs?`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(
        `/api/farms/${encodeURIComponent(data.strategy.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      router.push("/farms");
      router.refresh();
    } catch (error) {
      console.error("Failed to delete strategy:", error);
    }
  }

  return (
    <main className="container">
      <div className="back-row">
        <Link href="/farms" className="back-link">
          {isJa ? "← ファーム比較へ戻る" : "← Back to Farm Comparator"}
        </Link>
      </div>

      <header className="header">
        <div>
          <h1 className="title">{data.strategy.name}</h1>
          <div className="tag-row" style={{ marginTop: "6px" }}>
            <span className="tag-pill">
              {getMechanicLabel(data.strategy.mechanic, locale)}
            </span>
            <span className="tag-pill">
              {isJa ? "時期: " : "Phase: "}
              {getPhaseLabel(data.strategy.leaguePhase, locale)}
            </span>
            <span className="tag-pill">
              {isJa ? "難易度: " : "Diff: "}
              {getDifficultyLabel(data.strategy.difficulty, locale)}
            </span>
            {data.strategy.estimatedMinutesPerRun !== null && (
              <span className="tag-pill">
                {isJa
                  ? `目安 ${data.strategy.estimatedMinutesPerRun}分/周`
                  : `Est. ${data.strategy.estimatedMinutesPerRun}m/run`}
              </span>
            )}
          </div>
          {data.strategy.notes && (
            <p className="subtitle" style={{ marginTop: "8px" }}>
              {data.strategy.notes}
            </p>
          )}
        </div>

        <div className="controls-top">
          {data.leagues.length > 0 && (
            <select
              className="select"
              aria-label={isJa ? "リーグ選択" : "Select league"}
              value={data.selectedLeague?.id ?? ""}
              onChange={(e) => reload(e.target.value)}
              disabled={isLoading}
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

          <button
            type="button"
            className="btn-primary"
            onClick={() => setShowLogForm((prev) => !prev)}
          >
            {showLogForm
              ? isJa
                ? "閉じる"
                : "Close"
              : isJa
                ? "+ 周回ログを記録"
                : "+ Log Runs"}
          </button>

          <button
            type="button"
            className="btn-danger-ghost"
            onClick={handleDeleteStrategy}
          >
            {isJa ? "手法削除" : "Delete"}
          </button>
        </div>
      </header>

      <section className="cards-grid">
        <div className="stat-card">
          <span className="card-label">
            {isJa ? "時給（純利益 / h）" : "Net Profit / Hour"}
          </span>
          <span className={`card-value ${profitClass(perf.profitPerHour)}`}>
            {formatPrice(perf.profitPerHour)}
            <span className="unit">{unit}/h</span>
          </span>
        </div>
        <div className="stat-card">
          <span className="card-label">
            {isJa ? "1周あたり純利益" : "Net Profit / Run"}
          </span>
          <span className={`card-value ${profitClass(perf.profitPerRun)}`}>
            {formatPrice(perf.profitPerRun)}
            <span className="unit">{unit}</span>
          </span>
        </div>
        <div className="stat-card">
          <span className="card-label">
            {isJa ? "総純利益 / ROI" : "Total Net Profit / ROI"}
          </span>
          <span className={`card-value ${profitClass(perf.netProfit)}`}>
            {formatPrice(perf.netProfit)}
            <span className="unit">{unit}</span>
          </span>
          <span className="muted" style={{ fontSize: "0.8rem" }}>
            ROI: {formatPercent(perf.roiPercent)} /{" "}
            {isJa ? "売上" : "Rev"} {formatPrice(perf.totalRevenue)} /{" "}
            {isJa ? "コスト" : "Cost"} {formatPrice(perf.totalCost)}
          </span>
        </div>
        <div className="stat-card">
          <span className="card-label">
            {isJa ? "記録サンプル数" : "Sample Size"}
          </span>
          <span className="card-value">
            {perf.totalRuns}
            <span className="unit">{isJa ? "周" : "runs"}</span>
          </span>
          <span className="muted" style={{ fontSize: "0.8rem" }}>
            {isJa
              ? `計 ${perf.totalMinutes} 分（${perf.logCount} ログ）`
              : `${perf.totalMinutes}m total (${perf.logCount} logs)`}
            {perf.lowSample && (
              <span className="badge-warn">
                {isJa ? "サンプル少" : "Low sample"}
              </span>
            )}
          </span>
        </div>
      </section>

      {showLogForm && (
        <section className="panel-box form-card">
          <h2 className="section-title" style={{ marginBottom: "12px" }}>
            {isJa
              ? `周回ログを記録（${data.selectedLeague?.name ?? "未選択"}）`
              : `Log Farm Runs (${data.selectedLeague?.name ?? "None"})`}
          </h2>
          <form onSubmit={handleLogSubmit} className="log-form">
            <div className="form-grid">
              <label className="field">
                <span className="field-label">
                  {isJa ? "周回数 (runs) *" : "Run Count *"}
                </span>
                <input
                  type="number"
                  min="1"
                  step="1"
                  className="input"
                  value={runCount}
                  onChange={(e) => setRunCount(e.target.value)}
                  required
                />
              </label>

              <label className="field">
                <span className="field-label">
                  {isJa ? "合計所要時間 (分) *" : "Total Duration (min) *"}
                </span>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  className="input"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  required
                />
              </label>

              <label className="field field-wide">
                <span className="field-label">{isJa ? "メモ" : "Memo"}</span>
                <input
                  type="text"
                  className="input"
                  placeholder={
                    isJa
                      ? "例: 10マップまとめ集計 / 高額レア売却込み"
                      : "e.g., 10 maps batch / included rare sale"
                  }
                  value={memo}
                  onChange={(e) => setMemo(e.target.value)}
                />
              </label>
            </div>

            <LineItemsEditor
              title={
                isJa
                  ? "投入コスト（Waystone / Tablet / 消費カレンシー等）"
                  : "Input Costs (Waystones, Tablets, Currency)"
              }
              rows={costRows}
              marketItems={data.marketItems}
              onChange={setCostRows}
              defaultItemId={defaultCostItem}
              locale={locale}
            />

            <LineItemsEditor
              title={
                isJa
                  ? "獲得ドロップ（カレンシー / 装備売却益等）"
                  : "Drops & Sales (Currency, Fragments, Gear sales)"
              }
              rows={dropRows}
              marketItems={data.marketItems}
              onChange={setDropRows}
              defaultItemId={defaultDropItem}
              locale={locale}
            />

            {formError && <p className="error-text">{formError}</p>}

            <div className="form-actions">
              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? isJa
                    ? "保存中..."
                    : "Saving..."
                  : isJa
                    ? "ログを保存"
                    : "Save Run Log"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="breakdown-grid">
        <BreakdownPanel
          title={isJa ? "収益内訳（ドロップ構成）" : "Revenue Breakdown (Drops)"}
          items={perf.dropBreakdown}
          unit={unit}
          emptyText={
            isJa ? "ドロップ記録がありません。" : "No drops recorded yet."
          }
          itemMap={itemMap}
          locale={locale}
        />
        <BreakdownPanel
          title={isJa ? "コスト内訳（投入資産）" : "Cost Breakdown (Inputs)"}
          items={perf.costBreakdown}
          unit={unit}
          emptyText={
            isJa ? "コスト記録がありません。" : "No costs recorded yet."
          }
          itemMap={itemMap}
          locale={locale}
        />
      </section>

      <section className="table-wrap" style={{ marginTop: "20px" }}>
        <div className="panel-head" style={{ padding: "14px 16px 0" }}>
          <h2 className="section-title">
            {isJa ? "周回ログ一覧" : "Run Logs"}
          </h2>
          <span className="muted" style={{ fontSize: "0.82rem" }}>
            {isJa ? `全 ${data.logs.length} 件` : `${data.logs.length} logs`}
          </span>
        </div>

        {data.logs.length === 0 ? (
          <div className="empty">
            {isJa
              ? "このリーグの周回ログがまだありません。「+ 周回ログを記録」から追加してください。"
              : "No logs for this league yet. Click '+ Log Runs' to add one."}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{isJa ? "記録日時" : "Recorded At"}</th>
                <th className="num">{isJa ? "周回 / 時間" : "Runs / Time"}</th>
                <th className="num">{isJa ? "コスト" : "Cost"}</th>
                <th className="num">{isJa ? "売上" : "Revenue"}</th>
                <th className="num">{isJa ? "純利益" : "Net Profit"}</th>
                <th className="num">{isJa ? "時給" : "Profit/h"}</th>
                <th>{isJa ? "内訳・メモ" : "Details & Memo"}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.logs.map((log) => {
                const ev = log.evaluated[axis];
                return (
                  <tr key={log.id}>
                    <td>{formatLocaleDateTime(log.recordedAt, locale, true)}</td>
                    <td className="num muted">
                      {log.runCount} {isJa ? "周" : "runs"} /{" "}
                      {log.durationMinutes}m
                    </td>
                    <td className="num muted">
                      {formatPrice(ev.totalCost)}
                      <span className="unit">{unit}</span>
                    </td>
                    <td className="num">
                      {formatPrice(ev.totalRevenue)}
                      <span className="unit">{unit}</span>
                    </td>
                    <td className={`num ${profitClass(ev.netProfit)}`}>
                      <strong>{formatPrice(ev.netProfit)}</strong>
                      <span className="unit">{unit}</span>
                    </td>
                    <td className={`num ${profitClass(ev.profitPerHour)}`}>
                      {formatPrice(ev.profitPerHour)}
                      <span className="unit">{unit}/h</span>
                    </td>
                    <td>
                      <div className="log-detail-cell">
                        {log.memo && <span>{log.memo}</span>}
                        <span className="strategy-note">
                          Drop:{" "}
                          {ev.dropDetails.length > 0
                            ? ev.dropDetails
                                .map(
                                  (d) =>
                                    `${resolveDisplayLabel(
                                      d.itemId,
                                      d.label,
                                      itemMap,
                                      locale
                                    )}×${d.qty}`
                                )
                                .join(", ")
                            : isJa
                              ? "なし"
                              : "None"}
                        </span>
                      </div>
                    </td>
                    <td className="num">
                      <button
                        type="button"
                        className="btn-danger-ghost"
                        onClick={() => handleDeleteLog(log.id)}
                      >
                        {isJa ? "削除" : "Delete"}
                      </button>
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
