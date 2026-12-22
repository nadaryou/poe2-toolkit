import fs from "node:fs";
import path from "node:path";
import type {
  CollectedPriceRecord,
  CollectorResult,
  PriceSourceAdapter,
} from "./types";

interface ManualImportRow {
  itemId?: string;
  nameEn: string;
  category?: string;
  baseType?: string | null;
  iconUrl?: string | null;
  priceDivine?: number | null;
  priceExalted?: number | null;
  priceChaos?: number | null;
  listingCount?: number | null;
}

const LOW_CONFIDENCE_THRESHOLD = 5;

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function toRecord(row: ManualImportRow): CollectedPriceRecord {
  const category = slugify(row.category || "currency");
  const slug = slugify(row.nameEn);
  const itemId = row.itemId?.trim() || `${category}:${slug}`;
  const listingCount =
    row.listingCount !== undefined && row.listingCount !== null
      ? Math.round(row.listingCount)
      : null;

  return {
    itemId,
    externalId: `manual:${itemId}`,
    nameEn: row.nameEn.trim(),
    category,
    baseType: row.baseType ?? null,
    iconUrl: row.iconUrl ?? null,
    priceDivine: toNullableNumber(row.priceDivine),
    priceExalted: toNullableNumber(row.priceExalted),
    priceChaos: toNullableNumber(row.priceChaos),
    listingCount,
    lowConfidence:
      listingCount !== null && listingCount < LOW_CONFIDENCE_THRESHOLD,
    metadata: { manualImport: true },
  };
}

function parseCsvRows(content: string): ManualImportRow[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return [];
  }

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const rows: ManualImportRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.trim());
    const map = new Map<string, string>();
    headers.forEach((h, idx) => {
      map.set(h, cols[idx] ?? "");
    });

    const nameEn = map.get("name_en") || map.get("name") || "";
    if (!nameEn) continue;

    rows.push({
      itemId: map.get("item_id") || undefined,
      nameEn,
      category: map.get("category") || "currency",
      baseType: map.get("base_type") || null,
      priceDivine: toNullableNumber(map.get("price_divine")),
      priceExalted: toNullableNumber(map.get("price_exalted")),
      priceChaos: toNullableNumber(map.get("price_chaos")),
      listingCount: toNullableNumber(map.get("listing_count")),
    });
  }

  return rows;
}

export function parseManualImportContent(
  content: string,
  format: "json" | "csv",
  leagueName: string,
  fetchedAt = new Date().toISOString()
): CollectorResult {
  let rawRows: ManualImportRow[] = [];

  if (format === "csv") {
    rawRows = parseCsvRows(content);
  } else {
    const parsed = JSON.parse(content) as
      | ManualImportRow[]
      | { records?: ManualImportRow[] };
    rawRows = Array.isArray(parsed) ? parsed : (parsed.records ?? []);
  }

  const records = rawRows
    .filter((r) => typeof r.nameEn === "string" && r.nameEn.trim().length > 0)
    .map(toRecord);

  return {
    source: `manual_${format}`,
    league: {
      id: slugify(leagueName),
      name: leagueName,
      realm: "poe2",
      isActive: true,
    },
    fetchedAt,
    records,
  };
}

export class ManualImportAdapter implements PriceSourceAdapter {
  readonly sourceId = "manual";
  private readonly filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  async fetchPrices(leagueName: string): Promise<CollectorResult> {
    const ext = path.extname(this.filePath).toLowerCase();
    const format: "json" | "csv" = ext === ".csv" ? "csv" : "json";
    const content = fs.readFileSync(this.filePath, "utf8");
    return parseManualImportContent(content, format, leagueName);
  }
}
