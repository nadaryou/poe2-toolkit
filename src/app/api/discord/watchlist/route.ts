import { NextRequest, NextResponse } from "next/server";
import type { CurrencyAxis } from "@/core/price/analytics";
import {
  createWatchlistRule,
  getDiscordAlertsPageData,
} from "@/db/queries/discordAlerts";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(getDiscordAlertsPageData());
  } catch (error) {
    console.error("[GET /api/discord/watchlist] failed:", error);
    return NextResponse.json(
      { error: "Failed to load Discord alerts data" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      itemId?: unknown;
      axis?: unknown;
      direction?: unknown;
      threshold?: unknown;
      note?: unknown;
    };

    if (typeof body.itemId !== "string" || body.itemId.trim().length === 0) {
      return NextResponse.json(
        { error: "アイテムを選択してください" },
        { status: 400 }
      );
    }

    const axis: CurrencyAxis =
      body.axis === "exalted" || body.axis === "chaos" ? body.axis : "divine";
    const direction: "below" | "above" =
      body.direction === "above" ? "above" : "below";
    const threshold = Number(body.threshold);

    if (!Number.isFinite(threshold) || threshold <= 0) {
      return NextResponse.json(
        { error: "目標価格は0より大きい数値で入力してください" },
        { status: 400 }
      );
    }

    createWatchlistRule({
      itemId: body.itemId.trim(),
      axis,
      direction,
      threshold,
      note: typeof body.note === "string" ? body.note : null,
    });

    return NextResponse.json(getDiscordAlertsPageData(), { status: 201 });
  } catch (error) {
    console.error("[POST /api/discord/watchlist] failed:", error);
    const message =
      error instanceof Error ? error.message : "Failed to create rule";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
