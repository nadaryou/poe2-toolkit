import fs from "node:fs";
import path from "node:path";
import { stdin as input, stdout as output } from "node:process";
import readline from "node:readline/promises";
import { sqlite } from "../src/db/client";
import { runDiscordNotification } from "../src/db/queries/discordNotify";

try {
  process.loadEnvFile?.(".env");
} catch {
  // .env is optional
}

function maskUrl(raw?: string): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return "未設定";
  if (trimmed.length <= 44) return "設定済み";
  return `${trimmed.slice(0, 38)}...${trimmed.slice(-6)}`;
}

function upsertEnvValue(envPath: string, key: string, value: string) {
  let content = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  const escaped = value.replaceAll('"', '\\"');
  const line = `${key}="${escaped}"`;
  const regex = new RegExp(`^${key}=.*$`, "m");

  if (regex.test(content)) {
    content = content.replace(regex, line);
  } else {
    const suffix = content.length > 0 && !content.endsWith("\n") ? "\n" : "";
    content = `${content}${suffix}${line}\n`;
  }
  fs.writeFileSync(envPath, content, "utf8");
}

async function main() {
  const rl = readline.createInterface({ input, output });
  try {
    console.log("============================================================");
    console.log(" PoE2 Toolkit - Discord 通知設定（代表者PC用）");
    console.log("============================================================");
    console.log(`現在の設定: ${maskUrl(process.env.DISCORD_WEBHOOK_URL)}`);
    console.log("");
    console.log("Discord のテキストチャンネルでコピーした「ウェブフックURL」を");
    console.log("貼り付けて Enter キーを押してください（右クリックで貼り付けできます）。");
    console.log("※ 空のまま Enter を押すと、現在の設定のままテスト送信のみ行います。");
    console.log("");

    const answer = (await rl.question("Webhook URL > ")).trim();
    const envPath = path.join(process.cwd(), ".env");
    let targetUrl = process.env.DISCORD_WEBHOOK_URL?.trim() ?? "";

    if (answer.length > 0) {
      const cleaned = answer.replace(/^["']|["']$/g, "").trim();
      const validPrefix =
        cleaned.startsWith("https://discord.com/api/webhooks/") ||
        cleaned.startsWith("https://discordapp.com/api/webhooks/");

      if (!validPrefix) {
        throw new Error(
          "URLの形式が正しくありません。https://discord.com/api/webhooks/... で始まるウェブフックURLを貼り付けてください。"
        );
      }

      upsertEnvValue(envPath, "DISCORD_WEBHOOK_URL", cleaned);
      targetUrl = cleaned;
      console.log("\n[保存完了] .env に Webhook URL を保存しました。");
    } else if (!targetUrl) {
      throw new Error("Webhook URL が入力されていません。");
    }

    console.log("\n[テスト] Discord チャンネルへテスト通知を送信しています...");
    const result = await runDiscordNotification({
      mode: "test",
      webhookUrl: targetUrl,
      league: process.env.POE2_DEFAULT_LEAGUE,
    });

    for (const detail of result.details) {
      console.log(`[完了] ${detail}`);
    }
    console.log("");
    console.log("Discord に緑色の「接続テスト成功」メッセージが届いていればOKです！");
    console.log("次は「5_DISCORD_AUTO_NOTIFY.bat」を実行して最小化しておいてください。");
  } finally {
    rl.close();
    sqlite.close();
  }
}

main().catch((error) => {
  console.error(
    `\n[エラー] ${error instanceof Error ? error.message : String(error)}`
  );
  process.exit(1);
});
