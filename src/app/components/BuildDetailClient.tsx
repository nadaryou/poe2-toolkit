"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  applyEquipmentSwap,
  calculateFullBuild,
  compareEquipmentSwap,
  DAMAGE_TYPES,
  EQUIPMENT_SLOTS,
  parsePoe2ItemText,
  type BuildMod,
  type BuildModStat,
  type BuildProfileData,
  type DamageType,
  type EquipmentItem,
  type EquipmentSlot,
  type MetricDiff,
  type ParsedItemResult,
} from "@/core/build";
import {
  getModGroupLabel,
  getModStatLabel,
  isRangeStat,
  MOD_GROUPS,
  MOD_STAT_OPTIONS,
} from "@/core/build/modCatalog";
import { getDamageLabel, getSlotLabel } from "@/core/i18n/messages";
import type { Locale } from "@/core/i18n/types";
import type { BuildDetailResponse } from "@/db/queries/builds";
import { InfoTip } from "./InfoTip";
import { useLocale } from "./LocaleContext";

type EditorTab = "skill" | "equipment" | "passives" | "config" | "compare";

const SAMPLE_PASTE_BOW_EN = `Item Class: Bows
Rarity: Rare
Tempest Song
Dualstring Bow
--------
Physical Damage: 185-340 (augmented)
Lightning Damage: 25-280 (augmented)
Critical Hit Chance: 9.20% (augmented)
Attacks per Second: 1.48 (augmented)
--------
135% increased Physical Damage
Adds 25 to 280 Lightning Damage
16% increased Attack Speed
+2.20% to Critical Hit Chance
55% increased Elemental Damage with Attacks
+42% to Critical Damage Bonus
+320 to Accuracy Rating`;

const SAMPLE_PASTE_BOW_JA = `アイテムクラス: 弓
レアリティ: レア
テンペストソング
デュアルストリングボウ
--------
物理ダメージ: 185-340 (augmented)
雷ダメージ: 25-280 (augmented)
クリティカルヒット率: 9.20% (augmented)
秒間アタック回数: 1.48 (augmented)
--------
物理ダメージが135%増加する
25から280の雷ダメージを追加する
アタックスピードが16%増加する
クリティカルヒット率 +2.20%
アタックの元素ダメージが55%増加する
クリティカルダメージボーナス +42%
命中力 +320`;

const SAMPLE_PASTE_BODY_EN = `Item Class: Body Armours
Rarity: Rare
Aegis Shroud
Sleek Jacket
--------
Evasion Rating: 1680 (augmented)
Energy Shield: 380 (augmented)
--------
95% increased Evasion and Energy Shield
+165 to maximum Life
+42% to Fire Resistance
+38% to Cold Resistance
+28% to Chaos Resistance
12% of Physical Damage from Hits taken as Fire Damage`;

const SAMPLE_PASTE_BODY_JA = `アイテムクラス: 鎧
レアリティ: レア
イージスシュラウド
スリークジャケット
--------
回避力: 1680 (augmented)
エナジーシールド: 380 (augmented)
--------
回避力およびエナジーシールドが95%増加する
最大ライフ +165
火耐性 +42%
冷気耐性 +38%
混沌耐性 +28%
ヒットによる物理ダメージの12%を火ダメージとして受ける`;

function fmtInt(value: number | null, locale: Locale): string {
  if (value === null) return locale === "ja" ? "∞ (無効)" : "∞ (Immune)";
  return Math.round(value).toLocaleString("en-US");
}

function fmtSignedInt(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded > 0 ? "+" : "";
  return `${sign}${rounded.toLocaleString("en-US")}`;
}

function fmtSignedPct(value: number | null): string {
  if (value === null) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

function diffClass(value: number): string {
  if (value > 0.01) return "up";
  if (value < -0.01) return "down";
  return "muted";
}

function toNum(raw: string, fallback = 0): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function cloneEquipmentItem(item: EquipmentItem): EquipmentItem {
  return {
    ...item,
    weaponDamage: item.weaponDamage
      ? Object.fromEntries(
          Object.entries(item.weaponDamage).map(([k, v]) => [
            k,
            v ? { ...v } : undefined,
          ])
        )
      : undefined,
    mods: item.mods.map((m) => ({ ...m })),
  };
}

function ModListEditor({
  mods,
  onChange,
  locale,
  addLabel,
}: {
  mods: BuildMod[];
  onChange: (next: BuildMod[]) => void;
  locale: Locale;
  addLabel?: string;
}) {
  const isJa = locale === "ja";

  function updateAt(index: number, patch: Partial<BuildMod>) {
    onChange(mods.map((m, i) => (i === index ? { ...m, ...patch } : m)));
  }

  function removeAt(index: number) {
    onChange(mods.filter((_, i) => i !== index));
  }

  function addMod() {
    onChange([...mods, { stat: "inc_damage", value: 10 }]);
  }

  return (
    <div className="mod-list">
      {mods.length === 0 ? (
        <p className="muted" style={{ margin: 0, fontSize: "0.82rem" }}>
          {isJa ? "Mod がありません" : "No mods"}
        </p>
      ) : (
        mods.map((mod, idx) => {
          const rangeCapable = isRangeStat(mod.stat);
          return (
            <div key={idx} className="mod-row">
              <select
                className="select mod-stat-select"
                value={mod.stat}
                onChange={(e) => {
                  const nextStat = e.target.value as BuildModStat;
                  updateAt(idx, {
                    stat: nextStat,
                    maxValue: isRangeStat(nextStat) ? mod.maxValue : undefined,
                  });
                }}
              >
                {MOD_GROUPS.map((group) => (
                  <optgroup
                    key={group}
                    label={getModGroupLabel(group, locale)}
                  >
                    {MOD_STAT_OPTIONS.filter((o) => o.group === group).map(
                      (opt) => (
                        <option key={opt.stat} value={opt.stat}>
                          {getModStatLabel(opt.stat, locale)}
                        </option>
                      )
                    )}
                  </optgroup>
                ))}
              </select>

              <input
                type="number"
                step="any"
                className="input mod-num"
                placeholder={rangeCapable ? "Min" : isJa ? "値" : "Val"}
                value={mod.value}
                onChange={(e) => updateAt(idx, { value: toNum(e.target.value) })}
              />

              {rangeCapable && (
                <>
                  <span className="muted">〜</span>
                  <input
                    type="number"
                    step="any"
                    className="input mod-num"
                    placeholder="Max"
                    value={mod.maxValue ?? ""}
                    onChange={(e) =>
                      updateAt(idx, {
                        maxValue:
                          e.target.value === ""
                            ? undefined
                            : toNum(e.target.value),
                      })
                    }
                  />
                </>
              )}

              <input
                type="text"
                className="input mod-label-input"
                placeholder={isJa ? "メモ (任意)" : "Note (optional)"}
                value={mod.label ?? ""}
                onChange={(e) =>
                  updateAt(idx, {
                    label: e.target.value || undefined,
                  })
                }
              />

              <button
                type="button"
                className="btn-danger-ghost"
                aria-label={isJa ? "Modを削除" : "Remove mod"}
                onClick={() => removeAt(idx)}
              >
                ×
              </button>
            </div>
          );
        })
      )}

      <div>
        <button type="button" className="btn-ghost" onClick={addMod}>
          {addLabel ?? (isJa ? "+ Modを追加" : "+ Add Mod")}
        </button>
      </div>
    </div>
  );
}

function MetricDiffCard({
  label,
  metric,
  locale,
}: {
  label: string;
  metric: MetricDiff;
  locale: Locale;
}) {
  return (
    <div className="stat-card">
      <span className="card-label">{label}</span>
      <span className={`card-value ${diffClass(metric.diff)}`}>
        {fmtSignedPct(metric.diffPercent)}
      </span>
      <span className="muted" style={{ fontSize: "0.8rem" }}>
        {fmtInt(metric.before, locale)} →{" "}
        <strong>{fmtInt(metric.after, locale)}</strong> (
        <span className={diffClass(metric.diff)}>
          {fmtSignedInt(metric.diff)}
        </span>
        )
      </span>
    </div>
  );
}

export function BuildDetailClient({
  initialData,
}: {
  initialData: BuildDetailResponse;
}) {
  const router = useRouter();
  const { locale } = useLocale();
  const isJa = locale === "ja";

  const [build, setBuild] = useState<BuildProfileData>(() => ({
    id: initialData.build.id,
    name: initialData.build.name,
    className: initialData.build.className,
    patchVersion: initialData.build.patchVersion,
    mainSkill: initialData.build.mainSkill,
    equipment: initialData.build.equipment,
    passiveMods: initialData.build.passiveMods,
    config: initialData.build.config,
    notes: initialData.build.notes,
  }));

  const [activeTab, setActiveTab] = useState<EditorTab>("skill");
  const [selectedSlot, setSelectedSlot] = useState<EquipmentSlot>("weapon");
  const [showAdvisor, setShowAdvisor] = useState(true);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [pasteText, setPasteText] = useState("");
  const [parsedPreview, setParsedPreview] = useState<ParsedItemResult | null>(
    null
  );

  const [compareSlot, setCompareSlot] = useState<EquipmentSlot>("weapon");
  const [compareCandidate, setCompareCandidate] = useState<EquipmentItem>(() => {
    const w = initialData.build.equipment.find((e) => e.slot === "weapon");
    return w
      ? cloneEquipmentItem({ ...w, name: `${w.name} (Candidate)` })
      : { slot: "weapon", name: "Candidate Weapon", enabled: true, mods: [] };
  });
  const [comparePasteText, setComparePasteText] = useState("");
  const [compareParseInfo, setCompareParseInfo] = useState<{
    ignoredCount: number;
    unparsedLines: string[];
  } | null>(null);

  const activePatch = useMemo(() => {
    return (
      initialData.patches.find((p) => p.version === build.patchVersion) ??
      initialData.patch
    );
  }, [initialData.patches, initialData.patch, build.patchVersion]);

  const calc = useMemo(
    () => calculateFullBuild(build, activePatch.constants, locale),
    [build, activePatch, locale]
  );

  const swapComparison = useMemo(
    () =>
      compareEquipmentSwap(
        build,
        compareSlot,
        compareCandidate,
        activePatch.constants
      ),
    [build, compareSlot, compareCandidate, activePatch]
  );

  function mutateBuild(updater: (prev: BuildProfileData) => BuildProfileData) {
    setBuild((prev) => updater(prev));
    setIsDirty(true);
    setSaveMessage(null);
  }

  function getSlotItem(slot: EquipmentSlot): EquipmentItem {
    return (
      build.equipment.find((e) => e.slot === slot) ?? {
        slot,
        name: `Empty ${slot}`,
        enabled: false,
        mods: [],
      }
    );
  }

  function updateSlotItem(
    slot: EquipmentSlot,
    updater: (prev: EquipmentItem) => EquipmentItem
  ) {
    mutateBuild((prev) => {
      const exists = prev.equipment.some((e) => e.slot === slot);
      const nextEquipment = exists
        ? prev.equipment.map((e) => (e.slot === slot ? updater(e) : e))
        : [...prev.equipment, updater(getSlotItem(slot))];
      return { ...prev, equipment: nextEquipment };
    });
  }

  function handleQuickAddAdviceMod(mod: BuildMod, label: string) {
    const prefix = isJa ? "[仮追加]" : "[Test]";
    mutateBuild((prev) => ({
      ...prev,
      passiveMods: [...prev.passiveMods, { ...mod, label: `${prefix} ${label}` }],
    }));
    setSaveMessage(
      isJa
        ? `「${label}」をパッシブModへ仮追加しました`
        : `Added "${label}" to passive mods`
    );
  }

  function handleParseEquipmentPaste() {
    if (!pasteText.trim()) return;
    const parsed = parsePoe2ItemText(pasteText);
    setParsedPreview(parsed);
  }

  function handleApplyParsedToSlot(targetSlot: EquipmentSlot) {
    if (!parsedPreview) return;
    mutateBuild((prev) =>
      applyEquipmentSwap(prev, targetSlot, parsedPreview.item)
    );
    setSelectedSlot(targetSlot);
    setSaveMessage(
      isJa
        ? `${getSlotLabel(targetSlot, locale)} へ「${parsedPreview.item.name}」を反映しました`
        : `Applied "${parsedPreview.item.name}" to ${getSlotLabel(targetSlot, locale)}`
    );
    setParsedPreview(null);
    setPasteText("");
  }

  function handleSendParsedToCompare() {
    if (!parsedPreview) return;
    const slot = parsedPreview.suggestedSlot ?? selectedSlot;
    setCompareSlot(slot);
    setCompareCandidate({
      ...parsedPreview.item,
      slot,
    });
    setCompareParseInfo({
      ignoredCount: parsedPreview.ignoredLocalLines.length,
      unparsedLines: parsedPreview.unparsedLines,
    });
    setActiveTab("compare");
  }

  function handleSelectCompareSlot(nextSlot: EquipmentSlot) {
    setCompareSlot(nextSlot);
    const current = getSlotItem(nextSlot);
    setCompareCandidate(
      cloneEquipmentItem({
        ...current,
        slot: nextSlot,
        enabled: true,
        name: `${current.name} (${isJa ? "候補" : "Candidate"})`,
      })
    );
    setCompareParseInfo(null);
  }

  function handleParseComparePaste() {
    if (!comparePasteText.trim()) return;
    const parsed = parsePoe2ItemText(comparePasteText);
    const slot = parsed.suggestedSlot ?? compareSlot;
    setCompareSlot(slot);
    setCompareCandidate({
      ...parsed.item,
      slot,
    });
    setCompareParseInfo({
      ignoredCount: parsed.ignoredLocalLines.length,
      unparsedLines: parsed.unparsedLines,
    });
  }

  function handleCommitCompareCandidate() {
    mutateBuild((prev) =>
      applyEquipmentSwap(prev, compareSlot, cloneEquipmentItem(compareCandidate))
    );
    setSaveMessage(
      isJa
        ? `${getSlotLabel(compareSlot, locale)} を「${compareCandidate.name}」に更新しました（永続化は「保存」）`
        : `Updated ${getSlotLabel(compareSlot, locale)} to "${compareCandidate.name}" (click Save to persist)`
    );
  }

  async function handleSave() {
    setIsSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch(`/api/builds/${encodeURIComponent(build.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: build.name,
          className: build.className,
          patchVersion: build.patchVersion,
          mainSkill: build.mainSkill,
          equipment: build.equipment,
          passiveMods: build.passiveMods,
          config: build.config,
          notes: build.notes,
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? `HTTP ${res.status}`);
      }
      setIsDirty(false);
      setSaveMessage(isJa ? "保存しました" : "Saved");
    } catch (error) {
      setSaveMessage(
        error instanceof Error
          ? error.message
          : isJa
            ? "保存に失敗しました"
            : "Failed to save"
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDuplicate() {
    try {
      const res = await fetch(
        `/api/builds/${encodeURIComponent(build.id)}/duplicate`,
        { method: "POST" }
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const duplicated = (await res.json()) as { build: { id: string } };
      router.push(`/builds/${encodeURIComponent(duplicated.build.id)}`);
    } catch (error) {
      console.error("Failed to duplicate build:", error);
    }
  }

  async function handleDelete() {
    if (
      !window.confirm(
        isJa
          ? `ビルド「${build.name}」を削除しますか？`
          : `Delete build "${build.name}"?`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/builds/${encodeURIComponent(build.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      router.push("/builds");
      router.refresh();
    } catch (error) {
      console.error("Failed to delete build:", error);
    }
  }

  const activeEquip = getSlotItem(selectedSlot);
  const sampleBow = isJa ? SAMPLE_PASTE_BOW_JA : SAMPLE_PASTE_BOW_EN;
  const sampleBody = isJa ? SAMPLE_PASTE_BODY_JA : SAMPLE_PASTE_BODY_EN;

  return (
    <main className="container">
      <div className="back-row">
        <Link href="/builds" className="back-link">
          {isJa ? "← ビルド一覧へ戻る" : "← Back to Build Calculator"}
        </Link>
      </div>

      <header className="header">
        <div className="build-title-block">
          <div className="build-meta-inputs">
            <input
              type="text"
              className="input title-input"
              aria-label={isJa ? "ビルド名" : "Build name"}
              value={build.name}
              onChange={(e) =>
                mutateBuild((prev) => ({ ...prev, name: e.target.value }))
              }
            />
            <input
              type="text"
              className="input class-input"
              aria-label={isJa ? "クラス名" : "Class name"}
              value={build.className}
              onChange={(e) =>
                mutateBuild((prev) => ({ ...prev, className: e.target.value }))
              }
            />
            <select
              className="select"
              aria-label={isJa ? "パッチバージョン" : "Patch version"}
              value={build.patchVersion}
              onChange={(e) =>
                mutateBuild((prev) => ({
                  ...prev,
                  patchVersion: e.target.value,
                }))
              }
            >
              {initialData.patches.map((p) => (
                <option key={p.version} value={p.version}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <p className="subtitle">
            {isJa
              ? "編集内容は即座に再計算されます。永続化するには右上の「保存」を押してください。"
              : "Changes recalculate instantly. Click Save to persist to the database."}
          </p>
        </div>

        <div className="controls-top">
          {saveMessage && <span className="save-status">{saveMessage}</span>}
          <button
            type="button"
            className="btn-primary"
            onClick={handleSave}
            disabled={isSaving}
          >
            {isSaving
              ? isJa
                ? "保存中..."
                : "Saving..."
              : isDirty
                ? isJa
                  ? "変更を保存 *"
                  : "Save Changes *"
                : isJa
                  ? "保存済み"
                  : "Saved"}
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={handleDuplicate}
          >
            {isJa ? "複製" : "Duplicate"}
          </button>
          <button
            type="button"
            className="btn-danger-ghost"
            onClick={handleDelete}
          >
            {isJa ? "削除" : "Delete"}
          </button>
        </div>
      </header>

      <section className="cards-grid">
        <div className="stat-card">
          <span className="card-label">Total DPS ({build.mainSkill.name})</span>
          <span className="card-value accent-text">
            {fmtInt(calc.dps.totalDps, locale)}
          </span>
          <span className="muted" style={{ fontSize: "0.78rem" }}>
            Avg Hit {fmtInt(calc.dps.averageHit, locale)} /{" "}
            {calc.dps.effectiveSpeed}/s / Crit {calc.dps.critChance}% (×
            {calc.dps.critMultiplier}) / Hit {calc.dps.hitChance}%
          </span>
        </div>

        <div className="stat-card">
          <span className="card-label">
            {isJa
              ? "平均 EHP（回避・ブロック込み）"
              : "Average EHP (incl. Evade/Block)"}
            <InfoTip
              text={
                isJa
                  ? "回避とブロックの期待値を含む実質耐久力。一撃死対策は Min Max Hit とセットで確認してください。"
                  : "Expected durability including Evasion and Block. Always check alongside Min Max Hit."
              }
            />
          </span>
          <span className="card-value up">
            {fmtInt(calc.ehp.averageEhp, locale)}
          </span>
          <span className="muted" style={{ fontSize: "0.78rem" }}>
            Evade {calc.ehp.evadeChance}% / Block {calc.ehp.blockChance}% /
            Est.PhysDR {calc.ehp.estimatedPhysReduction}%
          </span>
        </div>

        <div className="stat-card">
          <span className="card-label">
            {isJa ? "最小 Max Hit（一撃耐え）" : "Min Max Hit (One-Shot Floor)"}
            <InfoTip
              text={
                isJa
                  ? "回避・ブロック不発時に単発ヒットで耐えられる最大ダメージ（全属性のうち最小値）。"
                  : "Lowest single-hit survival threshold across all damage types without evading or blocking."
              }
            />
          </span>
          <span
            className={`card-value ${
              calc.ehp.minMaxHit < build.config.enemyHitDamage * 1.6
                ? "down"
                : ""
            }`}
          >
            {fmtInt(calc.ehp.minMaxHit, locale)}
          </span>
          <span className="muted" style={{ fontSize: "0.78rem" }}>
            {isJa ? "想定ヒット" : "Enemy Hit"}{" "}
            {fmtInt(build.config.enemyHitDamage, locale)} / Phys Max Hit{" "}
            {fmtInt(calc.ehp.maxHit.physical, locale)}
          </span>
        </div>

        <div className="stat-card">
          <span className="card-label">
            {isJa ? "耐久プール / 防御ステータス" : "Effective Pool"}
            <InfoTip
              text={
                isJa
                  ? "Life・Energy Shield・Mind over Matter (Mana吸収) を合算した有効耐久プール。"
                  : "Combined effective pool of Life, Energy Shield, and Mind over Matter Mana."
              }
            />
          </span>
          <span className="card-value">
            {fmtInt(calc.ehp.effectivePool, locale)}
          </span>
          <span className="muted" style={{ fontSize: "0.78rem" }}>
            Life {fmtInt(calc.ehp.life, locale)} / ES{" "}
            {fmtInt(calc.ehp.energyShield, locale)} / Mana{" "}
            {fmtInt(calc.ehp.mana, locale)}
            {calc.ehp.momPercent > 0 ? ` (MoM ${calc.ehp.momPercent}%)` : ""}
          </span>
        </div>
      </section>

      <section className="summary-split">
        <div className="panel-box">
          <h2 className="section-title" style={{ marginBottom: "10px" }}>
            {isJa ? "属性別 DPS 内訳" : "DPS Breakdown by Type"}
          </h2>
          <table className="table compact-table">
            <thead>
              <tr>
                <th>{isJa ? "属性" : "Type"}</th>
                <th className="num">Avg Hit</th>
                <th className="num">DPS</th>
                <th className="num">{isJa ? "構成比" : "Share"}</th>
              </tr>
            </thead>
            <tbody>
              {DAMAGE_TYPES.map((type) => {
                const dpsVal = calc.dps.dpsByType[type];
                const share =
                  calc.dps.totalDps > 0
                    ? (dpsVal / calc.dps.totalDps) * 100
                    : 0;
                return (
                  <tr key={type}>
                    <td>{getDamageLabel(type, locale)}</td>
                    <td className="num">
                      {fmtInt(calc.dps.damageByType[type], locale)}
                    </td>
                    <td className="num">
                      <strong>{fmtInt(dpsVal, locale)}</strong>
                    </td>
                    <td className="num muted">{share.toFixed(1)}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="panel-box">
          <h2 className="section-title" style={{ marginBottom: "10px" }}>
            {isJa
              ? "属性別 耐性 / Max Hit / EHP"
              : "Resistances / Max Hit / EHP"}
          </h2>
          <table className="table compact-table">
            <thead>
              <tr>
                <th>{isJa ? "属性" : "Type"}</th>
                <th className="num">{isJa ? "耐性 / 軽減" : "Res / Mit"}</th>
                <th className="num">Max Hit</th>
                <th className="num">EHP</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{getDamageLabel("physical", locale)}</td>
                <td className="num muted">
                  {isJa ? "アーマー" : "Armour"}{" "}
                  {fmtInt(calc.ehp.armour, locale)} (
                  {calc.ehp.estimatedPhysReduction}%)
                </td>
                <td className="num">
                  <strong>{fmtInt(calc.ehp.maxHit.physical, locale)}</strong>
                </td>
                <td className="num">{fmtInt(calc.ehp.ehp.physical, locale)}</td>
              </tr>
              {(["fire", "cold", "lightning", "chaos"] as const).map((res) => {
                const r = calc.ehp.resistances[res];
                const underCap = res !== "chaos" && r.effective < r.cap;
                const negChaos = res === "chaos" && r.effective < 0;
                return (
                  <tr key={res}>
                    <td>{getDamageLabel(res, locale)}</td>
                    <td
                      className={`num ${underCap || negChaos ? "down" : "up"}`}
                    >
                      {r.effective}%{" "}
                      <span className="muted">
                        ({r.uncapped}% / {isJa ? "上限" : "Cap "}
                        {r.cap}%)
                      </span>
                    </td>
                    <td className="num">
                      <strong>{fmtInt(calc.ehp.maxHit[res], locale)}</strong>
                    </td>
                    <td className="num">{fmtInt(calc.ehp.ehp[res], locale)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel-box advisor-box">
        <div
          className="panel-head"
          style={{ marginBottom: showAdvisor ? "12px" : 0 }}
        >
          <div>
            <h2 className="section-title">
              {isJa
                ? "火力・防御の上げ方診断 (Advisor)"
                : "Offense & Defense Upgrade Advisor"}
            </h2>
            <p className="subtitle">
              {isJa
                ? `警告 ${calc.advisor.warnings.length} 件 / 現在のステータスに対する限界効用ランキング`
                : `${calc.advisor.warnings.length} warnings / Marginal stat value ranking`}
            </p>
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setShowAdvisor((prev) => !prev)}
          >
            {showAdvisor
              ? isJa
                ? "折りたたむ"
                : "Collapse"
              : isJa
                ? "展開する"
                : "Expand"}
          </button>
        </div>

        {showAdvisor && (
          <div className="stack-gap">
            {calc.advisor.warnings.length > 0 ? (
              <div className="warning-list">
                {calc.advisor.warnings.map((w) => (
                  <div key={w.id} className={`warning-item ${w.severity}`}>
                    <div className="warning-head">
                      <span
                        className={
                          w.severity === "critical" ? "badge-crit" : "badge-warn"
                        }
                      >
                        {w.severity === "critical"
                          ? isJa
                            ? "重大"
                            : "Critical"
                          : isJa
                            ? "注意"
                            : "Warning"}
                      </span>
                      <strong>{w.title}</strong>
                    </div>
                    <p className="warning-detail">{w.detail}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="up" style={{ margin: 0, fontSize: "0.86rem" }}>
                {isJa
                  ? "致命的な防御の穴・命中低下は検出されていません。"
                  : "No critical defensive gaps or accuracy issues detected."}
              </p>
            )}

            <div className="advisor-grid">
              <div className="advisor-col">
                <h3 className="sub-title">
                  {isJa
                    ? "火力の上げ方ランキング（DPS伸び率）"
                    : "Top Offense Upgrades (% DPS Gain)"}
                </h3>
                {calc.advisor.offenseRanking.length === 0 ? (
                  <p className="muted" style={{ margin: 0, fontSize: "0.84rem" }}>
                    {isJa
                      ? "ベースダメージまたは武器を設定すると提案が表示されます。"
                      : "Set base skill or weapon damage to see offense upgrades."}
                  </p>
                ) : (
                  <div className="rank-list">
                    {calc.advisor.offenseRanking.slice(0, 6).map((rec, i) => (
                      <div key={rec.id} className="rank-item">
                        <div className="rank-main">
                          <span className="rank-num">#{i + 1}</span>
                          <span className="rank-label">{rec.label}</span>
                        </div>
                        <div className="rank-metrics">
                          <strong className="up">
                            +{rec.dpsGainPercent.toFixed(2)}% DPS
                          </strong>
                          <button
                            type="button"
                            className="btn-ghost btn-xs"
                            onClick={() =>
                              handleQuickAddAdviceMod(rec.mod, rec.label)
                            }
                          >
                            {isJa ? "仮追加" : "Test"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="advisor-col">
                <h3 className="sub-title">
                  {isJa
                    ? "防御の上げ方ランキング（Max Hit / EHP伸び率）"
                    : "Top Defense Upgrades (Max Hit / EHP Gain)"}
                </h3>
                {calc.advisor.defenseRanking.length === 0 ? (
                  <p className="muted" style={{ margin: 0, fontSize: "0.84rem" }}>
                    {isJa
                      ? "防御改善候補がありません。"
                      : "No defense upgrade probes available."}
                  </p>
                ) : (
                  <div className="rank-list">
                    {calc.advisor.defenseRanking.slice(0, 6).map((rec, i) => (
                      <div key={rec.id} className="rank-item">
                        <div className="rank-main">
                          <span className="rank-num">#{i + 1}</span>
                          <span className="rank-label">{rec.label}</span>
                        </div>
                        <div className="rank-metrics">
                          <span className="rank-sub-stats">
                            <strong className="up">
                              MaxHit +{rec.minMaxHitGainPercent.toFixed(1)}%
                            </strong>
                            <span className="muted">
                              {" "}
                              / EHP +{rec.ehpGainPercent.toFixed(1)}%
                            </span>
                          </span>
                          <button
                            type="button"
                            className="btn-ghost btn-xs"
                            onClick={() =>
                              handleQuickAddAdviceMod(rec.mod, rec.label)
                            }
                          >
                            {isJa ? "仮追加" : "Test"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="editor-shell">
        <div className="tabs" style={{ marginBottom: "14px" }}>
          {(
            [
              {
                id: "skill",
                label: isJa
                  ? "1. メインスキル & サポート"
                  : "1. Skill & Supports",
              },
              {
                id: "equipment",
                label: isJa ? "2. 装備スロット (10箇所)" : "2. Equipment (10)",
              },
              {
                id: "passives",
                label: isJa
                  ? `3. パッシブ / 合算Mod (${build.passiveMods.length})`
                  : `3. Passives / Mods (${build.passiveMods.length})`,
              },
              {
                id: "config",
                label: isJa
                  ? "4. 計算条件 (敵 / キーストーン)"
                  : "4. Config (Enemy / Keystones)",
              },
              {
                id: "compare",
                label: isJa
                  ? "5. Before / After 装備比較"
                  : "5. Before / After Swap",
              },
            ] as Array<{ id: EditorTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              className={`tab-btn ${activeTab === t.id ? "active" : ""}`}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === "skill" && (
          <div className="panel-box stack-gap">
            <div className="form-grid">
              <label className="field">
                <span className="field-label">
                  {isJa ? "スキル名" : "Skill Name"}
                </span>
                <input
                  type="text"
                  className="input"
                  value={build.mainSkill.name}
                  onChange={(e) =>
                    mutateBuild((prev) => ({
                      ...prev,
                      mainSkill: { ...prev.mainSkill, name: e.target.value },
                    }))
                  }
                />
              </label>

              <label className="field">
                <span className="field-label">{isJa ? "種別" : "Kind"}</span>
                <select
                  className="select"
                  value={build.mainSkill.kind}
                  onChange={(e) =>
                    mutateBuild((prev) => ({
                      ...prev,
                      mainSkill: {
                        ...prev.mainSkill,
                        kind: e.target.value as "attack" | "spell",
                      },
                    }))
                  }
                >
                  <option value="attack">
                    {isJa ? "アタック（武器参照）" : "Attack (Weapon-based)"}
                  </option>
                  <option value="spell">
                    {isJa ? "スペル（スキル基礎値）" : "Spell (Skill base)"}
                  </option>
                </select>
              </label>

              <label className="field">
                <span className="field-label">
                  {isJa
                    ? "ダメージ効率 (Effectiveness %)"
                    : "Damage Effectiveness (%)"}
                </span>
                <input
                  type="number"
                  step="any"
                  className="input"
                  value={build.mainSkill.damageEffectiveness}
                  onChange={(e) =>
                    mutateBuild((prev) => ({
                      ...prev,
                      mainSkill: {
                        ...prev.mainSkill,
                        damageEffectiveness: toNum(e.target.value, 100),
                      },
                    }))
                  }
                />
              </label>

              <label className="field">
                <span className="field-label">
                  {isJa ? "基礎速度 (/秒)" : "Base Speed (/sec)"}
                </span>
                <input
                  type="number"
                  step="0.01"
                  className="input"
                  value={build.mainSkill.baseSpeed}
                  onChange={(e) =>
                    mutateBuild((prev) => ({
                      ...prev,
                      mainSkill: {
                        ...prev.mainSkill,
                        baseSpeed: toNum(e.target.value, 1),
                      },
                    }))
                  }
                />
              </label>

              <label className="field">
                <span className="field-label">
                  {isJa ? "基礎クリティカル率 (%)" : "Base Crit Chance (%)"}
                </span>
                <input
                  type="number"
                  step="0.1"
                  className="input"
                  value={build.mainSkill.baseCritChance}
                  onChange={(e) =>
                    mutateBuild((prev) => ({
                      ...prev,
                      mainSkill: {
                        ...prev.mainSkill,
                        baseCritChance: toNum(e.target.value),
                      },
                    }))
                  }
                />
              </label>
            </div>

            <div className="sub-section">
              <h3 className="sub-title">
                {isJa
                  ? "スキル基礎ダメージ (Min / Max)"
                  : "Skill Base Damage (Min / Max)"}
              </h3>
              <div className="damage-grid">
                {DAMAGE_TYPES.map((type) => (
                  <div key={type} className="damage-box">
                    <span className="field-label">
                      {getDamageLabel(type, locale)}
                    </span>
                    <div className="pair-inputs">
                      <input
                        type="number"
                        step="any"
                        className="input"
                        placeholder="Min"
                        value={build.mainSkill.baseDamage[type].min}
                        onChange={(e) =>
                          mutateBuild((prev) => ({
                            ...prev,
                            mainSkill: {
                              ...prev.mainSkill,
                              baseDamage: {
                                ...prev.mainSkill.baseDamage,
                                [type]: {
                                  ...prev.mainSkill.baseDamage[type],
                                  min: toNum(e.target.value),
                                },
                              },
                            },
                          }))
                        }
                      />
                      <span className="muted">〜</span>
                      <input
                        type="number"
                        step="any"
                        className="input"
                        placeholder="Max"
                        value={build.mainSkill.baseDamage[type].max}
                        onChange={(e) =>
                          mutateBuild((prev) => ({
                            ...prev,
                            mainSkill: {
                              ...prev.mainSkill,
                              baseDamage: {
                                ...prev.mainSkill.baseDamage,
                                [type]: {
                                  ...prev.mainSkill.baseDamage[type],
                                  max: toNum(e.target.value),
                                },
                              },
                            },
                          }))
                        }
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="sub-section">
              <div className="line-editor-head">
                <h3 className="sub-title">
                  {isJa
                    ? "ダメージ変換 (PoE2仕様: 変換後属性のみスケール)"
                    : "Damage Conversion (PoE2: Scales Converted Type Only)"}
                </h3>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() =>
                    mutateBuild((prev) => ({
                      ...prev,
                      mainSkill: {
                        ...prev.mainSkill,
                        conversions: [
                          ...prev.mainSkill.conversions,
                          { from: "physical", to: "lightning", percent: 50 },
                        ],
                      },
                    }))
                  }
                >
                  {isJa ? "+ 変換を追加" : "+ Add Conversion"}
                </button>
              </div>
              {build.mainSkill.conversions.length === 0 ? (
                <p className="muted" style={{ margin: 0, fontSize: "0.82rem" }}>
                  {isJa ? "変換設定はありません" : "No conversions configured"}
                </p>
              ) : (
                <div className="mod-list">
                  {build.mainSkill.conversions.map((conv, idx) => (
                    <div key={idx} className="mod-row">
                      <select
                        className="select"
                        value={conv.from}
                        onChange={(e) =>
                          mutateBuild((prev) => ({
                            ...prev,
                            mainSkill: {
                              ...prev.mainSkill,
                              conversions: prev.mainSkill.conversions.map(
                                (c, i) =>
                                  i === idx
                                    ? { ...c, from: e.target.value as DamageType }
                                    : c
                              ),
                            },
                          }))
                        }
                      >
                        {DAMAGE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {getDamageLabel(t, locale)}
                          </option>
                        ))}
                      </select>
                      <span className="muted">→</span>
                      <select
                        className="select"
                        value={conv.to}
                        onChange={(e) =>
                          mutateBuild((prev) => ({
                            ...prev,
                            mainSkill: {
                              ...prev.mainSkill,
                              conversions: prev.mainSkill.conversions.map(
                                (c, i) =>
                                  i === idx
                                    ? { ...c, to: e.target.value as DamageType }
                                    : c
                              ),
                            },
                          }))
                        }
                      >
                        {DAMAGE_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {getDamageLabel(t, locale)}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        className="input mod-num"
                        value={conv.percent}
                        onChange={(e) =>
                          mutateBuild((prev) => ({
                            ...prev,
                            mainSkill: {
                              ...prev.mainSkill,
                              conversions: prev.mainSkill.conversions.map(
                                (c, i) =>
                                  i === idx
                                    ? { ...c, percent: toNum(e.target.value) }
                                    : c
                              ),
                            },
                          }))
                        }
                      />
                      <span className="muted">%</span>
                      <button
                        type="button"
                        className="btn-danger-ghost"
                        onClick={() =>
                          mutateBuild((prev) => ({
                            ...prev,
                            mainSkill: {
                              ...prev.mainSkill,
                              conversions: prev.mainSkill.conversions.filter(
                                (_, i) => i !== idx
                              ),
                            },
                          }))
                        }
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="sub-section">
              <div className="line-editor-head">
                <h3 className="sub-title">
                  {isJa ? "サポートジェム" : "Support Gems"}
                </h3>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() =>
                    mutateBuild((prev) => ({
                      ...prev,
                      mainSkill: {
                        ...prev.mainSkill,
                        supports: [
                          ...prev.mainSkill.supports,
                          {
                            name: "New Support",
                            enabled: true,
                            mods: [{ stat: "more_damage", value: 25 }],
                          },
                        ],
                      },
                    }))
                  }
                >
                  {isJa ? "+ サポートを追加" : "+ Add Support"}
                </button>
              </div>
              <div className="support-list">
                {build.mainSkill.supports.map((sup, sIdx) => (
                  <div key={sIdx} className="support-card">
                    <div className="support-head">
                      <label className="toggle-label">
                        <input
                          type="checkbox"
                          checked={sup.enabled}
                          onChange={(e) =>
                            mutateBuild((prev) => ({
                              ...prev,
                              mainSkill: {
                                ...prev.mainSkill,
                                supports: prev.mainSkill.supports.map((s, i) =>
                                  i === sIdx
                                    ? { ...s, enabled: e.target.checked }
                                    : s
                                ),
                              },
                            }))
                          }
                        />
                        {isJa ? "有効" : "Enabled"}
                      </label>
                      <input
                        type="text"
                        className="input"
                        value={sup.name}
                        onChange={(e) =>
                          mutateBuild((prev) => ({
                            ...prev,
                            mainSkill: {
                              ...prev.mainSkill,
                              supports: prev.mainSkill.supports.map((s, i) =>
                                i === sIdx ? { ...s, name: e.target.value } : s
                              ),
                            },
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="btn-danger-ghost"
                        onClick={() =>
                          mutateBuild((prev) => ({
                            ...prev,
                            mainSkill: {
                              ...prev.mainSkill,
                              supports: prev.mainSkill.supports.filter(
                                (_, i) => i !== sIdx
                              ),
                            },
                          }))
                        }
                      >
                        {isJa ? "削除" : "Remove"}
                      </button>
                    </div>
                    <ModListEditor
                      mods={sup.mods}
                      locale={locale}
                      onChange={(nextMods) =>
                        mutateBuild((prev) => ({
                          ...prev,
                          mainSkill: {
                            ...prev.mainSkill,
                            supports: prev.mainSkill.supports.map((s, i) =>
                              i === sIdx ? { ...s, mods: nextMods } : s
                            ),
                          },
                        }))
                      }
                      addLabel={
                        isJa ? "+ サポート効果を追加" : "+ Add Support Mod"
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === "equipment" && (
          <div className="stack-gap">
            <div className="panel-box import-box">
              <div className="line-editor-head">
                <h2 className="section-title">
                  {isJa
                    ? "ゲーム内アイテム (Ctrl+C) テキストから自動取り込み（日本語・英語両対応）"
                    : "Import In-Game Item (Ctrl+C) Text (EN & JA Supported)"}
                </h2>
                <div className="inline-actions">
                  <button
                    type="button"
                    className="btn-ghost btn-xs"
                    onClick={() => {
                      setPasteText(sampleBow);
                      setParsedPreview(parsePoe2ItemText(sampleBow));
                    }}
                  >
                    {isJa ? "サンプル弓(JA)を貼付" : "Paste Sample Bow (EN)"}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost btn-xs"
                    onClick={() => {
                      setPasteText(sampleBody);
                      setParsedPreview(parsePoe2ItemText(sampleBody));
                    }}
                  >
                    {isJa ? "サンプル鎧(JA)を貼付" : "Paste Sample Body (EN)"}
                  </button>
                </div>
              </div>

              <textarea
                className="input textarea"
                rows={4}
                placeholder={
                  isJa
                    ? "PoE2ゲーム内（日本語/英語どちらでも可）でアイテムにカーソルを合わせて Ctrl+C し、ここに貼り付けてください"
                    : "Hover an item in PoE2 (English or Japanese client), press Ctrl+C, and paste here"
                }
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
              />

              <div className="inline-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleParseEquipmentPaste}
                  disabled={!pasteText.trim()}
                >
                  {isJa ? "テキストを解析" : "Parse Item Text"}
                </button>
                {parsedPreview && (
                  <>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() =>
                        handleApplyParsedToSlot(
                          parsedPreview.suggestedSlot ?? selectedSlot
                        )
                      }
                    >
                      {isJa
                        ? `${getSlotLabel(parsedPreview.suggestedSlot ?? selectedSlot, locale)} へ適用`
                        : `Apply to ${getSlotLabel(parsedPreview.suggestedSlot ?? selectedSlot, locale)}`}
                    </button>
                    {parsedPreview.suggestedSlot &&
                      parsedPreview.suggestedSlot !== selectedSlot && (
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => handleApplyParsedToSlot(selectedSlot)}
                        >
                          {isJa
                            ? `選択中(${getSlotLabel(selectedSlot, locale)})へ適用`
                            : `Apply to Selected (${getSlotLabel(selectedSlot, locale)})`}
                        </button>
                      )}
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={handleSendParsedToCompare}
                    >
                      {isJa
                        ? "Before / After 比較で試す →"
                        : "Try in Before / After Compare →"}
                    </button>
                  </>
                )}
              </div>

              {parsedPreview && (
                <div className="parse-preview">
                  <div className="tag-row">
                    <span className="tag-pill">
                      {isJa ? "名前: " : "Name: "}
                      {parsedPreview.item.name}
                    </span>
                    <span className="tag-pill">
                      {isJa ? "推定スロット: " : "Detected Slot: "}
                      {parsedPreview.suggestedSlot
                        ? getSlotLabel(parsedPreview.suggestedSlot, locale)
                        : isJa
                          ? "不明"
                          : "Unknown"}
                    </span>
                    <span className="tag-pill">
                      {isJa
                        ? `抽出Mod: ${parsedPreview.item.mods.length}件`
                        : `Parsed Mods: ${parsedPreview.item.mods.length}`}
                    </span>
                    {parsedPreview.ignoredLocalLines.length > 0 && (
                      <span className="tag-pill">
                        {isJa
                          ? `ローカル重複除外: ${parsedPreview.ignoredLocalLines.length}行`
                          : `Local mods skipped: ${parsedPreview.ignoredLocalLines.length}`}
                      </span>
                    )}
                  </div>
                  {parsedPreview.unparsedLines.length > 0 && (
                    <p
                      className="muted"
                      style={{ margin: "6px 0 0", fontSize: "0.78rem" }}
                    >
                      {isJa
                        ? "未対応行（必要に応じて手動追加）: "
                        : "Unparsed lines (add manually if needed): "}
                      {parsedPreview.unparsedLines.join(" / ")}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="equip-layout">
              <div className="panel-box slot-list">
                {EQUIPMENT_SLOTS.map((slot) => {
                  const item = getSlotItem(slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      className={`slot-btn ${selectedSlot === slot ? "active" : ""}`}
                      onClick={() => setSelectedSlot(slot)}
                    >
                      <div className="slot-btn-top">
                        <span className="slot-label">
                          {getSlotLabel(slot, locale)}
                        </span>
                        <span
                          className={item.enabled ? "up" : "muted"}
                          style={{ fontSize: "0.72rem" }}
                        >
                          {item.enabled ? "ON" : "OFF"}
                        </span>
                      </div>
                      <span className="slot-item-name">{item.name}</span>
                    </button>
                  );
                })}
              </div>

              <div className="panel-box stack-gap">
                <div className="line-editor-head">
                  <h2 className="section-title">
                    {isJa
                      ? `${getSlotLabel(selectedSlot, locale)} の編集`
                      : `Edit ${getSlotLabel(selectedSlot, locale)}`}
                  </h2>
                  <label className="toggle-label">
                    <input
                      type="checkbox"
                      checked={activeEquip.enabled}
                      onChange={(e) =>
                        updateSlotItem(selectedSlot, (prev) => ({
                          ...prev,
                          enabled: e.target.checked,
                        }))
                      }
                    />
                    {isJa ? "この装備を計算に含める" : "Include in calculation"}
                  </label>
                </div>

                <label className="field">
                  <span className="field-label">
                    {isJa ? "装備名" : "Item Name"}
                  </span>
                  <input
                    type="text"
                    className="input"
                    value={activeEquip.name}
                    onChange={(e) =>
                      updateSlotItem(selectedSlot, (prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                  />
                </label>

                {selectedSlot === "weapon" ? (
                  <div className="sub-section">
                    <h3 className="sub-title">
                      {isJa ? "武器基礎ステータス" : "Weapon Base Stats"}
                    </h3>
                    <div className="form-grid" style={{ marginBottom: "10px" }}>
                      <label className="field">
                        <span className="field-label">
                          {isJa ? "秒間アタック回数 (APS)" : "Attacks per Second"}
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          className="input"
                          value={activeEquip.weaponBaseSpeed ?? ""}
                          onChange={(e) =>
                            updateSlotItem(selectedSlot, (prev) => ({
                              ...prev,
                              weaponBaseSpeed:
                                e.target.value === ""
                                  ? undefined
                                  : toNum(e.target.value),
                            }))
                          }
                        />
                      </label>
                      <label className="field">
                        <span className="field-label">
                          {isJa
                            ? "武器クリティカル率 (%)"
                            : "Weapon Base Crit (%)"}
                        </span>
                        <input
                          type="number"
                          step="0.1"
                          className="input"
                          value={activeEquip.weaponBaseCrit ?? ""}
                          onChange={(e) =>
                            updateSlotItem(selectedSlot, (prev) => ({
                              ...prev,
                              weaponBaseCrit:
                                e.target.value === ""
                                  ? undefined
                                  : toNum(e.target.value),
                            }))
                          }
                        />
                      </label>
                    </div>
                    <div className="damage-grid">
                      {DAMAGE_TYPES.map((type) => {
                        const range = activeEquip.weaponDamage?.[type] ?? {
                          min: 0,
                          max: 0,
                        };
                        return (
                          <div key={type} className="damage-box">
                            <span className="field-label">
                              {getDamageLabel(type, locale)}
                            </span>
                            <div className="pair-inputs">
                              <input
                                type="number"
                                step="any"
                                className="input"
                                value={range.min}
                                onChange={(e) =>
                                  updateSlotItem(selectedSlot, (prev) => ({
                                    ...prev,
                                    weaponDamage: {
                                      ...prev.weaponDamage,
                                      [type]: {
                                        min: toNum(e.target.value),
                                        max: range.max,
                                      },
                                    },
                                  }))
                                }
                              />
                              <span className="muted">〜</span>
                              <input
                                type="number"
                                step="any"
                                className="input"
                                value={range.max}
                                onChange={(e) =>
                                  updateSlotItem(selectedSlot, (prev) => ({
                                    ...prev,
                                    weaponDamage: {
                                      ...prev.weaponDamage,
                                      [type]: {
                                        min: range.min,
                                        max: toNum(e.target.value),
                                      },
                                    },
                                  }))
                                }
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="sub-section">
                    <h3 className="sub-title">
                      {isJa
                        ? "防具基礎値（ローカル計算済み値）"
                        : "Armour Base Defences (Local Computed)"}
                    </h3>
                    <div className="form-grid">
                      <label className="field">
                        <span className="field-label">
                          {isJa ? "アーマー (Base Armour)" : "Base Armour"}
                        </span>
                        <input
                          type="number"
                          className="input"
                          value={activeEquip.baseArmour ?? 0}
                          onChange={(e) =>
                            updateSlotItem(selectedSlot, (prev) => ({
                              ...prev,
                              baseArmour: toNum(e.target.value),
                            }))
                          }
                        />
                      </label>
                      <label className="field">
                        <span className="field-label">
                          {isJa ? "回避力 (Base Evasion)" : "Base Evasion"}
                        </span>
                        <input
                          type="number"
                          className="input"
                          value={activeEquip.baseEvasion ?? 0}
                          onChange={(e) =>
                            updateSlotItem(selectedSlot, (prev) => ({
                              ...prev,
                              baseEvasion: toNum(e.target.value),
                            }))
                          }
                        />
                      </label>
                      <label className="field">
                        <span className="field-label">
                          {isJa ? "エナジーシールド (Base ES)" : "Base Energy Shield"}
                        </span>
                        <input
                          type="number"
                          className="input"
                          value={activeEquip.baseEs ?? 0}
                          onChange={(e) =>
                            updateSlotItem(selectedSlot, (prev) => ({
                              ...prev,
                              baseEs: toNum(e.target.value),
                            }))
                          }
                        />
                      </label>
                    </div>
                  </div>
                )}

                <div className="sub-section">
                  <h3 className="sub-title">
                    {isJa ? "装備 Mod 一覧" : "Item Mods"}
                  </h3>
                  <ModListEditor
                    mods={activeEquip.mods}
                    locale={locale}
                    onChange={(nextMods) =>
                      updateSlotItem(selectedSlot, (prev) => ({
                        ...prev,
                        mods: nextMods,
                      }))
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "passives" && (
          <div className="panel-box stack-gap">
            <div>
              <h2 className="section-title">
                {isJa
                  ? "パッシブツリー・アセンダンシー・ジュエル合算Mod"
                  : "Aggregated Passive Tree, Ascendancy & Jewel Mods"}
              </h2>
              <p className="subtitle">
                {isJa
                  ? "パッシブ由来の合計Modを自由に追加・調整できます。数値を変えると上部のDPS・EHPに即座に反映されます。"
                  : "Add or adjust total mods from passives and jewels. DPS & EHP update immediately."}
              </p>
            </div>
            <ModListEditor
              mods={build.passiveMods}
              locale={locale}
              onChange={(nextMods) =>
                mutateBuild((prev) => ({ ...prev, passiveMods: nextMods }))
              }
            />
          </div>
        )}

        {activeTab === "config" && (
          <div className="panel-box stack-gap">
            <div
              className="sub-section"
              style={{ borderTop: "none", paddingTop: 0 }}
            >
              <h3 className="sub-title">
                {isJa
                  ? "キャラクター基礎値 & キーストーン"
                  : "Character Base Stats & Keystones"}
              </h3>
              <div className="form-grid">
                <label className="field">
                  <span className="field-label">
                    {isJa ? "キャラクターLv" : "Character Level"}
                  </span>
                  <input
                    type="number"
                    className="input"
                    value={build.config.characterLevel}
                    onChange={(e) =>
                      mutateBuild((prev) => ({
                        ...prev,
                        config: {
                          ...prev.config,
                          characterLevel: toNum(e.target.value, 85),
                        },
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span className="field-label">
                    {isJa ? "基礎ライフ（Lv/Str由来）" : "Base Life (Lv/Str)"}
                  </span>
                  <input
                    type="number"
                    className="input"
                    value={build.config.baseLife}
                    onChange={(e) =>
                      mutateBuild((prev) => ({
                        ...prev,
                        config: {
                          ...prev.config,
                          baseLife: toNum(e.target.value, 1000),
                        },
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span className="field-label">
                    {isJa ? "基礎マナ（Lv/Int由来）" : "Base Mana (Lv/Int)"}
                  </span>
                  <input
                    type="number"
                    className="input"
                    value={build.config.baseMana}
                    onChange={(e) =>
                      mutateBuild((prev) => ({
                        ...prev,
                        config: {
                          ...prev.config,
                          baseMana: toNum(e.target.value, 400),
                        },
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span className="field-label">
                    {isJa
                      ? "基礎命中力（Dex由来）"
                      : "Base Accuracy (Dex)"}
                  </span>
                  <input
                    type="number"
                    className="input"
                    value={build.config.baseAccuracy}
                    onChange={(e) =>
                      mutateBuild((prev) => ({
                        ...prev,
                        config: {
                          ...prev.config,
                          baseAccuracy: toNum(e.target.value, 500),
                        },
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span className="field-label">Mind over Matter (%)</span>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    className="input"
                    value={build.config.momPercent}
                    onChange={(e) =>
                      mutateBuild((prev) => ({
                        ...prev,
                        config: {
                          ...prev.config,
                          momPercent: toNum(e.target.value, 0),
                        },
                      }))
                    }
                  />
                </label>
              </div>
              <div className="keystone-row">
                <label className="toggle-label">
                  <input
                    type="checkbox"
                    checked={build.config.chaosInoculation}
                    onChange={(e) =>
                      mutateBuild((prev) => ({
                        ...prev,
                        config: {
                          ...prev.config,
                          chaosInoculation: e.target.checked,
                        },
                      }))
                    }
                  />
                  {isJa
                    ? "Chaos Inoculation（ライフ=1 / 混沌無効）"
                    : "Chaos Inoculation (Life=1 / Chaos Immune)"}
                </label>
                <label className="toggle-label">
                  <input
                    type="checkbox"
                    checked={build.config.eldritchBattery}
                    onChange={(e) =>
                      mutateBuild((prev) => ({
                        ...prev,
                        config: {
                          ...prev.config,
                          eldritchBattery: e.target.checked,
                        },
                      }))
                    }
                  />
                  {isJa
                    ? "Eldritch Battery（ESをマナへ変換）"
                    : "Eldritch Battery (Convert ES to Mana)"}
                </label>
              </div>
            </div>

            <div className="sub-section">
              <h3 className="sub-title">
                {isJa
                  ? "敵条件 & デバフ（想定ヒット量・耐性）"
                  : "Enemy Conditions & Debuffs"}
              </h3>
              <div className="form-grid">
                <label className="field">
                  <span className="field-label">
                    {isJa ? "想定敵ヒットダメージ" : "Expected Enemy Hit"}
                  </span>
                  <input
                    type="number"
                    step="100"
                    className="input"
                    value={build.config.enemyHitDamage}
                    onChange={(e) =>
                      mutateBuild((prev) => ({
                        ...prev,
                        config: {
                          ...prev.config,
                          enemyHitDamage: toNum(e.target.value, 2500),
                        },
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span className="field-label">
                    {isJa ? "敵レベル" : "Enemy Level"}
                  </span>
                  <input
                    type="number"
                    className="input"
                    value={build.config.enemyLevel}
                    onChange={(e) =>
                      mutateBuild((prev) => ({
                        ...prev,
                        config: {
                          ...prev.config,
                          enemyLevel: toNum(e.target.value, 82),
                        },
                      }))
                    }
                  />
                </label>
                <label className="field">
                  <span className="field-label">
                    {isJa ? "感電 (Shock) 増加ダメージ (%)" : "Shock Effect (%)"}
                  </span>
                  <input
                    type="number"
                    className="input"
                    value={build.config.shockPercent}
                    onChange={(e) =>
                      mutateBuild((prev) => ({
                        ...prev,
                        config: {
                          ...prev.config,
                          shockPercent: toNum(e.target.value, 0),
                        },
                      }))
                    }
                  />
                </label>
                {(["fire", "cold", "lightning", "chaos"] as const).map(
                  (res) => (
                    <label key={res} className="field">
                      <span className="field-label">
                        {isJa
                          ? `敵 ${getDamageLabel(res, locale)} 耐性 (%)`
                          : `Enemy ${getDamageLabel(res, locale)} Res (%)`}
                      </span>
                      <input
                        type="number"
                        className="input"
                        value={build.config.enemyResistances[res]}
                        onChange={(e) =>
                          mutateBuild((prev) => ({
                            ...prev,
                            config: {
                              ...prev.config,
                              enemyResistances: {
                                ...prev.config.enemyResistances,
                                [res]: toNum(e.target.value, 0),
                              },
                            },
                          }))
                        }
                      />
                    </label>
                  )
                )}
                {(["fire", "cold", "lightning"] as const).map((res) => (
                  <label key={`exp-${res}`} className="field">
                    <span className="field-label">
                      {isJa
                        ? `曝露 / Exposure (${getDamageLabel(res, locale)} -%)`
                        : `Exposure (${getDamageLabel(res, locale)} -%)`}
                    </span>
                    <input
                      type="number"
                      className="input"
                      value={build.config.exposure[res] ?? 0}
                      onChange={(e) =>
                        mutateBuild((prev) => ({
                          ...prev,
                          config: {
                            ...prev.config,
                            exposure: {
                              ...prev.config.exposure,
                              [res]: toNum(e.target.value, 0),
                            },
                          },
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="sub-section">
              <label className="field">
                <span className="field-label">
                  {isJa ? "ビルドメモ" : "Build Notes"}
                </span>
                <textarea
                  className="input textarea"
                  rows={3}
                  value={build.notes ?? ""}
                  onChange={(e) =>
                    mutateBuild((prev) => ({
                      ...prev,
                      notes: e.target.value || null,
                    }))
                  }
                />
              </label>
            </div>
          </div>
        )}

        {activeTab === "compare" && (
          <div className="stack-gap">
            <div className="panel-box stack-gap">
              <div className="line-editor-head">
                <div>
                  <h2 className="section-title">
                    {isJa
                      ? "Before / After 装備入替シミュレーター"
                      : "Before / After Equipment Swap Simulator"}
                  </h2>
                  <p className="subtitle">
                    {isJa
                      ? `現在装備（${swapComparison.beforeItemName}）と候補装備（${swapComparison.afterItemName}）を入れ替えた場合の差分を比較します`
                      : `Comparing current (${swapComparison.beforeItemName}) vs candidate (${swapComparison.afterItemName})`}
                  </p>
                </div>
                <div className="inline-actions">
                  <select
                    className="select"
                    aria-label={isJa ? "比較スロット" : "Compare slot"}
                    value={compareSlot}
                    onChange={(e) =>
                      handleSelectCompareSlot(e.target.value as EquipmentSlot)
                    }
                  >
                    {EQUIPMENT_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {getSlotLabel(slot, locale)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={handleCommitCompareCandidate}
                  >
                    {isJa
                      ? "この候補を本番スロットへ反映"
                      : "Apply Candidate to Build"}
                  </button>
                </div>
              </div>

              <div className="cards-grid" style={{ marginBottom: 0 }}>
                <MetricDiffCard
                  label={isJa ? "Total DPS 変化" : "Total DPS Delta"}
                  metric={swapComparison.totalDps}
                  locale={locale}
                />
                <MetricDiffCard
                  label={isJa ? "平均 EHP 変化" : "Average EHP Delta"}
                  metric={swapComparison.averageEhp}
                  locale={locale}
                />
                <MetricDiffCard
                  label={isJa ? "最小 Max Hit 変化" : "Min Max Hit Delta"}
                  metric={swapComparison.minMaxHit}
                  locale={locale}
                />
                <MetricDiffCard
                  label={isJa ? "物理 Max Hit 変化" : "Physical Max Hit Delta"}
                  metric={swapComparison.physMaxHit}
                  locale={locale}
                />
              </div>

              <div className="res-diff-row">
                {(["fire", "cold", "lightning", "chaos"] as const).map(
                  (res) => {
                    const r = swapComparison.resistances[res];
                    return (
                      <div key={res} className="res-diff-pill">
                        <span className="muted">
                          {getDamageLabel(res, locale)}:
                        </span>{" "}
                        <span>
                          {r.before}% → <strong>{r.after}%</strong>
                        </span>{" "}
                        <span className={diffClass(r.diff)}>
                          ({r.diff > 0 ? "+" : ""}
                          {r.diff}%)
                        </span>
                      </div>
                    );
                  }
                )}
              </div>
            </div>

            <div className="panel-box stack-gap">
              <div className="line-editor-head">
                <h3 className="sub-title">
                  {isJa
                    ? "候補装備を Ctrl+C テキストから読み込む（日本語・英語両対応）"
                    : "Load Candidate from Ctrl+C Text (EN & JA)"}
                </h3>
                <div className="inline-actions">
                  <button
                    type="button"
                    className="btn-ghost btn-xs"
                    onClick={() => {
                      setComparePasteText(sampleBow);
                      const p = parsePoe2ItemText(sampleBow);
                      setCompareSlot(p.suggestedSlot ?? "weapon");
                      setCompareCandidate({
                        ...p.item,
                        slot: p.suggestedSlot ?? "weapon",
                      });
                      setCompareParseInfo({
                        ignoredCount: p.ignoredLocalLines.length,
                        unparsedLines: p.unparsedLines,
                      });
                    }}
                  >
                    {isJa ? "サンプル強弓(JA)で比較" : "Compare Sample Bow (EN)"}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost btn-xs"
                    onClick={() => {
                      setComparePasteText(sampleBody);
                      const p = parsePoe2ItemText(sampleBody);
                      setCompareSlot(p.suggestedSlot ?? "body");
                      setCompareCandidate({
                        ...p.item,
                        slot: p.suggestedSlot ?? "body",
                      });
                      setCompareParseInfo({
                        ignoredCount: p.ignoredLocalLines.length,
                        unparsedLines: p.unparsedLines,
                      });
                    }}
                  >
                    {isJa ? "サンプル強鎧(JA)で比較" : "Compare Sample Body (EN)"}
                  </button>
                </div>
              </div>

              <textarea
                className="input textarea"
                rows={4}
                placeholder={
                  isJa
                    ? "トレードサイトやゲーム内（日本語/英語）からコピーした候補アイテムのテキストを貼り付け"
                    : "Paste candidate item text copied from trade site or in-game (EN/JA)"
                }
                value={comparePasteText}
                onChange={(e) => setComparePasteText(e.target.value)}
              />

              <div className="inline-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={handleParseComparePaste}
                  disabled={!comparePasteText.trim()}
                >
                  {isJa ? "候補として解析・比較する" : "Parse & Compare"}
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => handleSelectCompareSlot(compareSlot)}
                >
                  {isJa
                    ? `現在の ${getSlotLabel(compareSlot, locale)} からリセット`
                    : `Reset from Current ${getSlotLabel(compareSlot, locale)}`}
                </button>
              </div>

              {compareParseInfo && (
                <p className="muted" style={{ margin: 0, fontSize: "0.8rem" }}>
                  {isJa
                    ? `ローカル重複除外: ${compareParseInfo.ignoredCount}行`
                    : `Local mods skipped: ${compareParseInfo.ignoredCount}`}
                  {compareParseInfo.unparsedLines.length > 0
                    ? `${isJa ? " / 未対応行: " : " / Unparsed: "}${compareParseInfo.unparsedLines.join(" / ")}`
                    : isJa
                      ? " / 全Mod解析成功"
                      : " / All mods parsed"}
                </p>
              )}

              <div className="sub-section">
                <h3 className="sub-title">
                  {isJa ? "候補装備の微調整" : "Fine-tune Candidate Item"}
                </h3>
                <label className="field">
                  <span className="field-label">
                    {isJa ? "候補装備名" : "Candidate Name"}
                  </span>
                  <input
                    type="text"
                    className="input"
                    value={compareCandidate.name}
                    onChange={(e) =>
                      setCompareCandidate((prev) => ({
                        ...prev,
                        name: e.target.value,
                      }))
                    }
                  />
                </label>

                {compareSlot === "weapon" ? (
                  <div className="form-grid">
                    <label className="field">
                      <span className="field-label">
                        {isJa ? "秒間アタック回数 (APS)" : "Attacks per Second"}
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        className="input"
                        value={compareCandidate.weaponBaseSpeed ?? ""}
                        onChange={(e) =>
                          setCompareCandidate((prev) => ({
                            ...prev,
                            weaponBaseSpeed:
                              e.target.value === ""
                                ? undefined
                                : toNum(e.target.value),
                          }))
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">
                        {isJa
                          ? "武器クリティカル率 (%)"
                          : "Weapon Base Crit (%)"}
                      </span>
                      <input
                        type="number"
                        step="0.1"
                        className="input"
                        value={compareCandidate.weaponBaseCrit ?? ""}
                        onChange={(e) =>
                          setCompareCandidate((prev) => ({
                            ...prev,
                            weaponBaseCrit:
                              e.target.value === ""
                                ? undefined
                                : toNum(e.target.value),
                          }))
                        }
                      />
                    </label>
                  </div>
                ) : (
                  <div className="form-grid">
                    <label className="field">
                      <span className="field-label">
                        {isJa ? "アーマー (Base Armour)" : "Base Armour"}
                      </span>
                      <input
                        type="number"
                        className="input"
                        value={compareCandidate.baseArmour ?? 0}
                        onChange={(e) =>
                          setCompareCandidate((prev) => ({
                            ...prev,
                            baseArmour: toNum(e.target.value),
                          }))
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">
                        {isJa ? "回避力 (Base Evasion)" : "Base Evasion"}
                      </span>
                      <input
                        type="number"
                        className="input"
                        value={compareCandidate.baseEvasion ?? 0}
                        onChange={(e) =>
                          setCompareCandidate((prev) => ({
                            ...prev,
                            baseEvasion: toNum(e.target.value),
                          }))
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">
                        {isJa ? "エナジーシールド (Base ES)" : "Base Energy Shield"}
                      </span>
                      <input
                        type="number"
                        className="input"
                        value={compareCandidate.baseEs ?? 0}
                        onChange={(e) =>
                          setCompareCandidate((prev) => ({
                            ...prev,
                            baseEs: toNum(e.target.value),
                          }))
                        }
                      />
                    </label>
                  </div>
                )}

                <ModListEditor
                  mods={compareCandidate.mods}
                  locale={locale}
                  onChange={(nextMods) =>
                    setCompareCandidate((prev) => ({ ...prev, mods: nextMods }))
                  }
                  addLabel={
                    isJa ? "+ 候補装備にModを追加" : "+ Add Candidate Mod"
                  }
                />
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
