"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { formatLocaleDateTime } from "@/core/i18n/messages";
import type { BuildListResponse } from "@/db/queries/builds";
import { useLocale } from "./LocaleContext";

function formatNumber(value: number): string {
  return Math.round(value).toLocaleString("en-US");
}

export function BuildListClient({
  initialData,
}: {
  initialData: BuildListResponse;
}) {
  const router = useRouter();
  const { locale } = useLocale();
  const isJa = locale === "ja";

  const [data, setData] = useState<BuildListResponse>(initialData);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [className, setClassName] = useState("Deadeye");
  const [mainSkillName, setMainSkillName] = useState("");
  const [mainSkillKind, setMainSkillKind] = useState<"attack" | "spell">(
    "attack"
  );
  const [patchVersion, setPatchVersion] = useState(
    initialData.patches[0]?.version ?? "0.2.0"
  );
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function reloadList() {
    const res = await fetch("/api/builds");
    if (!res.ok) return;
    const next = (await res.json()) as BuildListResponse;
    setData(next);
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError(
        isJa ? "ビルド名を入力してください。" : "Please enter a build name."
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/builds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          className: className.trim() || "Custom",
          patchVersion,
          mainSkillKind,
          mainSkillName: mainSkillName.trim() || undefined,
          notes: notes.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }
      const created = (await res.json()) as { build: { id: string } };
      router.push(`/builds/${encodeURIComponent(created.build.id)}`);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : isJa
            ? "作成に失敗しました。"
            : "Failed to create build."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDuplicate(id: string) {
    try {
      const res = await fetch(
        `/api/builds/${encodeURIComponent(id)}/duplicate`,
        { method: "POST" }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await reloadList();
    } catch (error) {
      console.error("Failed to duplicate build:", error);
    }
  }

  async function handleDelete(id: string, buildName: string) {
    if (
      !window.confirm(
        isJa
          ? `ビルド「${buildName}」を削除しますか？`
          : `Delete build "${buildName}"?`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/builds/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await reloadList();
    } catch (error) {
      console.error("Failed to delete build:", error);
    }
  }

  return (
    <main className="container">
      <header className="header">
        <div>
          <h1 className="title">
            {isJa ? "ビルド計算機" : "Build Calculator"}
          </h1>
          <p className="subtitle">
            {isJa
              ? "PoE2 火力 (DPS)・耐久 (Max Hit / EHP)・強化優先度シミュレーター"
              : "PoE2 Offense (DPS), Defense (Max Hit / EHP) & Upgrade Advisor"}
          </p>
        </div>

        <div className="controls-top">
          <button
            type="button"
            className="btn-primary"
            onClick={() => setShowCreate((prev) => !prev)}
          >
            {showCreate
              ? isJa
                ? "閉じる"
                : "Close"
              : isJa
                ? "+ 新規ビルド作成"
                : "+ New Build"}
          </button>
        </div>
      </header>

      {showCreate && (
        <section className="panel-box form-card">
          <h2 className="section-title" style={{ marginBottom: "12px" }}>
            {isJa
              ? "新しいビルドプロファイルを作成"
              : "Create New Build Profile"}
          </h2>
          <form onSubmit={handleCreate} className="form-grid">
            <label className="field">
              <span className="field-label">
                {isJa ? "ビルド名 *" : "Build Name *"}
              </span>
              <input
                type="text"
                className="input"
                placeholder="Ice Strike Invoker"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span className="field-label">
                {isJa ? "クラス / アセンダンシー" : "Class / Ascendancy"}
              </span>
              <input
                type="text"
                className="input"
                placeholder="Invoker / Deadeye / Stormweaver"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
              />
            </label>

            <label className="field">
              <span className="field-label">
                {isJa ? "メインスキル名" : "Main Skill"}
              </span>
              <input
                type="text"
                className="input"
                placeholder="Ice Strike"
                value={mainSkillName}
                onChange={(e) => setMainSkillName(e.target.value)}
              />
            </label>

            <label className="field">
              <span className="field-label">
                {isJa ? "スキル種別" : "Skill Kind"}
              </span>
              <select
                className="select"
                value={mainSkillKind}
                onChange={(e) =>
                  setMainSkillKind(e.target.value as "attack" | "spell")
                }
              >
                <option value="attack">
                  {isJa ? "アタック (武器ベース)" : "Attack (Weapon-based)"}
                </option>
                <option value="spell">
                  {isJa ? "スペル (スキルベース)" : "Spell (Skill-based)"}
                </option>
              </select>
            </label>

            <label className="field">
              <span className="field-label">
                {isJa ? "パッチ定数" : "Patch Constants"}
              </span>
              <select
                className="select"
                value={patchVersion}
                onChange={(e) => setPatchVersion(e.target.value)}
              >
                {data.patches.map((p) => (
                  <option key={p.version} value={p.version}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="field field-wide">
              <span className="field-label">{isJa ? "メモ" : "Notes"}</span>
              <input
                type="text"
                className="input"
                placeholder={
                  isJa
                    ? "目標ステータスや更新方針メモ"
                    : "Target stats or upgrade notes"
                }
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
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
                    ? "作成中..."
                    : "Creating..."
                  : isJa
                    ? "作成して計算機を開く"
                    : "Create & Open Calculator"}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="table-wrap">
        {data.builds.length === 0 ? (
          <div className="empty">
            {isJa
              ? "ビルドがまだありません。「+ 新規ビルド作成」または npm run seed:builds でプリセットを追加してください。"
              : "No builds yet. Click '+ New Build' or run npm run seed:builds."}
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>{isJa ? "ビルド" : "Build"}</th>
                <th>{isJa ? "メインスキル" : "Skill"}</th>
                <th className="num">Total DPS</th>
                <th className="num">Avg EHP</th>
                <th className="num">Min Max Hit</th>
                <th className="num">{isJa ? "診断" : "Status"}</th>
                <th>{isJa ? "更新" : "Updated"}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.builds.map((b) => (
                <tr key={b.id}>
                  <td>
                    <div className="strategy-cell">
                      <Link
                        href={`/builds/${encodeURIComponent(b.id)}`}
                        className="item-link"
                      >
                        <strong>{b.name}</strong>
                      </Link>
                      <div className="tag-row" style={{ marginTop: "3px" }}>
                        <span className="tag-pill">{b.className}</span>
                        <span className="tag-pill">v{b.patchVersion}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span>{b.mainSkillName}</span>
                    <span className="unit">({b.mainSkillKind})</span>
                  </td>
                  <td className="num accent-text">
                    <strong>{formatNumber(b.summary.totalDps)}</strong>
                  </td>
                  <td className="num">
                    <strong>{formatNumber(b.summary.averageEhp)}</strong>
                  </td>
                  <td className="num">{formatNumber(b.summary.minMaxHit)}</td>
                  <td className="num">
                    {b.summary.criticalWarningCount > 0 ? (
                      <span className="badge-crit">
                        {isJa
                          ? `重大 ${b.summary.criticalWarningCount}`
                          : `Crit ${b.summary.criticalWarningCount}`}
                      </span>
                    ) : b.summary.warningCount > 0 ? (
                      <span className="badge-warn">
                        {isJa
                          ? `注意 ${b.summary.warningCount}`
                          : `Warn ${b.summary.warningCount}`}
                      </span>
                    ) : (
                      <span className="up">OK</span>
                    )}
                  </td>
                  <td className="muted">
                    {formatLocaleDateTime(b.updatedAt, locale, true)}
                  </td>
                  <td className="num">
                    <div className="inline-actions">
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => handleDuplicate(b.id)}
                      >
                        {isJa ? "複製" : "Duplicate"}
                      </button>
                      <button
                        type="button"
                        className="btn-danger-ghost"
                        onClick={() => handleDelete(b.id, b.name)}
                      >
                        {isJa ? "削除" : "Delete"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
