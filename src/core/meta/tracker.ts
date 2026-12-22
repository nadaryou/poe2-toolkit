export interface PoeNinjaLeagueBuildStat {
  class: string;
  percentage: number;
  trend?: number;
}

export interface PoeNinjaLeagueBuildEntry {
  leagueName: string;
  leagueUrl: string;
  total: number;
  hardcore?: boolean;
  frozen?: boolean;
  statistics?: PoeNinjaLeagueBuildStat[];
}

export interface PoeNinjaBuildIndexState {
  leagueBuilds?: PoeNinjaLeagueBuildEntry[];
}

export interface MetaBuildSnapshotPoint {
  entityName: string;
  percentage: number;
  trend: number;
  totalBuilds: number;
  fetchedAt: string;
}

export interface MetaBuildTrendEntry {
  name: string;
  percentage: number;
  trend: number;
  deltaPercentPoints: number | null;
  basisLabel: "24h" | "前回比" | null;
}

export interface MetaBuildDigestSummary {
  totalBuilds: number;
  fetchedAt: string;
  rising: MetaBuildTrendEntry[];
  topClasses: MetaBuildTrendEntry[];
}

function compactSlug(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function selectLeagueBuildEntry(
  entries: PoeNinjaLeagueBuildEntry[],
  leagueName: string
): PoeNinjaLeagueBuildEntry | null {
  const targetLower = leagueName.trim().toLowerCase();
  const targetCompact = compactSlug(leagueName);
  const wantsHardcore = /\b(hc|hardcore)\b/i.test(leagueName);
  const wantsSsf = /\bssf\b/i.test(leagueName);

  const valid = entries.filter(
    (e) => Array.isArray(e.statistics) && e.statistics.length > 0
  );
  if (valid.length === 0) return null;

  const matched = valid.filter((e) => {
    const nameLower = (e.leagueName ?? "").trim().toLowerCase();
    const urlCompact = compactSlug(e.leagueUrl ?? "");
    const nameMatch = nameLower === targetLower || urlCompact === targetCompact;
    if (!nameMatch) return false;

    const isHc = Boolean(e.hardcore) || /hc|hardcore/i.test(e.leagueUrl ?? "");
    const isSsf = /ssf/i.test(e.leagueUrl ?? "") || /\bssf\b/i.test(e.leagueName ?? "");
    if (!wantsHardcore && isHc) return false;
    if (!wantsSsf && isSsf) return false;
    return true;
  });

  const pool = matched.length > 0 ? matched : valid.filter((e) => !e.hardcore && !e.frozen);
  if (pool.length === 0) return null;

  return [...pool].sort((a, b) => {
    if (Boolean(a.frozen) !== Boolean(b.frozen)) return a.frozen ? 1 : -1;
    return (b.total ?? 0) - (a.total ?? 0);
  })[0];
}

export async function fetchLeagueMetaBuildSnapshots(
  leagueName: string,
  userAgent = process.env.POE2_USER_AGENT ?? "poe2-toolkit/0.1 (personal-use)",
  fetchedAt = new Date().toISOString()
): Promise<MetaBuildSnapshotPoint[]> {
  const res = await fetch("https://poe.ninja/poe2/api/data/build-index-state", {
    headers: {
      "User-Agent": userAgent,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new Error(`poe.ninja build-index-state HTTP ${res.status}`);
  }

  const data = (await res.json()) as PoeNinjaBuildIndexState;
  const entry = selectLeagueBuildEntry(data.leagueBuilds ?? [], leagueName);
  if (!entry || !entry.statistics) {
    return [];
  }

  return entry.statistics
    .filter(
      (s) =>
        typeof s.class === "string" &&
        s.class.trim().length > 0 &&
        typeof s.percentage === "number" &&
        Number.isFinite(s.percentage)
    )
    .map((s) => ({
      entityName: s.class.trim(),
      percentage: round2(s.percentage),
      trend: typeof s.trend === "number" && Number.isFinite(s.trend) ? Math.trunc(s.trend) : 0,
      totalBuilds: Math.round(entry.total ?? 0),
      fetchedAt,
    }));
}

export function buildMetaTrendSummary(
  rowsNewestFirst: MetaBuildSnapshotPoint[]
): MetaBuildDigestSummary | null {
  if (rowsNewestFirst.length === 0) return null;

  const SIX_HOURS_MS = 6 * 3600 * 1000;
  const TARGET_24H_MS = 24 * 3600 * 1000;
  const MAX_36H_MS = 36 * 3600 * 1000;

  const grouped = new Map<
    string,
    {
      latest: MetaBuildSnapshotPoint;
      latestMs: number;
      previous: MetaBuildSnapshotPoint | null;
      snapshot24h: MetaBuildSnapshotPoint | null;
      best24hDiff: number;
    }
  >();

  for (const row of rowsNewestFirst) {
    const snapMs = Date.parse(row.fetchedAt);
    const existing = grouped.get(row.entityName);
    if (!existing) {
      grouped.set(row.entityName, {
        latest: row,
        latestMs: snapMs,
        previous: null,
        snapshot24h: null,
        best24hDiff: Number.POSITIVE_INFINITY,
      });
      continue;
    }

    if (!existing.previous && row.fetchedAt !== existing.latest.fetchedAt) {
      existing.previous = row;
    }

    if (Number.isFinite(existing.latestMs) && Number.isFinite(snapMs)) {
      const ageMs = existing.latestMs - snapMs;
      if (ageMs >= SIX_HOURS_MS && ageMs <= MAX_36H_MS) {
        const diff = Math.abs(ageMs - TARGET_24H_MS);
        if (diff < existing.best24hDiff) {
          existing.best24hDiff = diff;
          existing.snapshot24h = row;
        }
      }
    }
  }

  const latestFetchedAt = rowsNewestFirst[0].fetchedAt;
  const totalBuilds = rowsNewestFirst[0].totalBuilds;

  const entries: MetaBuildTrendEntry[] = Array.from(grouped.values())
    .filter((g) => g.latest.fetchedAt === latestFetchedAt)
    .map((g) => {
      const baseline = g.snapshot24h ?? g.previous;
      const basisLabel: "24h" | "前回比" | null = g.snapshot24h
        ? "24h"
        : g.previous
          ? "前回比"
          : null;
      const deltaPercentPoints = baseline
        ? round2(g.latest.percentage - baseline.percentage)
        : null;

      return {
        name: g.latest.entityName,
        percentage: g.latest.percentage,
        trend: g.latest.trend,
        deltaPercentPoints,
        basisLabel,
      };
    });

  const rising = entries
    .filter((e) =>
      e.deltaPercentPoints !== null
        ? e.deltaPercentPoints >= 0.05 || (e.deltaPercentPoints >= 0 && e.trend > 0)
        : e.trend > 0
    )
    .sort((a, b) => {
      const aScore = a.deltaPercentPoints ?? a.trend * 100;
      const bScore = b.deltaPercentPoints ?? b.trend * 100;
      if (bScore !== aScore) return bScore - aScore;
      return b.percentage - a.percentage;
    })
    .slice(0, 3);

  const topClasses = [...entries]
    .sort((a, b) => b.percentage - a.percentage)
    .slice(0, 3);

  return {
    totalBuilds,
    fetchedAt: latestFetchedAt,
    rising,
    topClasses,
  };
}
