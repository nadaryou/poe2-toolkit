import type { Locale } from "../i18n/types";
import { generateBuildAdvice } from "./advisor";
import { calculateDps } from "./dps";
import { calculateEhp } from "./ehp";
import {
  DEFAULT_PATCH_CONSTANTS,
  type BuildProfileData,
  type FullBuildCalculation,
  type PatchConstants,
} from "./types";

export * from "./types";
export * from "./dps";
export * from "./ehp";
export * from "./advisor";
export * from "./itemParser";
export * from "./compare";

export function calculateFullBuild(
  build: BuildProfileData,
  patch: PatchConstants = DEFAULT_PATCH_CONSTANTS,
  locale: Locale = "ja"
): FullBuildCalculation {
  const dps = calculateDps(build, patch);
  const ehp = calculateEhp(build, patch);
  const advisor = generateBuildAdvice(build, patch, dps, ehp, locale);
  return { dps, ehp, advisor };
}
