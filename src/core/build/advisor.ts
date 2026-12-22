import type { Locale } from "../i18n/types";
import { calculateDps } from "./dps";
import { calculateEhp } from "./ehp";
import type {
  BuildAdvisorResult,
  BuildMod,
  BuildModStat,
  BuildProfileData,
  DamageType,
  DefenseWarning,
  DpsResult,
  EhpResult,
  PatchConstants,
  UpgradeRecommendation,
} from "./types";

function pctGain(next: number, base: number): number {
  if (!Number.isFinite(next) || !Number.isFinite(base) || base <= 0) return 0;
  return Math.round(((next - base) / base) * 10000) / 100;
}

function getAddedStatForDamageType(
  type: DamageType,
  locale: Locale
): { stat: BuildModStat; label: string } {
  const isJa = locale === "ja";
  switch (type) {
    case "fire":
      return {
        stat: "added_fire",
        label: isJa ? "火フラットダメージ +25" : "Flat Fire Damage +25",
      };
    case "cold":
      return {
        stat: "added_cold",
        label: isJa ? "冷気フラットダメージ +25" : "Flat Cold Damage +25",
      };
    case "lightning":
      return {
        stat: "added_lightning",
        label: isJa ? "雷フラットダメージ +25" : "Flat Lightning Damage +25",
      };
    case "chaos":
      return {
        stat: "added_chaos",
        label: isJa ? "混沌フラットダメージ +25" : "Flat Chaos Damage +25",
      };
    default:
      return {
        stat: "added_phys",
        label: isJa ? "物理フラットダメージ +25" : "Flat Physical Damage +25",
      };
  }
}

const RES_NAME: Record<"fire" | "cold" | "lightning", { ja: string; en: string }> = {
  fire: { ja: "火", en: "Fire" },
  cold: { ja: "冷気", en: "Cold" },
  lightning: { ja: "雷", en: "Lightning" },
};

export function generateBuildAdvice(
  build: BuildProfileData,
  patch: PatchConstants,
  baseDps: DpsResult,
  baseEhp: EhpResult,
  locale: Locale = "ja"
): BuildAdvisorResult {
  const isJa = locale === "ja";
  const warnings: DefenseWarning[] = [];
  const enemyHit = Math.max(
    100,
    build.config.enemyHitDamage || patch.defaultEnemyHit
  );

  for (const resKey of ["fire", "cold", "lightning"] as const) {
    const r = baseEhp.resistances[resKey];
    if (r.effective < r.cap) {
      const gap = Math.round(r.cap - r.effective);
      warnings.push({
        id: `res-${resKey}`,
        severity: r.effective < 60 ? "critical" : "warning",
        title: isJa
          ? `${RES_NAME[resKey].ja}耐性が上限未達 (${r.effective}% / ${r.cap}%)`
          : `${RES_NAME[resKey].en} Res under cap (${r.effective}% / ${r.cap}%)`,
        detail: isJa
          ? `あと +${gap}% 盛ることで元素ダメージの即死リスクを大きく減らせます。`
          : `Add +${gap}% more to significantly reduce elemental one-shot risk.`,
      });
    }
  }

  if (!build.config.chaosInoculation) {
    const chaos = baseEhp.resistances.chaos;
    if (chaos.effective < 0) {
      warnings.push({
        id: "res-chaos-negative",
        severity: "critical",
        title: isJa
          ? `混沌耐性がマイナス (${chaos.effective}%)`
          : `Negative Chaos Resistance (${chaos.effective}%)`,
        detail: isJa
          ? "エンドゲームでの混沌ダメージが致命傷になりやすいため、最低0%〜30%以上を優先してください。"
          : "Chaos damage in endgame can be lethal. Prioritize reaching at least 0%–30%+.",
      });
    } else if (chaos.effective < 30) {
      warnings.push({
        id: "res-chaos-low",
        severity: "warning",
        title: isJa
          ? `混沌耐性が低め (${chaos.effective}%)`
          : `Low Chaos Resistance (${chaos.effective}%)`,
        detail: isJa
          ? "指輪・アミュレット・ベルトで混沌耐性を積むと安定します。"
          : "Adding Chaos Resistance on rings, amulet, or belt will improve stability.",
      });
    }
  }

  if (build.mainSkill.kind === "attack" && baseDps.hitChance < 98) {
    warnings.push({
      id: "low-hit-chance",
      severity: baseDps.hitChance < 90 ? "critical" : "warning",
      title: isJa
        ? `命中率 (Hit Chance) が低下 (${baseDps.hitChance}%)`
        : `Low Hit Chance (${baseDps.hitChance}%)`,
      detail: isJa
        ? "命中力 (Accuracy) を補うだけでクリティカル判定とDPSの両方が安定して伸びます。"
        : "Investing in Accuracy reliably boosts both crit consistency and overall DPS.",
    });
  }

  const physMax = baseEhp.maxHit.physical ?? 0;
  if (physMax < enemyHit * 1.6) {
    warnings.push({
      id: "low-phys-max-hit",
      severity: "critical",
      title: isJa
        ? `物理 Max Hit が不足 (${physMax.toLocaleString("en-US")})`
        : `Low Physical Max Hit (${physMax.toLocaleString("en-US")})`,
      detail: isJa
        ? `想定ヒット (${enemyHit.toLocaleString("en-US")}) に対して余裕が少なめです。ライフ/ES増強・アーマー・物理→元素変換の導入を検討してください。`
        : `Thin margin against expected hit (${enemyHit.toLocaleString("en-US")}). Consider more Life/ES, Armour, or Physical Taken as Elemental.`,
    });
  } else if (physMax < enemyHit * 2.5) {
    warnings.push({
      id: "mid-phys-max-hit",
      severity: "warning",
      title: isJa
        ? `物理 Max Hit がやや薄め (${physMax.toLocaleString("en-US")})`
        : `Moderate Physical Max Hit (${physMax.toLocaleString("en-US")})`,
      detail: isJa
        ? "ボスの強物理攻撃に耐えるため、ベースプール増強か物理変換があると安心です。"
        : "Extra base pool or physical-to-elemental shift helps survive heavy boss slams.",
    });
  }

  if (baseEhp.effectivePool < 2500) {
    warnings.push({
      id: "low-pool",
      severity: "warning",
      title: isJa
        ? `有効耐久プール (Life/ES/MoM) が低め (${baseEhp.effectivePool.toLocaleString("en-US")})`
        : `Low Effective Pool (${baseEhp.effectivePool.toLocaleString("en-US")})`,
      detail: isJa
        ? "回避やブロックに頼る構成でも、素のプールが低いと一撃死が増えます。"
        : "Even with high evasion or block, a low base pool increases one-shot risk.",
    });
  }

  const addedProbe = getAddedStatForDamageType(
    baseDps.dominantDamageType,
    locale
  );

  const offenseProbes: Array<{ id: string; label: string; mod: BuildMod }> = [
    {
      id: "off-inc-dmg",
      label: isJa ? "ダメージ増加 (Increased) +30%" : "Increased Damage +30%",
      mod: { stat: "inc_damage", value: 30 },
    },
    {
      id: "off-more-dmg",
      label: isJa ? "ダメージ上昇 (More) +15%" : "More Damage +15%",
      mod: { stat: "more_damage", value: 15 },
    },
    {
      id: "off-speed",
      label:
        build.mainSkill.kind === "attack"
          ? isJa
            ? "アタックスピード +12%"
            : "Attack Speed +12%"
          : isJa
            ? "キャストスピード +12%"
            : "Cast Speed +12%",
      mod: { stat: "inc_speed", value: 12 },
    },
    {
      id: "off-added-flat",
      label: addedProbe.label,
      mod: { stat: addedProbe.stat, value: 25 },
    },
    {
      id: "off-crit-chance",
      label: isJa
        ? "クリティカル率増加 +40%"
        : "Increased Crit Chance +40%",
      mod: { stat: "inc_crit_chance", value: 40 },
    },
    {
      id: "off-crit-bonus",
      label: isJa
        ? "クリティカルダメージボーナス +35%"
        : "Critical Damage Bonus +35%",
      mod: { stat: "crit_bonus", value: 35 },
    },
    {
      id: "off-elem-pen",
      label: isJa ? "元素耐性貫通 +10%" : "Elemental Penetration +10%",
      mod: { stat: "pen_elemental", value: 10 },
    },
  ];

  if (build.mainSkill.kind === "attack" && baseDps.hitChance < 99.9) {
    offenseProbes.push({
      id: "off-accuracy",
      label: isJa ? "命中力 (Accuracy) +350" : "Accuracy Rating +350",
      mod: { stat: "accuracy", value: 350 },
    });
  }

  const defenseProbes: Array<{ id: string; label: string; mod: BuildMod }> = [];
  if (!build.config.chaosInoculation) {
    defenseProbes.push(
      {
        id: "def-flat-life",
        label: isJa ? "最大ライフ +120" : "Maximum Life +120",
        mod: { stat: "flat_life", value: 120 },
      },
      {
        id: "def-inc-life",
        label: isJa ? "最大ライフ増加 +15%" : "Increased Maximum Life +15%",
        mod: { stat: "inc_life", value: 15 },
      },
      {
        id: "def-chaos-res",
        label: isJa ? "混沌耐性 +20%" : "Chaos Resistance +20%",
        mod: { stat: "res_chaos", value: 20 },
      }
    );
  }

  defenseProbes.push(
    {
      id: "def-flat-es",
      label: isJa ? "最大エナジーシールド +150" : "Maximum Energy Shield +150",
      mod: { stat: "flat_es", value: 150 },
    },
    {
      id: "def-inc-es",
      label: isJa
        ? "エナジーシールド増加 +25%"
        : "Increased Energy Shield +25%",
      mod: { stat: "inc_es", value: 25 },
    },
    {
      id: "def-armour",
      label: isJa ? "アーマー +1,500" : "Armour +1,500",
      mod: { stat: "flat_armour", value: 1500 },
    },
    {
      id: "def-evasion",
      label: isJa ? "回避力 (Evasion) +1,500" : "Evasion Rating +1,500",
      mod: { stat: "flat_evasion", value: 1500 },
    },
    {
      id: "def-block",
      label: isJa ? "ブロック率 +10%" : "Block Chance +10%",
      mod: { stat: "block_chance", value: 10 },
    },
    {
      id: "def-all-res",
      label: isJa ? "全元素耐性 +15%" : "All Elemental Resistances +15%",
      mod: { stat: "res_all_elemental", value: 15 },
    },
    {
      id: "def-max-res",
      label: isJa
        ? "全元素最大耐性 +2%"
        : "Max All Elemental Resistances +2%",
      mod: { stat: "max_res_all_elemental", value: 2 },
    },
    {
      id: "def-phys-shift",
      label: isJa
        ? "物理ダメージを火として受ける +10%"
        : "Physical Taken as Fire +10%",
      mod: { stat: "phys_taken_as_fire", value: 10 },
    }
  );

  const evaluateProbe = (
    probe: { id: string; label: string; mod: BuildMod },
    category: "offense" | "defense"
  ): UpgradeRecommendation => {
    const simulated: BuildProfileData = {
      ...build,
      passiveMods: [...build.passiveMods, probe.mod],
    };
    const nextDps = calculateDps(simulated, patch);
    const nextEhp = calculateEhp(simulated, patch);

    return {
      id: probe.id,
      category,
      label: probe.label,
      mod: probe.mod,
      dpsGainPercent: pctGain(nextDps.totalDps, baseDps.totalDps),
      ehpGainPercent: pctGain(nextEhp.averageEhp, baseEhp.averageEhp),
      minMaxHitGainPercent: pctGain(nextEhp.minMaxHit, baseEhp.minMaxHit),
      physMaxHitGainPercent: pctGain(
        nextEhp.maxHit.physical ?? 0,
        baseEhp.maxHit.physical ?? 0
      ),
    };
  };

  const offenseRanking = offenseProbes
    .map((p) => evaluateProbe(p, "offense"))
    .filter((r) => r.dpsGainPercent > 0.05)
    .sort((a, b) => b.dpsGainPercent - a.dpsGainPercent);

  const defenseRanking = defenseProbes
    .map((p) => evaluateProbe(p, "defense"))
    .filter(
      (r) =>
        r.ehpGainPercent > 0.05 ||
        r.minMaxHitGainPercent > 0.05 ||
        r.physMaxHitGainPercent > 0.05
    )
    .sort((a, b) => {
      const scoreA =
        a.minMaxHitGainPercent * 0.55 +
        a.ehpGainPercent * 0.35 +
        a.physMaxHitGainPercent * 0.1;
      const scoreB =
        b.minMaxHitGainPercent * 0.55 +
        b.ehpGainPercent * 0.35 +
        b.physMaxHitGainPercent * 0.1;
      return scoreB - scoreA;
    });

  return {
    warnings,
    offenseRanking,
    defenseRanking,
  };
}
