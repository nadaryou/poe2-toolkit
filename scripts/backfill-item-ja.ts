import { eq } from "drizzle-orm";
import { lookupItemNameJa } from "../src/core/i18n/itemNamesJa";
import { db, sqlite } from "../src/db/client";
import { items } from "../src/db/schema";

try {
  process.loadEnvFile?.(".env");
} catch {
  // .env is optional
}

function main() {
  const allItems = db
    .select({ id: items.id, nameEn: items.nameEn, nameJa: items.nameJa })
    .from(items)
    .all();

  let updated = 0;
  let matched = 0;

  db.transaction((tx) => {
    for (const item of allItems) {
      const nameJa = lookupItemNameJa(item.nameEn);
      if (nameJa) {
        matched++;
        if (item.nameJa !== nameJa) {
          tx.update(items)
            .set({ nameJa })
            .where(eq(items.id, item.id))
            .run();
          updated++;
        }
      }
    }
  });

  console.log(
    `[backfill-ja] total=${allItems.length}, matched=${matched}, updated=${updated}`
  );
}

try {
  main();
} finally {
  sqlite.close();
}
