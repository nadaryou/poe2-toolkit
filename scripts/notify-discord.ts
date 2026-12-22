import { sqlite } from "../src/db/client";
import { runDiscordNotification } from "../src/db/queries/discordNotify";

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

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

async function main() {
  const rawMode = getArg("mode") ?? "hourly";
  if (
    rawMode !== "hourly" &&
    rawMode !== "digest" &&
    rawMode !== "test" &&
    rawMode !== "auto"
  ) {
    throw new Error(
      `Invalid --mode=${rawMode} (expected hourly | digest | test | auto)`
    );
  }

  const league = getArg("league");
  const dryRun = hasFlag("dry-run");

  const result = await runDiscordNotification({
    mode: rawMode,
    league,
    dryRun,
  });

  for (const line of result.details) {
    console.log(`[notify-discord] ${line}`);
  }
  console.log(`[notify-discord] done (sentCount=${result.sentCount})`);
}

main()
  .catch((error) => {
    console.error("[notify-discord] failed:", error);
    process.exitCode = 1;
  })
  .finally(() => {
    sqlite.close();
  });
