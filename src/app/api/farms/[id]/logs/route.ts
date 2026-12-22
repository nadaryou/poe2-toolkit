import { NextRequest, NextResponse } from "next/server";
import { addFarmRunLog, sanitizeLineItems } from "@/db/queries/farmDetail";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const strategyId = decodeURIComponent(id);
    const body = (await request.json()) as {
      leagueId?: unknown;
      runCount?: unknown;
      durationMinutes?: unknown;
      costs?: unknown;
      drops?: unknown;
      memo?: unknown;
    };

    const leagueId =
      typeof body.leagueId === "string" ? body.leagueId.trim() : "";
    const runCount = Number(body.runCount);
    const durationMinutes = Number(body.durationMinutes);

    if (!leagueId) {
      return NextResponse.json(
        { error: "leagueId は必須です" },
        { status: 400 }
      );
    }
    if (!Number.isInteger(runCount) || runCount < 1) {
      return NextResponse.json(
        { error: "周回数は1以上の整数で入力してください" },
        { status: 400 }
      );
    }
    if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
      return NextResponse.json(
        { error: "所要時間（分）は0より大きい数値で入力してください" },
        { status: 400 }
      );
    }

    const costs = sanitizeLineItems(body.costs);
    const drops = sanitizeLineItems(body.drops);

    const created = addFarmRunLog(strategyId, {
      leagueId,
      runCount,
      durationMinutes,
      costs,
      drops,
      memo: typeof body.memo === "string" ? body.memo : null,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("[POST /api/farms/[id]/logs] failed:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to create run log",
      },
      { status: 400 }
    );
  }
}
