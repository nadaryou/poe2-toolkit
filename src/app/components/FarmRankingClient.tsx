"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import {
  formatLocaleDateTime,
  getDifficultyLabel,
  getMechanicLabel,
  getPhaseLabel,
} from "@/core/i18n/messages";
import {
  formatPercent,
  formatPrice,
  type CurrencyAxis,
} from "@/core/price/analytics";
import type { FarmRankingItem, FarmRankingResponse } from "@/db/queries/farms";
import { InfoTip } from "./InfoTip";
import { useLocale } from "./LocaleContext";

type SortKey =
  | "profitPerHour"
  | "profitPerRun"
  | "roi"
  | "totalCost"
  | "runs"
  | "name";
type SortDir = "asc" | "desc";

const AXIS_LABELS: Record<CurrencyAxis, { label: string; unit: string }> = {
  divine: { label: "Divine", unit: "div" },
  exalted: { label: "Exalted", unit: "ex" },
  chaos: { label: "Chaos", unit: "c" },
};

const MECHANIC_KEYS = [
  "breach",
  "ritual",
  "delirium",
  "expedition",
  "trial_of_chaos",
  "sekhemas",
  "boss",
  "mapping",
  "other",
] as const;

function profitClass(val: number | null): string {
  if (val === null || val === 0) return "muted";
  return val > 0 ? "up" : "down";
}

export function FarmRankingClient({
  initialData,
}: {
  initialData: FarmRankingResponse;
}) {
  const { locale } = useLocale();
  const isJa = locale === "ja";

  const [data, setData] = useState<FarmRankingResponse>(initialData);
  const [isLoading, setIsLoading] = useState(false);
  const [axis, setAxis] = useState<CurrencyAxis>("divine");
  const [search, setSearch] = useState("");
  const [mechanicFilter, setMechanicFilter] = useState("all");
  const [phaseFilter, setPhaseFilter] = useState("all");
  const [difficultyFilter, setDifficultyFilter] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("profitPerHour");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newMechanic, setNewMechanic] = useState("breach");
  const [newPhase, setNewPhase] = useState("mid");
  const [newDifficulty, setNewDifficulty] = useState("mid");
  const [newEstMinutes, setNewEstMinutes] = useState("6");
  const [newNotes, setNewNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function reloadData(leagueId?: string) {
    setIsLoading(true);
    try {
      const target = leagueId ?? data.selectedLeague?.id ?? "";
      const url = target
        ? `/api/farms?league=${encodeURIComponent(target)}`
        : "/api/farms";
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const next = (await res.json()) as FarmRankingResponse;
      setData(next);
    } catch (error) {
      console.error("Failed to load farm ranking:", error);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!newName.trim()) {
      setFormError(
        isJa ? "手法名を入力してください。" : "Please enter a strategy name."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/farms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          mechanic: newMechanic,
          leaguePhase: newPhase,
          difficulty: newDifficulty,
          estimatedMinutesPerRun: newEstMinutes ? Number(newEstMinutes) : null,
          notes: newNotes.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }

      setNewName("");
      setNewNotes("");
      setShowCreateForm(false);
      await reloadData();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : isJa
            ? "作成に失敗しました。"
            : "Failed to create strategy."
      );
    } finally {
      setIsSubmitting(false);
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

  const filteredStrategies = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = data.strategies.filter((s) => {
      if (mechanicFilter !== "all" && s.mechanic !== mechanicFilter) return false;
      if (
        phaseFilter !== "all" &&
        s.leaguePhase !== phaseFilter &&
        s.leaguePhase !== "any"
      ) {
        return false;
      }
      if (difficultyFilter !== "all" && s.difficulty !== difficultyFilter) {
        return false;
      }
      if (q.length > 0) {
        const hitName = s.name.toLowerCase().includes(q);
        const hitNotes = s.notes?.toLowerCase().includes(q) ?? false;
        if (!hitName && !hitNotes) return false;
      }
      return true;
    });

    const dir = sortDir === "asc" ? 1 : -1;

    return [...filtered].sort((a, b) => {
      if (sortKey === "name") {
        return a.name.localeCompare(b.name) * dir;
      }

      const getVal = (row: FarmRankingItem): number | null => {
        const perf = row.performance[axis];
        if (sortKey === "profitPerHour") return perf.profitPerHour;
        if (sortKey === "profitPerRun") return perf.profitPerRun;
        if (sortKey === "roi") return perf.roiPercent;
        if (sortKey === "totalCost") return perf.totalCost;
        return perf.totalRuns;
      };

      const av = getVal(a);
      const bv = getVal(b);
      if (av === null && bv === null) return a.name.localeCompare(b.name);
      if (av === null) return 1;
      if (bv === null) return -1;
      if (av !== bv) return (av - bv) * dir;
      return a.name.localeCompare(b.name);
    });
  }, [
    data.strategies,
    mechanicFilter,
    phaseFilter,
    difficultyFilter,
    search,
    sortKey,
    sortDir,
    axis,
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
            {isJa ? "おいしいファーム比較" : "Farm Comparator"}
          </h1>
          <p className="subtitle">
            {isJa ? "参照相場: " : "Market snapshot: "}
            {formatLocaleDateTime(data.priceUpdatedAt, locale)}
            {isLoading ? (isJa ? " (読み込み中...)" : " (Loading...)") : ""}
          </p>
        </div>

        <div className="controls-top">
          {data.leagues.length > 0 && (
            <select
              className="select"
              aria-label={isJa ? "リーグ選択" : "Select league"}
              value={data.selectedLeague?.id ?? ""}
              onChange={(e) => reloadData(e.target.value)}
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
            onClick={() => setShowCreateForm((prev) => !prev)}
          >
            {showCreateForm
              ? isJa
                ? "閉じる"
                : "Close"
              : isJa
                ? "+ 新規手法を追加"
                : "+ Add Strategy"}
          </button>
        </div>
      </header>

      {showCreateForm && (
        <section className="panel-box form-card">
          <h2 className="section-title" style={{ marginBottom: "12px" }}>
            {isJa ? "新しいファーム手法を登録" : "Create New Farm Strategy"}
          </h2>
          <form onSubmit={handleCreateSubmit} className="form-grid">
            <label className="field">
              <span className="field-label">
                {isJa ? "手法名 *" : "Strategy Name *"}
              </span>
              <input
                type="text"
                className="input"
                placeholder="T15 Delirium + Breach"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span className="field-label">
                {isJa ? "メカニクス" : "Mechanic"}
              </span>
              <select
                className="select"
                value={newMechanic}
                onChange={(e) => setNewMechanic(e.target.value)}
              >
                {MECHANIC_KEYS.map((key) => (
                  <option key={key} value={key}>
                    {getMechanicLabel(key, locale)}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">
                {isJa ? "想定時期" : "League Phase"}
              </span>
              <select
                className="select"
                value={newPhase}
                onChange={(e) => setNewPhase(e.target.value)}
              >
                {(["early", "mid", "late", "any"] as const).map((p) => (
                  <option key={p} value={p}>
                    {getPhaseLabel(p, locale)}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">
                {isJa ? "難易度（ビルド強度）" : "Difficulty"}
              </span>
              <select
                className="select"
                value={newDifficulty}
                onChange={(e) => setNewDifficulty(e.target.value)}
              >
                {(["low", "mid", "high"] as const).map((d) => (
                  <option key={d} value={d}>
                    {getDifficultyLabel(d, locale)}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">
                {isJa ? "1周目安（分）" : "Est. Minutes / Run"}
              </span>
              <input
                type="number"
                step="0.5"
                min="0.5"
                className="input"
                value={newEstMinutes}
                onChange={(e) => setNewEstMinutes(e.target.value)}
              />
            </label>

            <label className="field field-wide">
              <span className="field-label">
                {isJa
                  ? "メモ（タブレット・アトラス構成など）"
                  : "Notes (Tablets, Atlas setup, tips)"}
              </span>
              <input
                type="text"
                className="input"
                placeholder={
                  isJa
                    ? "例: Quant重視、ボス直行ルートなど"
                    : "e.g., Quantity focus, boss rush route"
                }
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
              />
            </label>

            {formError && <p className="error-text field-wide">{formError}</p>}

            <div className="form-actions field-wide">
              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? isJa
                    ? "登録中..."
                    : "Saving..."
                  : isJa
                    ? "手法を登録"
                    : "Save Strategy"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="toolbar">
        <input
          type="search"
          className="input"
          placeholder={
            isJa ? "手法名・メモで検索" : "Search strategy name or notes"
          }
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          className="select"
          aria-label={isJa ? "メカニクス絞込" : "Filter by mechanic"}
          value={mechanicFilter}
          onChange={(e) => setMechanicFilter(e.target.value)}
        >
          <option value="all">
            {isJa ? "全メカニクス" : "All Mechanics"}
          </option>
          {MECHANIC_KEYS.map((key) => (
            <option key={key} value={key}>
              {getMechanicLabel(key, locale)}
            </option>
          ))}
        </select>

        <select
          className="select"
          aria-label={isJa ? "時期絞込" : "Filter by phase"}
          value={phaseFilter}
          onChange={(e) => setPhaseFilter(e.target.value)}
        >
          <option value="all">{isJa ? "全時期" : "All Phases"}</option>
          {(["early", "mid", "late"] as const).map((p) => (
            <option key={p} value={p}>
              {getPhaseLabel(p, locale)}
            </option>
          ))}
        </select>

        <select
          className="select"
          aria-label={isJa ? "難易度絞込" : "Filter by difficulty"}
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value)}
        >
          <option value="all">{isJa ? "全難易度" : "All Difficulties"}</option>
          {(["low", "mid", "high"] as const).map((d) => (
            <option key={d} value={d}>
              {isJa
                ? `難易度: ${getDifficultyLabel(d, locale)}`
                : `Diff: ${getDifficultyLabel(d, locale)}`}
            </option>
          ))}
        </select>

        <span className="count-text">
          {isJa
            ? `${filteredStrategies.length} 手法`
            : `${filteredStrategies.length} strategies`}
        </span>
      </section>

      <section className="table-wrap">
        {filteredStrategies.length === 0 ? (
          <div className="empty">
            {isJa
              ? "条件に一致するファーム手法がありません。「+ 新規手法を追加」から登録できます。"
              : "No matching strategies. Click '+ Add Strategy' to create one."}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th className="sortable" onClick={() => handleSort("name")}>
                  {isJa ? "手法名" : "Strategy"}
                  {sortMark("name")}
                </th>
                <th>{isJa ? "タグ" : "Tags"}</th>
                <th
                  className="num sortable"
                  onClick={() => handleSort("profitPerHour")}
                >
                  {isJa
                    ? `時給 (${AXIS_LABELS[axis].unit}/h)`
                    : `Profit/h (${AXIS_LABELS[axis].unit})`}
                  {sortMark("profitPerHour")}
                </th>
                <th
                  className="num sortable"
                  onClick={() => handleSort("profitPerRun")}
                >
                  {isJa ? "1周純利益" : "Profit/Run"}
                  {sortMark("profitPerRun")}
                </th>
                <th
                  className="num sortable"
                  onClick={() => handleSort("totalCost")}
                >
                  {isJa ? "総コスト" : "Total Cost"}
                  {sortMark("totalCost")}
                </th>
                <th className="num sortable" onClick={() => handleSort("roi")}>
                  ROI{sortMark("roi")}
                  <InfoTip text={isJa ? "投資回収率 = (純利益 ÷ 総コスト) × 100%。元手に対する利益効率です。" : "Return on Investment = (Net Profit / Total Cost) × 100%."} />
                </th>
                <th className="num sortable" onClick={() => handleSort("runs")}>
                  {isJa ? "周回数" : "Runs"}
                  <InfoTip text={isJa ? "累計5周未満の手法には「少」バッジが表示されます。" : "Strategies with fewer than 5 recorded runs show a Low badge."} />
                  {sortMark("runs")}
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredStrategies.map((s) => {
                const perf = s.performance[axis];
                const unit = AXIS_LABELS[axis].unit;
                return (
                  <tr key={s.id}>
                    <td>
                      <div className="strategy-cell">
                        <Link
                          href={`/farms/${encodeURIComponent(s.id)}`}
                          className="item-link"
                        >
                          <strong>{s.name}</strong>
                        </Link>
                        {s.notes && (
                          <span className="strategy-note">{s.notes}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="tag-row">
                        <span className="tag-pill">
                          {getMechanicLabel(s.mechanic, locale)}
                        </span>
                        <span className="tag-pill">
                          {getPhaseLabel(s.leaguePhase, locale)}
                        </span>
                        <span className="tag-pill">
                          {isJa ? "難:" : "Diff:"}
                          {getDifficultyLabel(s.difficulty, locale)}
                        </span>
                      </div>
                    </td>
                    <td className={`num ${profitClass(perf.profitPerHour)}`}>
                      <strong>{formatPrice(perf.profitPerHour)}</strong>
                      <span className="unit">{unit}/h</span>
                    </td>
                    <td className={`num ${profitClass(perf.profitPerRun)}`}>
                      {formatPrice(perf.profitPerRun)}
                      <span className="unit">{unit}</span>
                    </td>
                    <td className="num muted">
                      {perf.totalRuns > 0 ? (
                        <>
                          {formatPrice(perf.totalCost)}
                          <span className="unit">{unit}</span>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className={`num ${profitClass(perf.roiPercent)}`}>
                      {formatPercent(perf.roiPercent)}
                    </td>
                    <td className="num muted">
                      {perf.totalRuns} {isJa ? "周" : "runs"}
                      {perf.lowSample && (
                        <span className="badge-warn">
                          {isJa ? "少" : "Low"}
                        </span>
                      )}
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
