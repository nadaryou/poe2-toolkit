import { NextRequest, NextResponse } from "next/server";
import {
  deleteWatchlistRule,
  getDiscordAlertsPageData,
  toggleWatchlistRule,
} from "@/db/queries/discordAlerts";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId)) {
      return NextResponse.json({ error: "Invalid rule ID" }, { status: 400 });
    }

    const body = (await request.json()) as { enabled?: unknown };
    if (typeof body.enabled !== "boolean") {
      return NextResponse.json(
        { error: "enabled (boolean) is required" },
        { status: 400 }
      );
    }

    const ok = toggleWatchlistRule(numId, body.enabled);
    if (!ok) {
      return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    }

    return NextResponse.json(getDiscordAlertsPageData());
  } catch (error) {
    console.error("[PATCH /api/discord/watchlist/[id]] failed:", error);
    return NextResponse.json(
      { error: "Failed to update watchlist rule" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const numId = Number(id);
    if (!Number.isInteger(numId)) {
      return NextResponse.json({ error: "Invalid rule ID" }, { status: 400 });
    }

    const ok = deleteWatchlistRule(numId);
    if (!ok) {
      return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    }

    return NextResponse.json(getDiscordAlertsPageData());
  } catch (error) {
    console.error("[DELETE /api/discord/watchlist/[id]] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete watchlist rule" },
      { status: 500 }
    );
  }
}
