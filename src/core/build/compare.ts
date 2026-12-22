import { calculateDps } from "./dps";
import { calculateEhp } from "./ehp";
import {
  DEFAULT_PATCH_CONSTANTS,
  type BuildProfileData,
  type EquipmentItem,
  type EquipmentSlot,
  type PatchConstants,
  type ResistanceType,
} from "./types";

export interface MetricDiff {
  before: number;
  after: number;
  diff: number;
  diffPercent: number | null;
}

export interface ResistanceDiff {
  before: number;
  after: number;
  diff: number;
}

export interface EquipmentSwapComparison {
  slot: EquipmentSlot;
  beforeItemName: string;
  afterItemName: string;
  totalDps: MetricDiff;
  averageHit: MetricDiff;
  averageEhp: MetricDiff;
  minMaxHit: MetricDiff;
  physMaxHit: MetricDiff;
  resistances: Record<ResistanceType, ResistanceDiff>;
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function buildMetricDiff(before: number, after: number): MetricDiff {
  const diff = round(after - before, 2);
  const diffPercent =
    before > 0 ? round(((after - before) / before) * 100, 2) : null;
  return {
    before: round(before, 2),
    after: round(after, 2),
    diff,
    diffPercent,
  };
}

export function applyEquipmentSwap(
  build: BuildProfileData,
  slot: EquipmentSlot,
  candidate: Omit<EquipmentItem, "slot"> | EquipmentItem
): BuildProfileData {
  const nextItem: EquipmentItem = {
    ...candidate,
    slot,
  };
  const exists = build.equipment.some((e) => e.slot === slot);
  const nextEquipment = exists
    ? build.equipment.map((e) => (e.slot === slot ? nextItem : e))
    : [...build.equipment, nextItem];

  return {
    ...build,
    equipment: nextEquipment,
  };
}

export function compareEquipmentSwap(
  build: BuildProfileData,
  slot: EquipmentSlot,
  candidate: Omit<EquipmentItem, "slot"> | EquipmentItem,
  patch: PatchConstants = DEFAULT_PATCH_CONSTANTS
): EquipmentSwapComparison {
  const beforeItem = build.equipment.find((e) => e.slot === slot);
  const afterBuild = applyEquipmentSwap(build, slot, candidate);

  const beforeDps = calculateDps(build, patch);
  const afterDps = calculateDps(afterBuild, patch);

  const beforeEhp = calculateEhp(build, patch);
  const afterEhp = calculateEhp(afterBuild, patch);

  const makeResDiff = (res: ResistanceType): ResistanceDiff => ({
    before: beforeEhp.resistances[res].effective,
    after: afterEhp.resistances[res].effective,
    diff: round(
      afterEhp.resistances[res].effective - beforeEhp.resistances[res].effective,
      1
    ),
  });

  return {
    slot,
    beforeItemName: beforeItem?.name ?? `Empty ${slot}`,
    afterItemName: candidate.name || `Candidate ${slot}`,
    totalDps: buildMetricDiff(beforeDps.totalDps, afterDps.totalDps),
    averageHit: buildMetricDiff(beforeDps.averageHit, afterDps.averageHit),
    averageEhp: buildMetricDiff(beforeEhp.averageEhp, afterEhp.averageEhp),
    minMaxHit: buildMetricDiff(beforeEhp.minMaxHit, afterEhp.minMaxHit),
    physMaxHit: buildMetricDiff(
      beforeEhp.maxHit.physical ?? 0,
      afterEhp.maxHit.physical ?? 0
    ),
    resistances: {
      fire: makeResDiff("fire"),
      cold: makeResDiff("cold"),
      lightning: makeResDiff("lightning"),
      chaos: makeResDiff("chaos"),
    },
  };
}
