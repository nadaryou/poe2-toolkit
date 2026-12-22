import { NextRequest, NextResponse } from "next/server";
import { getDiscordAlertsPageData } from "@/db/queries/discordAlerts";
import { runDiscordNotification } from "@/db/queries/discordNotify";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { mode?: unknown };
    const mode =
      body.mode === "digest" || body.mode === "hourly" ? body.mode : "test";

    const result = await runDiscordNotification({
      mode,
      league: process.env.POE2_DEFAULT_LEAGUE,
    });

    return NextResponse.json({
      sentCount: result.sentCount,
      details: result.details,
      data: getDiscordAlertsPageData(),
    });
  } catch (error) {
    console.error("[POST /api/discord/send] failed:", error);
    const message =
      error instanceof Error ? error.message : "Failed to send Discord alert";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
