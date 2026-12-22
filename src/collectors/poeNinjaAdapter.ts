import {
  convertFromPrimaryCurrency,
  type CurrencyRates,
} from "../core/price/currency";
import type {
  CollectedPriceRecord,
  CollectorResult,
  PriceSourceAdapter,
} from "./types";

interface PoeNinjaCoreItem {
  id: string;
  name: string;
  image?: string;
  category: string;
  detailsId: string;
}

interface PoeNinjaLine {
  id: string;
  primaryValue: number;
  volumePrimaryValue?: number;
  maxVolumeCurrency?: string;
  maxVolumeRate?: number;
  sparkline?: {
    totalChange?: number;
    data?: Array<number | null>;
  };
}

interface PoeNinjaExchangeOverview {
  core?: {
    items?: PoeNinjaCoreItem[];
    rates?: CurrencyRates;
    primary?: string;
    secondary?: string;
  };
  lines?: PoeNinjaLine[];
  items?: PoeNinjaCoreItem[];
}

export const DEFAULT_POE_NINJA_CATEGORIES = [
  "Currency",
  "Fragments",
  "Essences",
  "SoulCores",
  "Runes",
  "Ritual",
  "Expedition",
  "Delirium",
  "Breach",
  "UncutGems",
  "Abyss",
  "Idols",
  "LineageSupportGems",
  "Verisium",
  "Forgemarks",
] as const;

const LOW_CONFIDENCE_VOLUME_THRESHOLD = 10;
const REQUEST_INTERVAL_MS = 1200;

export interface PoeNinjaAdapterOptions {
  userAgent?: string;
  categories?: string[];
}

function slugify(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function parseCategoriesList(raw?: string): string[] {
  if (!raw || raw.trim().length === 0) {
    return [...DEFAULT_POE_NINJA_CATEGORIES];
  }
  const parsed = raw
    .split(",")
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
  return parsed.length > 0 ? parsed : [...DEFAULT_POE_NINJA_CATEGORIES];
}

class HttpStatusError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function fetchJsonWithRetry<T>(
  url: string,
  userAgent: string,
  maxRetries = 3
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: {
          "User-Agent": userAgent,
          Accept: "application/json",
        },
      });

      if (response.ok) {
        return (await response.json()) as T;
      }

      if (response.status === 429 || response.status >= 500) {
        const waitMs = 1000 * 2 ** (attempt - 1);
        await sleep(waitMs);
        lastError = new HttpStatusError(
          response.status,
          `HTTP ${response.status} from ${url}`
        );
        continue;
      }

      throw new HttpStatusError(
        response.status,
        `HTTP ${response.status} ${response.statusText} from ${url}`
      );
    } catch (error) {
      if (error instanceof HttpStatusError && error.status >= 400 && error.status < 500 && error.status !== 429) {
        throw error;
      }
      lastError = error;
      if (attempt < maxRetries) {
        await sleep(1000 * 2 ** (attempt - 1));
      }
    }
  }

  throw lastError;
}

export class PoeNinjaAdapter implements PriceSourceAdapter {
  readonly sourceId = "poe.ninja";
  private readonly userAgent: string;
  private readonly categories: string[];

  constructor(options?: string | PoeNinjaAdapterOptions) {
    if (typeof options === "string") {
      this.userAgent = options;
      this.categories = parseCategoriesList(process.env.POE2_FETCH_CATEGORIES);
    } else {
      this.userAgent =
        options?.userAgent ??
        process.env.POE2_USER_AGENT ??
        "poe2-toolkit/0.1 (personal-use)";
      this.categories =
        options?.categories && options.categories.length > 0
          ? options.categories
          : parseCategoriesList(process.env.POE2_FETCH_CATEGORIES);
    }
  }

  async fetchPrices(leagueName: string): Promise<CollectorResult> {
    const fetchedAt = new Date().toISOString();
    const recordMap = new Map<string, CollectedPriceRecord>();
    let succeededCategories = 0;

    for (let i = 0; i < this.categories.length; i++) {
      const categoryType = this.categories[i];
      if (i > 0) {
        await sleep(REQUEST_INTERVAL_MS);
      }

      const url = new URL(
        "https://poe.ninja/poe2/api/economy/exchange/current/overview"
      );
      url.searchParams.set("league", leagueName);
      url.searchParams.set("type", categoryType);

      let data: PoeNinjaExchangeOverview;
      try {
        data = await fetchJsonWithRetry<PoeNinjaExchangeOverview>(
          url.toString(),
          this.userAgent
        );
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        console.warn(`[poe.ninja] skip category=${categoryType}: ${msg}`);
        continue;
      }

      const coreItems = data.core?.items ?? [];
      const coreRates = data.core?.rates ?? {};
      const primaryCurrency = data.core?.primary ?? "divine";
      const lines = data.lines ?? [];
      const overviewItems = data.items ?? [];

      succeededCategories++;

      const itemById = new Map<string, PoeNinjaCoreItem>();
      for (const item of coreItems) {
        itemById.set(item.id, item);
      }
      for (const item of overviewItems) {
        itemById.set(item.id, item);
      }

      let addedInCategory = 0;
      for (const line of lines) {
        const meta = itemById.get(line.id);
        if (!meta) continue;

        const prices = convertFromPrimaryCurrency(
          primaryCurrency,
          line.primaryValue,
          coreRates
        );

        const categorySlug = slugify(meta.category || categoryType);
        const itemId = `${categorySlug}:${meta.detailsId || slugify(meta.name)}`;
        const volume =
          typeof line.volumePrimaryValue === "number"
            ? Math.round(line.volumePrimaryValue)
            : null;

        recordMap.set(itemId, {
          itemId,
          externalId: `${categoryType}:${line.id}`,
          nameEn: meta.name,
          category: categorySlug,
          baseType: null,
          iconUrl: meta.image ?? null,
          priceDivine: prices.priceDivine,
          priceExalted: prices.priceExalted,
          priceChaos: prices.priceChaos,
          listingCount: volume,
          lowConfidence:
            volume === null || volume < LOW_CONFIDENCE_VOLUME_THRESHOLD,
          metadata: {
            overviewType: categoryType,
            detailsId: meta.detailsId,
            maxVolumeCurrency: line.maxVolumeCurrency ?? null,
            maxVolumeRate: line.maxVolumeRate ?? null,
            sparklineChange: line.sparkline?.totalChange ?? null,
          },
        });
        addedInCategory++;
      }

      const primaryMeta = coreItems.find((item) => item.id === primaryCurrency);
      if (primaryMeta) {
        const categorySlug = slugify(primaryMeta.category || categoryType);
        const primaryItemId = `${categorySlug}:${
          primaryMeta.detailsId || slugify(primaryMeta.name)
        }`;
        if (!recordMap.has(primaryItemId)) {
          const prices = convertFromPrimaryCurrency(
            primaryCurrency,
            1,
            coreRates
          );
          recordMap.set(primaryItemId, {
            itemId: primaryItemId,
            externalId: `${categoryType}:${primaryMeta.id}`,
            nameEn: primaryMeta.name,
            category: categorySlug,
            baseType: null,
            iconUrl: primaryMeta.image ?? null,
            priceDivine: prices.priceDivine,
            priceExalted: prices.priceExalted,
            priceChaos: prices.priceChaos,
            listingCount: null,
            lowConfidence: false,
            metadata: {
              overviewType: categoryType,
              detailsId: primaryMeta.detailsId,
              isPrimaryCurrency: true,
              rates: coreRates,
            },
          });
          addedInCategory++;
        }
      }

      console.log(
        `[poe.ninja] category=${categoryType} items=${addedInCategory}`
      );
    }

    if (succeededCategories === 0) {
      throw new Error(
        `Failed to fetch any poe.ninja category for league "${leagueName}"`
      );
    }

    return {
      source: this.sourceId,
      league: {
        id: slugify(leagueName),
        name: leagueName,
        realm: "poe2",
        isActive: true,
      },
      fetchedAt,
      records: Array.from(recordMap.values()),
    };
  }
}
