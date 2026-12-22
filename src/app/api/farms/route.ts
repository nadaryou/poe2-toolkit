import { NextRequest, NextResponse } from "next/server";
import { createFarmStrategy, getFarmRankingData } from "@/db/queries/farms";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const leagueId = request.nextUrl.searchParams.get("league") ?? undefined;
    const data = getFarmRankingData(leagueId);
    return NextResponse.json(data);
  } catch (error) {
    console.error("[GET /api/farms] failed:", error);
    return NextResponse.json(
      { error: "Failed to load farm ranking data" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      name?: unknown;
      mechanic?: unknown;
      leaguePhase?: unknown;
      difficulty?: unknown;
      estimatedMinutesPerRun?: unknown;
      notes?: unknown;
    };

    if (typeof body.name !== "string" || body.name.trim().length === 0) {
      return NextResponse.json(
        { error: "手法名は必須です" },
        { status: 400 }
      );
    }

    const parsedMinutes =
      body.estimatedMinutesPerRun !== undefined &&
      body.estimatedMinutesPerRun !== null &&
      body.estimatedMinutesPerRun !== ""
        ? Number(body.estimatedMinutesPerRun)
        : null;

    const created = createFarmStrategy({
      name: body.name,
      mechanic: typeof body.mechanic === "string" ? body.mechanic : undefined,
      leaguePhase:
        typeof body.leaguePhase === "string" ? body.leaguePhase : undefined,
      difficulty:
        typeof body.difficulty === "string" ? body.difficulty : undefined,
      estimatedMinutesPerRun:
        parsedMinutes !== null && Number.isFinite(parsedMinutes)
          ? parsedMinutes
          : null,
      notes: typeof body.notes === "string" ? body.notes : null,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("[POST /api/farms] failed:", error);
    return NextResponse.json(
      { error: "Failed to create farm strategy" },
      { status: 500 }
    );
  }
}
