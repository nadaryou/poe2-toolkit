import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, "dist");
const PACKAGE_NAME = "poe2-toolkit-win";
const STAGE_DIR = path.join(DIST_DIR, PACKAGE_NAME);
const ZIP_PATH = path.join(DIST_DIR, `${PACKAGE_NAME}.zip`);
const WINDOWS_ASSETS_DIR = path.join(ROOT, "windows");

const EXCLUDED_NAMES = new Set([
  ".git",
  ".next",
  "node_modules",
  "dist",
  "windows",
  "data",
  "coverage",
  ".DS_Store",
  "Thumbs.db",
  ".env",
  ".env.local",
  ".env.development.local",
  ".env.production.local",
  "tsconfig.tsbuildinfo",
  "package-lock.json",
]);

function copyFilteredTree(srcDir: string, dstDir: string) {
  fs.mkdirSync(dstDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });

  for (const entry of entries) {
    if (EXCLUDED_NAMES.has(entry.name)) continue;
    if (entry.name.endsWith(".log") || entry.name.endsWith(".db")) continue;

    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);

    if (entry.isDirectory()) {
      copyFilteredTree(srcPath, dstPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function toCrlf(text: string): string {
  return text.replace(/^\uFEFF/, "").replace(/\r?\n/g, "\r\n");
}

function copyWindowsRootFiles(srcDir: string, dstDir: string) {
  if (!fs.existsSync(srcDir)) {
    throw new Error(`windows/ ディレクトリが見つかりません: ${srcDir}`);
  }
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile() || entry.name === ".DS_Store") continue;
    const srcPath = path.join(srcDir, entry.name);
    const dstPath = path.join(dstDir, entry.name);

    if (entry.name.endsWith(".bat")) {
      const content = toCrlf(fs.readFileSync(srcPath, "utf8"));
      fs.writeFileSync(dstPath, content, "utf8");
    } else if (entry.name.endsWith(".txt")) {
      const content = `\uFEFF${toCrlf(fs.readFileSync(srcPath, "utf8"))}`;
      fs.writeFileSync(dstPath, content, "utf8");
    } else {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

function main() {
  fs.rmSync(STAGE_DIR, { recursive: true, force: true });
  fs.rmSync(ZIP_PATH, { force: true });
  fs.mkdirSync(DIST_DIR, { recursive: true });

  copyFilteredTree(ROOT, STAGE_DIR);
  copyWindowsRootFiles(WINDOWS_ASSETS_DIR, STAGE_DIR);

  const stageDataDir = path.join(STAGE_DIR, "data");
  fs.mkdirSync(stageDataDir, { recursive: true });
  fs.writeFileSync(path.join(stageDataDir, ".gitkeep"), "", "utf8");

  const leaked: string[] = [];
  for (const check of [".env", "data/poe2.db", "node_modules", ".next"]) {
    if (fs.existsSync(path.join(STAGE_DIR, check))) {
      leaked.push(check);
    }
  }
  if (leaked.length > 0) {
    throw new Error(`除外対象が混入しています: ${leaked.join(", ")}`);
  }

  if (process.platform === "win32") {
    execFileSync(
      "powershell",
      [
        "-NoProfile",
        "-Command",
        `Compress-Archive -Path "${STAGE_DIR}" -DestinationPath "${ZIP_PATH}" -Force`,
      ],
      { stdio: "inherit" }
    );
  } else {
    execFileSync("zip", ["-r", "-q", `${PACKAGE_NAME}.zip`, PACKAGE_NAME], {
      cwd: DIST_DIR,
      stdio: "inherit",
    });
  }

  const stat = fs.statSync(ZIP_PATH);
  const sizeKb = (stat.size / 1024).toFixed(1);
  console.log(`[package:win] 配布ZIPを作成しました: ${ZIP_PATH}`);
  console.log(`[package:win] サイズ: ${sizeKb} KB`);
  console.log("[package:win] セキュリティ確認: .env / data/*.db / node_modules は除外済み");
}

try {
  main();
} catch (error) {
  console.error(
    `[package:win] failed: ${error instanceof Error ? error.message : String(error)}`
  );
  process.exit(1);
}
