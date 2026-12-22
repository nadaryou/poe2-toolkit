import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const LABEL = "com.poe2toolkit.fetch-prices";
const MIN_HOURS = 3;
const DEFAULT_HOURS = 4;

function getArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : undefined;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function getPlistPath(): string {
  return path.join(os.homedir(), "Library", "LaunchAgents", `${LABEL}.plist`);
}

function getDomainTarget(): string {
  const uid = process.getuid?.();
  if (uid === undefined) {
    throw new Error("launchd schedule is only supported on macOS");
  }
  return `gui/${uid}`;
}

function buildPlistXml(params: {
  label: string;
  projectRoot: string;
  tsxBin: string;
  pathEnv: string;
  intervalSeconds: number;
  logPath: string;
  errLogPath: string;
}): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${escapeXml(params.label)}</string>
  <key>WorkingDirectory</key>
  <string>${escapeXml(params.projectRoot)}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${escapeXml(params.tsxBin)}</string>
    <string>scripts/fetch-prices.ts</string>
    <string>--source=poe-ninja</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>${escapeXml(params.pathEnv)}</string>
  </dict>
  <key>StartInterval</key>
  <integer>${params.intervalSeconds}</integer>
  <key>RunAtLoad</key>
  <false/>
  <key>StandardOutPath</key>
  <string>${escapeXml(params.logPath)}</string>
  <key>StandardErrorPath</key>
  <string>${escapeXml(params.errLogPath)}</string>
</dict>
</plist>
`;
}

function runLaunchctl(args: string[], ignoreError = false): string {
  try {
    return execFileSync("launchctl", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch (error) {
    if (ignoreError) return "";
    throw error;
  }
}

function readTail(filePath: string, maxLines = 10): string {
  if (!fs.existsSync(filePath)) return "(ログ未作成)";
  const content = fs.readFileSync(filePath, "utf8").trim();
  if (!content) return "(空)";
  const lines = content.split(/\r?\n/);
  return lines.slice(-maxLines).join("\n");
}

function installSchedule() {
  if (process.platform !== "darwin") {
    throw new Error("この自動実行コマンドは macOS (launchd) 専用です");
  }

  const rawHours = Number(getArg("hours") ?? DEFAULT_HOURS);
  const hours =
    Number.isFinite(rawHours) && rawHours >= MIN_HOURS
      ? rawHours
      : DEFAULT_HOURS;
  const intervalSeconds = Math.round(hours * 3600);

  const projectRoot = process.cwd();
  const tsxBin = path.join(projectRoot, "node_modules", ".bin", "tsx");
  if (!fs.existsSync(tsxBin)) {
    throw new Error(`tsx が見つかりません: ${tsxBin}`);
  }

  const dataDir = path.join(projectRoot, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const logPath = path.join(dataDir, "fetch-prices.log");
  const errLogPath = path.join(dataDir, "fetch-prices.err.log");

  const nodeDir = path.dirname(process.execPath);
  const pathEnv = Array.from(
    new Set([
      nodeDir,
      "/opt/homebrew/bin",
      "/usr/local/bin",
      "/usr/bin",
      "/bin",
      "/usr/sbin",
      "/sbin",
    ])
  ).join(":");

  const plistPath = getPlistPath();
  fs.mkdirSync(path.dirname(plistPath), { recursive: true });

  const xml = buildPlistXml({
    label: LABEL,
    projectRoot,
    tsxBin,
    pathEnv,
    intervalSeconds,
    logPath,
    errLogPath,
  });
  fs.writeFileSync(plistPath, xml, "utf8");

  const domain = getDomainTarget();
  runLaunchctl(["bootout", domain, plistPath], true);
  runLaunchctl(["bootstrap", domain, plistPath]);

  console.log(`[schedule] 登録完了: ${LABEL}`);
  console.log(`[schedule] 実行間隔: ${hours}時間おき (${intervalSeconds}秒)`);
  console.log(`[schedule] plist: ${plistPath}`);
  console.log(`[schedule] ログ出力: ${logPath}`);
}

function uninstallSchedule() {
  if (process.platform !== "darwin") {
    throw new Error("この自動実行コマンドは macOS (launchd) 専用です");
  }

  const plistPath = getPlistPath();
  const domain = getDomainTarget();
  runLaunchctl(["bootout", domain, plistPath], true);

  if (fs.existsSync(plistPath)) {
    fs.unlinkSync(plistPath);
    console.log(`[schedule] 解除・削除しました: ${plistPath}`);
  } else {
    console.log("[schedule] 登録済みのスケジュールはありませんでした");
  }
}

function showStatus() {
  if (process.platform !== "darwin") {
    throw new Error("この自動実行コマンドは macOS (launchd) 専用です");
  }

  const plistPath = getPlistPath();
  const domain = getDomainTarget();
  const exists = fs.existsSync(plistPath);
  const output = runLaunchctl(["print", `${domain}/${LABEL}`], true);

  console.log(`[schedule] plist存在: ${exists ? "YES" : "NO"} (${plistPath})`);
  console.log(`[schedule] launchd状態: ${output ? "LOADED (稼働中)" : "NOT LOADED"}`);

  const projectRoot = process.cwd();
  console.log("\n--- 直近の実行ログ (data/fetch-prices.log) ---");
  console.log(readTail(path.join(projectRoot, "data", "fetch-prices.log"), 12));
  console.log("\n--- 直近のエラーログ (data/fetch-prices.err.log) ---");
  console.log(readTail(path.join(projectRoot, "data", "fetch-prices.err.log"), 8));
}

function main() {
  const action = process.argv[2] ?? "status";
  if (action === "install") {
    installSchedule();
  } else if (action === "uninstall") {
    uninstallSchedule();
  } else if (action === "status") {
    showStatus();
  } else {
    throw new Error(`Unknown action: ${action} (use install | uninstall | status)`);
  }
}

try {
  main();
} catch (error) {
  console.error("[schedule] failed:", error);
  process.exitCode = 1;
}
