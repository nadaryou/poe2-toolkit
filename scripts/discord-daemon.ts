import fs from "node:fs";
import path from "node:path";
import { PoeNinjaAdapter } from "../src/collectors/poeNinjaAdapter";
import { saveCollectorResult } from "../src/collectors/saveSnapshots";
import { sqlite } from "../src/db/client";
import {
  backfillMissingJapaneseNames,
  runDiscordNotification,
} from "../src/db/queries/discordNotify";

try {
  process.loadEnvFile?.(".env");
} catch {
  // .env is optional
}

const LOG_FILE = path.join(process.cwd(), "data", "discord-daemon.log");

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function formatJstNow(): string {
  return new Date().toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });
}

function log(message: string) {
  const line = `[${formatJstNow()}] ${message}`;
  console.log(line);
  try {
    fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
    fs.appendFileSync(LOG_FILE, `${line}\n`, "utf8");
  } catch {
    // ignore file logging errors
  }
}

async function runCycle(options: { dryRun: boolean; skipFetch: boolean }) {
  const league =
    process.env.POE2_DEFAULT_LEAGUE ?? "Conquerors of Wraeclast";

  if (!options.skipFetch) {
    log(`相場取得を開始します (league="${league}")`);
    const adapter = new PoeNinjaAdapter();
    const fetched = await adapter.fetchPrices(league);
    const saved = saveCollectorResult(fetched);
    const jaUpdated = backfillMissingJapaneseNames();
    log(
      `相場取得完了: items=${saved.itemsUpserted}, snapshots=${saved.snapshotsInserted}, ja補完=${jaUpdated}`
    );
  }

  const notifyResult = await runDiscordNotification({
    mode: "auto",
    league,
    dryRun: options.dryRun,
  });

  for (const detail of notifyResult.details) {
    log(detail);
  }
}

async function main() {
  const once = hasFlag("once");
  const dryRun = hasFlag("dry-run");
  const skipFetch = hasFlag("skip-fetch");

  const rawInterval = Number(process.env.DISCORD_INTERVAL_MINUTES ?? 60);
  const intervalMinutes =
    Number.isFinite(rawInterval) && rawInterval >= 15 ? rawInterval : 60;
  const intervalMs = intervalMinutes * 60 * 1000;

  if (!dryRun && !process.env.DISCORD_WEBHOOK_URL?.trim()) {
    throw new Error(
      "DISCORD_WEBHOOK_URL が .env に設定されていません。先に Webhook URL を設定してください。"
    );
  }

  let stopping = false;
  let timer: NodeJS.Timeout | null = null;

  const shutdown = (signal: string) => {
    if (stopping) return;
    stopping = true;
    log(`終了シグナル (${signal}) を受信したため停止します...`);
    if (timer) clearTimeout(timer);
    try {
      sqlite.close();
    } catch {
      // ignore close errors
    }
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  log(
    `Discord 自動通知デーモン起動 (間隔: ${intervalMinutes}分おき / dryRun=${dryRun})`
  );

  while (!stopping) {
    try {
      await runCycle({ dryRun, skipFetch });
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      log(`エラー発生（次回サイクルで自動リトライします）: ${msg}`);
    }

    if (once || stopping) break;

    log(`次回の実行まで ${intervalMinutes} 分待機します...`);
    await new Promise<void>((resolve) => {
      timer = setTimeout(resolve, intervalMs);
    });
  }

  sqlite.close();
}

main().catch((error) => {
  log(`致命的エラー: ${error instanceof Error ? error.message : String(error)}`);
  try {
    sqlite.close();
  } catch {
    // ignore
  }
  process.exit(1);
});
