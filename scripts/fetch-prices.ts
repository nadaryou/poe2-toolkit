import { ManualImportAdapter } from "../src/collectors/manualImport";
import { MockPriceAdapter } from "../src/collectors/mockAdapter";
import {
  parseCategoriesList,
  PoeNinjaAdapter,
} from "../src/collectors/poeNinjaAdapter";
import { saveCollectorResult } from "../src/collectors/saveSnapshots";
import type { PriceSourceAdapter } from "../src/collectors/types";
import { sqlite } from "../src/db/client";

try {
  process.loadEnvFile?.(".env");
} catch {
  // .env is optional
}

function getArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

async function main() {
  const source = getArg("source") ?? "poe-ninja";
  const league =
    getArg("league") ??
    process.env.POE2_DEFAULT_LEAGUE ??
    "Conquerors of Wraeclast";
  const categoriesArg = getArg("categories");

  let adapter: PriceSourceAdapter;
  if (source === "mock") {
    adapter = new MockPriceAdapter();
  } else if (source === "poe-ninja") {
    adapter = new PoeNinjaAdapter({
      categories: categoriesArg ? parseCategoriesList(categoriesArg) : undefined,
    });
  } else if (source === "manual") {
    const file = getArg("file");
    if (!file) {
      throw new Error("--file=<path> is required when --source=manual");
    }
    adapter = new ManualImportAdapter(file);
  } else {
    throw new Error(`Unsupported source: ${source}`);
  }

  console.log(`[fetch-prices] source=${adapter.sourceId}, league="${league}"`);
  const result = await adapter.fetchPrices(league);
  const summary = saveCollectorResult(result);

  console.log(
    `[fetch-prices] saved: league=${summary.leagueId}, items=${summary.itemsUpserted}, snapshots=${summary.snapshotsInserted}, fetchedAt=${summary.fetchedAt}`
  );
}

main()
  .catch((error) => {
    console.error("[fetch-prices] failed:", error);
    process.exitCode = 1;
  })
  .finally(() => {
    sqlite.close();
  });
