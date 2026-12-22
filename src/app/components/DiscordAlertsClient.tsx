"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  formatDisplayItemName,
  formatLocaleDateTime,
} from "@/core/i18n/messages";
import { formatPrice, type CurrencyAxis } from "@/core/price/analytics";
import type { DiscordAlertsPageData } from "@/db/queries/discordAlerts";
import { useLocale } from "./LocaleContext";

const AXIS_UNIT: Record<CurrencyAxis, string> = {
  divine: "div",
  exalted: "ex",
  chaos: "c",
};

const KIND_LABELS: Record<string, { ja: string; en: string }> = {
  test: { ja: "テスト", en: "Test" },
  rate: { ja: "レート急変", en: "Rate Alert" },
  mover: { ja: "相場急変", en: "Mover Alert" },
  watch: { ja: "ウォッチ到達", en: "Watchlist" },
  digest: { ja: "定時ダイジェスト", en: "Digest" },
};

export function DiscordAlertsClient({
  initialData,
}: {
  initialData: DiscordAlertsPageData;
}) {
  const { locale } = useLocale();
  const isJa = locale === "ja";

  const [data, setData] = useState<DiscordAlertsPageData>(initialData);
  const [itemFilter, setItemFilter] = useState("");
  const [selectedItemId, setSelectedItemId] = useState(
    initialData.marketItems[0]?.id ?? ""
  );
  const [axis, setAxis] = useState<CurrencyAxis>("divine");
  const [direction, setDirection] = useState<"below" | "above">("below");
  const [threshold, setThreshold] = useState("1");
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [sendingMode, setSendingMode] = useState<string | null>(null);
  const [sendFeedback, setSendFeedback] = useState<string | null>(null);

  const filteredItems = useMemo(() => {
    const q = itemFilter.trim().toLowerCase();
    if (!q) return data.marketItems;
    return data.marketItems.filter(
      (item) =>
        item.nameEn.toLowerCase().includes(q) ||
        (item.nameJa?.toLowerCase().includes(q) ?? false) ||
        item.category.toLowerCase().includes(q)
    );
  }, [data.marketItems, itemFilter]);

  const effectiveSelectedId = useMemo(() => {
    if (filteredItems.some((i) => i.id === selectedItemId)) {
      return selectedItemId;
    }
    return filteredItems[0]?.id ?? "";
  }, [filteredItems, selectedItemId]);

  const selectedItemInfo = useMemo(
    () => data.marketItems.find((i) => i.id === effectiveSelectedId) ?? null,
    [data.marketItems, effectiveSelectedId]
  );

  async function handleAddRule(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!effectiveSelectedId) {
      setFormError(
        isJa ? "対象アイテムを選択してください。" : "Please select an item."
      );
      return;
    }

    const numThreshold = Number(threshold);
    if (!Number.isFinite(numThreshold) || numThreshold <= 0) {
      setFormError(
        isJa
          ? "目標価格は0より大きい数値で入力してください。"
          : "Threshold must be greater than 0."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/discord/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: effectiveSelectedId,
          axis,
          direction,
          threshold: numThreshold,
          note: note.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }
      const next = (await res.json()) as DiscordAlertsPageData;
      setData(next);
      setNote("");
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : isJa
            ? "登録に失敗しました。"
            : "Failed to add rule."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleToggleRule(id: number, enabled: boolean) {
    try {
      const res = await fetch(`/api/discord/watchlist/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const next = (await res.json()) as DiscordAlertsPageData;
      setData(next);
    } catch (error) {
      console.error("Failed to toggle rule:", error);
    }
  }

  async function handleDeleteRule(id: number) {
    try {
      const res = await fetch(`/api/discord/watchlist/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const next = (await res.json()) as DiscordAlertsPageData;
      setData(next);
    } catch (error) {
      console.error("Failed to delete rule:", error);
    }
  }

  async function handleManualSend(mode: "test" | "digest" | "hourly") {
    setSendingMode(mode);
    setSendFeedback(null);
    try {
      const res = await fetch("/api/discord/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const json = (await res.json()) as {
        error?: string;
        details?: string[];
        data?: DiscordAlertsPageData;
      };
      if (!res.ok) {
        throw new Error(json.error ?? `HTTP ${res.status}`);
      }
      if (json.data) setData(json.data);
      setSendFeedback(
        json.details?.join(" / ") ?? (isJa ? "送信完了しました" : "Sent")
      );
    } catch (error) {
      setSendFeedback(
        error instanceof Error
          ? error.message
          : isJa
            ? "送信に失敗しました"
            : "Send failed"
      );
    } finally {
      setSendingMode(null);
    }
  }

  return (
    <main className="container">
      <header className="header">
        <div>
          <h1 className="title">
            {isJa ? "Discord 通知・ウォッチリスト" : "Discord Alerts & Watchlist"}
          </h1>
          <p className="subtitle">
            {isJa ? "対象リーグ: " : "League: "}
            {data.league?.name ?? "—"} /{" "}
            {isJa ? "最終相場更新: " : "Market updated: "}
            {formatLocaleDateTime(data.priceUpdatedAt, locale)}
          </p>
        </div>

        <div className="controls-top">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => handleManualSend("test")}
            disabled={!data.webhookConfigured || sendingMode !== null}
          >
            {sendingMode === "test"
              ? isJa
                ? "送信中..."
                : "Sending..."
              : isJa
                ? "テスト通知を送信"
                : "Send Test"}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => handleManualSend("hourly")}
            disabled={!data.webhookConfigured || sendingMode !== null}
          >
            {sendingMode === "hourly"
              ? isJa
                ? "チェック中..."
                : "Checking..."
              : isJa
                ? "毎時アラートを手動チェック"
                : "Run Hourly Check"}
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => handleManualSend("digest")}
            disabled={!data.webhookConfigured || sendingMode !== null}
          >
            {sendingMode === "digest"
              ? isJa
                ? "送信中..."
                : "Sending..."
              : isJa
                ? "総合ダイジェストを今すぐ送信"
                : "Send Digest Now"}
          </button>
        </div>
      </header>

      {sendFeedback && (
        <section className="panel-box" style={{ marginBottom: "16px" }}>
          <span style={{ fontSize: "0.86rem" }}>{sendFeedback}</span>
        </section>
      )}

      <section className="cards-grid">
        <div className="stat-card">
          <span className="card-label">Discord Webhook</span>
          <span
            className={`card-value ${data.webhookConfigured ? "up" : "down"}`}
            style={{ fontSize: "1.05rem" }}
          >
            {data.webhookConfigured
              ? isJa
                ? "設定済み"
                : "Configured"
              : isJa
                ? "未設定"
                : "Not configured"}
          </span>
          <span className="muted" style={{ fontSize: "0.75rem" }}>
            {data.webhookMasked ??
              (isJa
                ? ".env に DISCORD_WEBHOOK_URL を設定してください"
                : "Set DISCORD_WEBHOOK_URL in .env")}
          </span>
        </div>

        <div className="stat-card">
          <span className="card-label">
            {isJa ? "自動アラート条件（毎時）" : "Hourly Alert Rules"}
          </span>
          <span className="card-value" style={{ fontSize: "1.05rem" }}>
            {isJa
              ? `レート ±${data.config.rateChangeThresholdPercent}% / 急変 ±${data.config.moverThresholdPercent}%`
              : `Rates ±${data.config.rateChangeThresholdPercent}% / Movers ±${data.config.moverThresholdPercent}%`}
          </span>
          <span className="muted" style={{ fontSize: "0.75rem" }}>
            {isJa
              ? `最低価格 ${data.config.moverMinPriceDivine} div 以上・クールダウン ${data.config.alertCooldownHours}h`
              : `Min ${data.config.moverMinPriceDivine} div • Cooldown ${data.config.alertCooldownHours}h`}
          </span>
        </div>

        <div className="stat-card">
          <span className="card-label">
            {isJa ? "定時ダイジェスト (JST)" : "Daily Digest (JST)"}
          </span>
          <span className="card-value accent-text" style={{ fontSize: "1.15rem" }}>
            {data.config.digestHoursJst
              .map((h) => `${String(h).padStart(2, "0")}:00`)
              .join(" / ")}
          </span>
          <span className="muted" style={{ fontSize: "0.75rem" }}>
            {isJa
              ? "主要レート + 値上がり/値下がりTOP5 + ファーム時給TOP3"
              : "Major rates + Top 5 Movers + Top 3 Farms"}
          </span>
        </div>

        <div className="stat-card">
          <span className="card-label">
            {isJa ? "ウォッチリスト登録数" : "Active Watchlist"}
          </span>
          <span className="card-value">
            {data.watchlist.filter((w) => w.enabled).length}
            <span className="unit">/ {data.watchlist.length}</span>
          </span>
          <span className="muted" style={{ fontSize: "0.75rem" }}>
            {isJa
              ? `現在条件到達中: ${data.watchlist.filter((w) => w.isTriggered).length} 件`
              : `Currently triggered: ${data.watchlist.filter((w) => w.isTriggered).length}`}
          </span>
        </div>
      </section>

      <section className="panel-box form-card">
        <h2 className="section-title" style={{ marginBottom: "12px" }}>
          {isJa
            ? "ウォッチリストに監視アイテムを追加"
            : "Add Watchlist Price Alert"}
        </h2>
        <form onSubmit={handleAddRule} className="form-grid">
          <label className="field">
            <span className="field-label">
              {isJa ? "アイテム絞り込み（日/英）" : "Filter Items (EN/JA)"}
            </span>
            <input
              type="search"
              className="input"
              placeholder={isJa ? "例: Omen / お告げ / Divine" : "e.g. Omen / Divine"}
              value={itemFilter}
              onChange={(e) => setItemFilter(e.target.value)}
            />
          </label>

          <label className="field field-wide">
            <span className="field-label">
              {isJa ? "監視対象アイテム *" : "Target Item *"}
            </span>
            <select
              className="select"
              value={effectiveSelectedId}
              onChange={(e) => setSelectedItemId(e.target.value)}
            >
              {filteredItems.map((item) => {
                const disp = formatDisplayItemName(item, locale);
                const priceHint =
                  item.priceDivine !== null
                    ? ` [${formatPrice(item.priceDivine)} div]`
                    : "";
                return (
                  <option key={item.id} value={item.id}>
                    {disp.secondary
                      ? `${disp.primary} (${disp.secondary})${priceHint}`
                      : `${disp.primary}${priceHint}`}
                  </option>
                );
              })}
            </select>
          </label>

          <label className="field">
            <span className="field-label">{isJa ? "通貨軸" : "Currency"}</span>
            <select
              className="select"
              value={axis}
              onChange={(e) => setAxis(e.target.value as CurrencyAxis)}
            >
              <option value="divine">Divine (div)</option>
              <option value="exalted">Exalted (ex)</option>
              <option value="chaos">Chaos (c)</option>
            </select>
          </label>

          <label className="field">
            <span className="field-label">{isJa ? "通知条件" : "Condition"}</span>
            <select
              className="select"
              value={direction}
              onChange={(e) =>
                setDirection(e.target.value as "below" | "above")
              }
            >
              <option value="below">
                {isJa ? "以下になったら通知（買い時）" : "At or below (Buy)"}
              </option>
              <option value="above">
                {isJa ? "以上になったら通知（売り時）" : "At or above (Sell)"}
              </option>
            </select>
          </label>

          <label className="field">
            <span className="field-label">
              {isJa ? `目標価格 (${AXIS_UNIT[axis]}) *` : `Target (${AXIS_UNIT[axis]}) *`}
            </span>
            <input
              type="number"
              step="any"
              min="0"
              className="input"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
              required
            />
          </label>

          <label className="field field-wide">
            <span className="field-label">{isJa ? "メモ（任意）" : "Note (optional)"}</span>
            <input
              type="text"
              className="input"
              placeholder={
                isJa
                  ? "例: クラフト用に買い増し / 在庫処分ライン"
                  : "e.g. Buy for crafting / Sell stock"
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>

          {selectedItemInfo && (
            <p className="muted field-wide" style={{ margin: 0, fontSize: "0.8rem" }}>
              {isJa ? "選択アイテムの現在相場: " : "Current price: "}
              {formatPrice(selectedItemInfo.priceDivine)} div /{" "}
              {formatPrice(selectedItemInfo.priceExalted)} ex /{" "}
              {formatPrice(selectedItemInfo.priceChaos)} c
            </p>
          )}

          {formError && <p className="error-text field-wide">{formError}</p>}

          <div className="form-actions field-wide">
            <button
              type="submit"
              className="btn-primary"
              disabled={isSubmitting || filteredItems.length === 0}
            >
              {isSubmitting
                ? isJa
                  ? "追加中..."
                  : "Adding..."
                : isJa
                  ? "+ ウォッチリストに追加"
                  : "+ Add Watch Rule"}
            </button>
          </div>
        </form>
      </section>

      <section className="table-wrap" style={{ marginBottom: "20px" }}>
        <div className="panel-head" style={{ padding: "14px 16px 0" }}>
          <h2 className="section-title">
            {isJa ? "登録済みウォッチリスト" : "Registered Watchlist Rules"}
          </h2>
          <span className="muted" style={{ fontSize: "0.82rem" }}>
            {isJa ? `全 ${data.watchlist.length} 件` : `${data.watchlist.length} rules`}
          </span>
        </div>

        {data.watchlist.length === 0 ? (
          <div className="empty">
            {isJa
              ? "ウォッチリストはまだ登録されていません。上のフォームから買い時・売り時を監視したいアイテムを追加してください。"
              : "No watchlist rules yet. Add an item above to get notified when it hits your target price."}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{isJa ? "有効" : "On"}</th>
                <th>{isJa ? "アイテム" : "Item"}</th>
                <th>{isJa ? "通知条件" : "Target"}</th>
                <th className="num">{isJa ? "現在価格" : "Current"}</th>
                <th>{isJa ? "状態" : "Status"}</th>
                <th>{isJa ? "メモ" : "Note"}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.watchlist.map((rule) => {
                const disp = formatDisplayItemName(rule, locale);
                const unit = AXIS_UNIT[rule.axis];
                return (
                  <tr key={rule.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(e) =>
                          handleToggleRule(rule.id, e.target.checked)
                        }
                        aria-label={disp.primary}
                      />
                    </td>
                    <td>
                      <div className="strategy-cell">
                        <strong>{disp.primary}</strong>
                        {disp.secondary && (
                          <span className="strategy-note">{disp.secondary}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <strong>
                        {formatPrice(rule.threshold)} {unit}
                      </strong>{" "}
                      <span className="muted">
                        {rule.direction === "below"
                          ? isJa
                            ? "以下"
                            : "or below"
                          : isJa
                            ? "以上"
                            : "or above"}
                      </span>
                    </td>
                    <td className="num">
                      {formatPrice(rule.currentPrice)}
                      <span className="unit">{unit}</span>
                    </td>
                    <td>
                      {!rule.enabled ? (
                        <span className="muted">{isJa ? "停止中" : "Paused"}</span>
                      ) : rule.isTriggered ? (
                        <span className="up">
                          <strong>{isJa ? "条件到達中" : "Triggered"}</strong>
                        </span>
                      ) : (
                        <span className="muted">{isJa ? "監視中" : "Watching"}</span>
                      )}
                    </td>
                    <td className="muted">{rule.note ?? "—"}</td>
                    <td className="num">
                      <button
                        type="button"
                        className="btn-danger-ghost"
                        onClick={() => handleDeleteRule(rule.id)}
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

      <section className="table-wrap">
        <div className="panel-head" style={{ padding: "14px 16px 0" }}>
          <h2 className="section-title">
            {isJa ? "直近の Discord 送信履歴" : "Recent Discord Notification Logs"}
          </h2>
          <span className="muted" style={{ fontSize: "0.82rem" }}>
            {isJa ? `直近 ${data.logs.length} 件` : `Latest ${data.logs.length}`}
          </span>
        </div>

        {data.logs.length === 0 ? (
          <div className="empty">
            {isJa ? "まだ送信履歴がありません。" : "No notifications sent yet."}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{isJa ? "送信日時" : "Sent At"}</th>
                <th>{isJa ? "種別" : "Kind"}</th>
                <th>{isJa ? "内容" : "Summary"}</th>
              </tr>
            </thead>
            <tbody>
              {data.logs.map((log) => (
                <tr key={log.id}>
                  <td className="muted">
                    {formatLocaleDateTime(log.sentAt, locale, true)}
                  </td>
                  <td>
                    <span className="tag-pill">
                      {KIND_LABELS[log.kind]?.[locale] ?? log.kind}
                    </span>
                  </td>
                  <td>{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
