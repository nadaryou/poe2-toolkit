import { lookupItemNameJa } from "../core/i18n/itemNamesJa";
import { db } from "../db/client";
import {
  items,
  itemSourceMappings,
  leagues,
  priceSnapshots,
} from "../db/schema";
import type { CollectorResult } from "./types";

export interface SaveSnapshotsSummary {
  leagueId: string;
  itemsUpserted: number;
  snapshotsInserted: number;
  fetchedAt: string;
}

export function saveCollectorResult(
  result: CollectorResult
): SaveSnapshotsSummary {
  db.transaction((tx) => {
    tx.insert(leagues)
      .values({
        id: result.league.id,
        name: result.league.name,
        realm: result.league.realm,
        isActive: result.league.isActive,
      })
      .onConflictDoUpdate({
        target: leagues.id,
        set: {
          name: result.league.name,
          isActive: result.league.isActive,
        },
      })
      .run();

    for (const record of result.records) {
      const resolvedNameJa = lookupItemNameJa(record.nameEn);

      tx.insert(items)
        .values({
          id: record.itemId,
          nameEn: record.nameEn,
          nameJa: resolvedNameJa,
          category: record.category,
          baseType: record.baseType,
          iconUrl: record.iconUrl,
          metadata: record.metadata,
          updatedAt: result.fetchedAt,
        })
        .onConflictDoUpdate({
          target: items.id,
          set: {
            nameEn: record.nameEn,
            ...(resolvedNameJa !== null ? { nameJa: resolvedNameJa } : {}),
            category: record.category,
            baseType: record.baseType,
            iconUrl: record.iconUrl,
            metadata: record.metadata,
            updatedAt: result.fetchedAt,
          },
        })
        .run();

      tx.insert(itemSourceMappings)
        .values({
          source: result.source,
          externalId: record.externalId,
          itemId: record.itemId,
        })
        .onConflictDoUpdate({
          target: [itemSourceMappings.source, itemSourceMappings.externalId],
          set: {
            itemId: record.itemId,
          },
        })
        .run();

      tx.insert(priceSnapshots)
        .values({
          leagueId: result.league.id,
          itemId: record.itemId,
          source: result.source,
          priceDivine: record.priceDivine,
          priceExalted: record.priceExalted,
          priceChaos: record.priceChaos,
          listingCount: record.listingCount,
          lowConfidence: record.lowConfidence,
          fetchedAt: result.fetchedAt,
        })
        .run();
    }
  });

  return {
    leagueId: result.league.id,
    itemsUpserted: result.records.length,
    snapshotsInserted: result.records.length,
    fetchedAt: result.fetchedAt,
  };
}
