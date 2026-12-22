import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const isWin = process.platform === "win32";
const rootDir = process.cwd();

function runStep(title, command, args, options = {}) {
  console.log(`\n--------------------------------------------------`);
  console.log(`[STEP] ${title}`);
  console.log(`--------------------------------------------------`);
  const result = spawnSync(command, args, {
    cwd: rootDir,
    stdio: "inherit",
    shell: isWin,
  });

  if (result.status !== 0) {
    if (options.allowFail) {
      console.warn(`\n[警告] ${title} でエラーが発生しましたが、セットアップを続行します。`);
      return false;
    }
    throw new Error(`${title} が失敗しました (exit code: ${result.status ?? "unknown"})`);
  }
  return true;
}

function main() {
  const nodeVersion = process.versions.node;
  const major = Number(nodeVersion.split(".")[0]);

  console.log("==================================================");
  console.log(" PoE2 Toolkit 初回セットアップを開始します");
  console.log(` 検出された Node.js: v${nodeVersion}`);
  console.log("==================================================");

  if (major !== 22 && major !== 20) {
    console.warn(
      `\n[注意] 推奨バージョンは Node.js 22 LTS です（現在 v${nodeVersion}）。`
    );
    console.warn(
      "途中でエラーが出た場合は、手順書にある Node.js 22 LTS を入れ直してください。\n"
    );
  }

  fs.mkdirSync(path.join(rootDir, "data"), { recursive: true });

  const envPath = path.join(rootDir, ".env");
  const envExamplePath = path.join(rootDir, ".env.example");
  if (!fs.existsSync(envPath) && fs.existsSync(envExamplePath)) {
    fs.copyFileSync(envExamplePath, envPath);
    console.log("[設定] .env ファイルを初期作成しました");
  }

  const pkg = JSON.parse(
    fs.readFileSync(path.join(rootDir, "package.json"), "utf8")
  );
  const scripts = pkg.scripts ?? {};

  runStep("1/6 必要なパッケージをインストール中（初回は1〜2分かかります）", "npm", [
    "install",
  ]);

  runStep("2/6 ローカルデータベースを作成中", "npm", ["run", "db:push"]);

  if (scripts["seed:farms"]) {
    runStep("3/6 ファーム比較の初期プリセットを登録中", "npm", [
      "run",
      "seed:farms",
    ]);
  }
  if (scripts["seed:builds"]) {
    runStep("4/6 ビルド計算機の初期プリセットを登録中", "npm", [
      "run",
      "seed:builds",
    ]);
  }

  const fetched = runStep(
    "5/6 最新の相場データを取得中（約20〜30秒かかります）",
    "npm",
    ["run", "fetch:prices"],
    { allowFail: true }
  );

  if (fetched && scripts["backfill:ja"]) {
    runStep("日本語アイテム名を補完中", "npm", ["run", "backfill:ja"], {
      allowFail: true,
    });
  }

  runStep("6/6 ツール本体をビルド中（1分ほどかかります）", "npm", [
    "run",
    "build",
  ]);

  console.log("\n==================================================");
  console.log(" セットアップが完了しました！");
  console.log(" 次は「2_START_TOOL.bat」をダブルクリックしてください。");
  console.log("==================================================");
}

try {
  main();
} catch (error) {
  console.error(
    `\n[エラー] ${error instanceof Error ? error.message : String(error)}`
  );
  process.exit(1);
}
