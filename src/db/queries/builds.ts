import { desc, eq } from "drizzle-orm";
import {
  calculateFullBuild,
  DEFAULT_PATCH_CONSTANTS,
  EQUIPMENT_SLOTS,
  type BuildConfig,
  type BuildMod,
  type BuildProfileData,
  type EquipmentItem,
  type FullBuildCalculation,
  type MainSkillConfig,
  type PatchConstants,
} from "../../core/build";
import { db } from "../client";
import { buildProfiles, gamePatches } from "../schema";

export interface PatchOption {
  version: string;
  label: string;
  isDefault: boolean;
  constants: PatchConstants;
}

export interface BuildListItem {
  id: string;
  name: string;
  className: string;
  patchVersion: string;
  mainSkillName: string;
  mainSkillKind: "attack" | "spell";
  notes: string | null;
  updatedAt: string;
  summary: {
    totalDps: number;
    averageEhp: number;
    minMaxHit: number;
    physMaxHit: number;
    warningCount: number;
    criticalWarningCount: number;
  };
}

export interface BuildListResponse {
  patches: PatchOption[];
  builds: BuildListItem[];
}

export interface BuildDetailResponse {
  build: BuildProfileData & { createdAt: string; updatedAt: string };
  patch: PatchOption;
  patches: PatchOption[];
  calculation: FullBuildCalculation;
}

export interface CreateBuildInput {
  name: string;
  className?: string;
  patchVersion?: string;
  mainSkillKind?: "attack" | "spell";
  mainSkillName?: string;
  notes?: string | null;
}

export interface UpdateBuildInput {
  name?: string;
  className?: string;
  patchVersion?: string;
  mainSkill?: MainSkillConfig;
  equipment?: EquipmentItem[];
  passiveMods?: BuildMod[];
  config?: BuildConfig;
  notes?: string | null;
}

function slugify(value: string): string {
  const base = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `build-${Date.now()}`;
}

function generateUniqueBuildId(name: string): string {
  let id = slugify(name);
  const existing = db
    .select({ id: buildProfiles.id })
    .from(buildProfiles)
    .where(eq(buildProfiles.id, id))
    .limit(1)
    .get();

  if (existing) {
    id = `${id}-${Math.random().toString(36).slice(2, 6)}`;
  }
  return id;
}

function ensureDefaultPatch(): PatchOption {
  const existing = db
    .select()
    .from(gamePatches)
    .orderBy(desc(gamePatches.isDefault), desc(gamePatches.version))
    .limit(1)
    .get();

  if (existing) {
    return {
      version: existing.version,
      label: existing.label,
      isDefault: existing.isDefault,
      constants: existing.constants,
    };
  }

  const now = new Date().toISOString();
  const created = {
    version: "0.2.0",
    label: "PoE2 0.2.x (Default)",
    isDefault: true,
    constants: DEFAULT_PATCH_CONSTANTS,
    updatedAt: now,
  };
  db.insert(gamePatches).values(created).run();
  return {
    version: created.version,
    label: created.label,
    isDefault: created.isDefault,
    constants: created.constants,
  };
}

function listPatches(): PatchOption[] {
  const rows = db
    .select()
    .from(gamePatches)
    .orderBy(desc(gamePatches.isDefault), desc(gamePatches.version))
    .all();

  if (rows.length === 0) {
    return [ensureDefaultPatch()];
  }

  return rows.map((r) => ({
    version: r.version,
    label: r.label,
    isDefault: r.isDefault,
    constants: r.constants,
  }));
}

function buildStarterEquipment(): EquipmentItem[] {
  return EQUIPMENT_SLOTS.map((slot) => ({
    slot,
    name: `Empty ${slot}`,
    enabled: false,
    mods: [],
  }));
}

function buildStarterSkill(
  kind: "attack" | "spell",
  name: string
): MainSkillConfig {
  if (kind === "spell") {
    return {
      name,
      kind: "spell",
      damageEffectiveness: 100,
      baseSpeed: 1.5,
      baseCritChance: 8,
      baseDamage: {
        physical: { min: 0, max: 0 },
        fire: { min: 0, max: 0 },
        cold: { min: 0, max: 0 },
        lightning: { min: 120, max: 480 },
        chaos: { min: 0, max: 0 },
      },
      conversions: [],
      supports: [],
    };
  }

  return {
    name,
    kind: "attack",
    damageEffectiveness: 130,
    baseSpeed: 1.3,
    baseCritChance: 7,
    baseDamage: {
      physical: { min: 0, max: 0 },
      fire: { min: 0, max: 0 },
      cold: { min: 0, max: 0 },
      lightning: { min: 0, max: 0 },
      chaos: { min: 0, max: 0 },
    },
    conversions: [],
    supports: [],
  };
}

function buildStarterConfig(): BuildConfig {
  return {
    characterLevel: 85,
    enemyLevel: 82,
    enemyResistances: { physical: 0, fire: 30, cold: 30, lightning: 30, chaos: 0 },
    enemyHitDamage: 2500,
    enemyAccuracy: 600,
    shockPercent: 0,
    exposure: {},
    baseLife: 1400,
    baseMana: 500,
    baseAccuracy: 650,
    momPercent: 0,
    chaosInoculation: false,
    eldritchBattery: false,
  };
}

export function getBuildListData(): BuildListResponse {
  const patches = listPatches();
  const patchMap = new Map(patches.map((p) => [p.version, p.constants]));

  const rows = db
    .select()
    .from(buildProfiles)
    .orderBy(desc(buildProfiles.updatedAt), buildProfiles.name)
    .all();

  const builds: BuildListItem[] = rows.map((row) => {
    const profile: BuildProfileData = {
      id: row.id,
      name: row.name,
      className: row.className,
      patchVersion: row.patchVersion,
      mainSkill: row.mainSkill,
      equipment: row.equipment,
      passiveMods: row.passiveMods,
      config: row.config,
      notes: row.notes,
    };
    const patchConstants =
      patchMap.get(row.patchVersion) ?? DEFAULT_PATCH_CONSTANTS;
    const calc = calculateFullBuild(profile, patchConstants);

    return {
      id: row.id,
      name: row.name,
      className: row.className,
      patchVersion: row.patchVersion,
      mainSkillName: row.mainSkill.name,
      mainSkillKind: row.mainSkill.kind,
      notes: row.notes,
      updatedAt: row.updatedAt,
      summary: {
        totalDps: calc.dps.totalDps,
        averageEhp: calc.ehp.averageEhp,
        minMaxHit: calc.ehp.minMaxHit,
        physMaxHit: calc.ehp.maxHit.physical ?? 0,
        warningCount: calc.advisor.warnings.length,
        criticalWarningCount: calc.advisor.warnings.filter(
          (w) => w.severity === "critical"
        ).length,
      },
    };
  });

  return { patches, builds };
}

export function getBuildDetailData(id: string): BuildDetailResponse | null {
  const row = db
    .select()
    .from(buildProfiles)
    .where(eq(buildProfiles.id, id))
    .limit(1)
    .get();

  if (!row) return null;

  const patches = listPatches();
  const patch =
    patches.find((p) => p.version === row.patchVersion) ?? patches[0];

  const build: BuildProfileData & { createdAt: string; updatedAt: string } = {
    id: row.id,
    name: row.name,
    className: row.className,
    patchVersion: row.patchVersion,
    mainSkill: row.mainSkill,
    equipment: row.equipment,
    passiveMods: row.passiveMods,
    config: row.config,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };

  const calculation = calculateFullBuild(build, patch.constants);

  return {
    build,
    patch,
    patches,
    calculation,
  };
}

export function createBuildProfile(
  input: CreateBuildInput
): BuildDetailResponse {
  const name = input.name.trim();
  if (!name) {
    throw new Error("ビルド名（name）は必須です");
  }

  const patches = listPatches();
  const patch =
    patches.find((p) => p.version === input.patchVersion) ?? patches[0];

  const kind: "attack" | "spell" =
    input.mainSkillKind === "spell" ? "spell" : "attack";
  const skillName =
    input.mainSkillName?.trim() ||
    (kind === "spell" ? "Custom Spell" : "Custom Attack");

  const id = generateUniqueBuildId(name);
  const now = new Date().toISOString();

  db.insert(buildProfiles)
    .values({
      id,
      name,
      className: input.className?.trim() || "Custom",
      patchVersion: patch.version,
      mainSkill: buildStarterSkill(kind, skillName),
      equipment: buildStarterEquipment(),
      passiveMods: [
        { stat: "res_all_elemental", value: 45 },
        { stat: "inc_damage", value: 120 },
      ],
      config: buildStarterConfig(),
      notes: input.notes?.trim() || null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return getBuildDetailData(id)!;
}

export function updateBuildProfile(
  id: string,
  input: UpdateBuildInput
): BuildDetailResponse | null {
  const existing = db
    .select()
    .from(buildProfiles)
    .where(eq(buildProfiles.id, id))
    .limit(1)
    .get();

  if (!existing) return null;

  const patches = listPatches();
  const nextPatchVersion =
    input.patchVersion && patches.some((p) => p.version === input.patchVersion)
      ? input.patchVersion
      : existing.patchVersion;

  const now = new Date().toISOString();

  db.update(buildProfiles)
    .set({
      name:
        typeof input.name === "string" && input.name.trim().length > 0
          ? input.name.trim()
          : existing.name,
      className:
        typeof input.className === "string" && input.className.trim().length > 0
          ? input.className.trim()
          : existing.className,
      patchVersion: nextPatchVersion,
      mainSkill: input.mainSkill ?? existing.mainSkill,
      equipment: input.equipment ?? existing.equipment,
      passiveMods: input.passiveMods ?? existing.passiveMods,
      config: input.config ?? existing.config,
      notes:
        input.notes !== undefined
          ? input.notes?.trim() || null
          : existing.notes,
      updatedAt: now,
    })
    .where(eq(buildProfiles.id, id))
    .run();

  return getBuildDetailData(id);
}

export function duplicateBuildProfile(
  sourceId: string,
  requestedName?: string
): BuildDetailResponse | null {
  const source = db
    .select()
    .from(buildProfiles)
    .where(eq(buildProfiles.id, sourceId))
    .limit(1)
    .get();

  if (!source) return null;

  const nextName = requestedName?.trim() || `${source.name} (Copy)`;
  const nextId = generateUniqueBuildId(nextName);
  const now = new Date().toISOString();

  db.insert(buildProfiles)
    .values({
      id: nextId,
      name: nextName,
      className: source.className,
      patchVersion: source.patchVersion,
      mainSkill: source.mainSkill,
      equipment: source.equipment,
      passiveMods: source.passiveMods,
      config: source.config,
      notes: source.notes,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  return getBuildDetailData(nextId);
}

export function deleteBuildProfile(id: string): boolean {
  const result = db
    .delete(buildProfiles)
    .where(eq(buildProfiles.id, id))
    .run();
  return result.changes > 0;
}
