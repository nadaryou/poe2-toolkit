import { desc, eq } from "drizzle-orm";
import { db, sqlite } from "../src/db/client";
import {
  farmRunLogs,
  farmStrategies,
  leagues,
  type FarmLineItem,
} from "../src/db/schema";

try {
  process.loadEnvFile?.(".env");
} catch {
  // .env is optional
}

interface PresetSeed {
  id: string;
  name: string;
  mechanic: string;
  leaguePhase: string;
  difficulty: string;
  estimatedMinutesPerRun: number;
  notes: string;
  sampleLog: {
    runCount: number;
    durationMinutes: number;
    costs: FarmLineItem[];
    drops: FarmLineItem[];
    memo: string;
  };
}

const PRESETS: PresetSeed[] = [
  {
    id: "t15-breach-mapping",
    name: "T15 Breach Mapping",
    mechanic: "breach",
    leaguePhase: "mid",
    difficulty: "mid",
    estimatedMinutesPerRun: 6,
    notes: "Breachタブレットで密度とスプリンター獲得量を盛る定番マップ周回。広範囲クリア向き。",
    sampleLog: {
      runCount: 10,
      durationMinutes: 60,
      costs: [
        { itemId: "currency:exalted-orb", qty: 40 },
        { label: "Breach Tablet & Waystone Roll", qty: 1, manualPrice: 35, manualCurrency: "exalted" },
      ],
      drops: [
        { itemId: "currency:divine-orb", qty: 2 },
        { itemId: "currency:exalted-orb", qty: 110 },
        { itemId: "currency:chaos-orb", qty: 18 },
        { label: "Breach Splinters / Catalysts", qty: 1, manualPrice: 120, manualCurrency: "exalted" },
      ],
      memo: "サンプル記録: 10マップ（1時間）まとめ集計",
    },
  },
  {
    id: "ritual-altar-farming",
    name: "Ritual Altar Farming",
    mechanic: "ritual",
    leaguePhase: "mid",
    difficulty: "mid",
    estimatedMinutesPerRun: 7.5,
    notes: "オメン（Omen）と高額報酬のリロール狙い。上振れ幅が大きい。",
    sampleLog: {
      runCount: 8,
      durationMinutes: 60,
      costs: [
        { itemId: "currency:exalted-orb", qty: 30 },
        { label: "Ritual Tablet", qty: 1, manualPrice: 45, manualCurrency: "exalted" },
      ],
      drops: [
        { itemId: "currency:divine-orb", qty: 1 },
        { itemId: "currency:chaos-orb", qty: 22 },
        { label: "High-tier Omen (Manual)", qty: 1, manualPrice: 1.8, manualCurrency: "divine" },
      ],
      memo: "サンプル記録: オメン1件ヒット込み",
    },
  },
  {
    id: "trial-of-chaos",
    name: "Trial of Chaos (10 Waves)",
    mechanic: "trial_of_chaos",
    leaguePhase: "early",
    difficulty: "low",
    estimatedMinutesPerRun: 12,
    notes: "Soul Coreとフラグメントで収益が安定しやすい。リーグ序盤の金策向き。",
    sampleLog: {
      runCount: 5,
      durationMinutes: 60,
      costs: [
        { label: "Inscribed Ultimatum (Entry)", qty: 5, manualPrice: 8, manualCurrency: "exalted" },
      ],
      drops: [
        { itemId: "currency:exalted-orb", qty: 85 },
        { itemId: "currency:chaos-orb", qty: 14 },
        { label: "Soul Cores & Trialmaster Fragments", qty: 5, manualPrice: 55, manualCurrency: "exalted" },
      ],
      memo: "サンプル記録: 安定収益ベースの5周分",
    },
  },
  {
    id: "trial-of-the-sekhemas",
    name: "Trial of the Sekhemas (4 Floors)",
    mechanic: "sekhemas",
    leaguePhase: "late",
    difficulty: "high",
    estimatedMinutesPerRun: 20,
    notes: "4層ボス討伐＋レリック・ジュエル売却狙い。高移動速度とHonor対策が鍵。",
    sampleLog: {
      runCount: 3,
      durationMinutes: 60,
      costs: [
        { label: "Djinn Barya (Lv80)", qty: 3, manualPrice: 20, manualCurrency: "exalted" },
      ],
      drops: [
        { itemId: "currency:divine-orb", qty: 2 },
        { itemId: "currency:chaos-orb", qty: 15 },
        { label: "Time-Lost Jewels & Relics", qty: 1, manualPrice: 1.6, manualCurrency: "divine" },
      ],
      memo: "サンプル記録: 4層クリア3周分",
    },
  },
];

function main() {
  const now = new Date().toISOString();

  let targetLeague = db
    .select()
    .from(leagues)
    .orderBy(desc(leagues.isActive), leagues.name)
    .limit(1)
    .get();

  if (!targetLeague) {
    const defaultName =
      process.env.POE2_DEFAULT_LEAGUE ?? "Conquerors of Wraeclast";
    const defaultId = defaultName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-");
    db.insert(leagues)
      .values({
        id: defaultId,
        name: defaultName,
        realm: "poe2",
        isActive: true,
      })
      .run();
    targetLeague = db
      .select()
      .from(leagues)
      .where(eq(leagues.id, defaultId))
      .get()!;
  }

  let strategiesUpserted = 0;
  let logsInserted = 0;

  db.transaction((tx) => {
    for (const preset of PRESETS) {
      tx.insert(farmStrategies)
        .values({
          id: preset.id,
          name: preset.name,
          mechanic: preset.mechanic,
          leaguePhase: preset.leaguePhase,
          difficulty: preset.difficulty,
          estimatedMinutesPerRun: preset.estimatedMinutesPerRun,
          notes: preset.notes,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: farmStrategies.id,
          set: {
            name: preset.name,
            mechanic: preset.mechanic,
            leaguePhase: preset.leaguePhase,
            difficulty: preset.difficulty,
            estimatedMinutesPerRun: preset.estimatedMinutesPerRun,
            notes: preset.notes,
            updatedAt: now,
          },
        })
        .run();
      strategiesUpserted++;

      const existingLog = tx
        .select({ id: farmRunLogs.id })
        .from(farmRunLogs)
        .where(eq(farmRunLogs.strategyId, preset.id))
        .limit(1)
        .get();

      if (!existingLog) {
        tx.insert(farmRunLogs)
          .values({
            leagueId: targetLeague!.id,
            strategyId: preset.id,
            runCount: preset.sampleLog.runCount,
            durationMinutes: preset.sampleLog.durationMinutes,
            costs: preset.sampleLog.costs,
            drops: preset.sampleLog.drops,
            memo: preset.sampleLog.memo,
            recordedAt: now,
          })
          .run();
        logsInserted++;
      }
    }
  });

  console.log(
    `[seed-farms] league=${targetLeague.id}, strategies=${strategiesUpserted}, sampleLogsInserted=${logsInserted}`
  );
}

try {
  main();
} finally {
  sqlite.close();
}
