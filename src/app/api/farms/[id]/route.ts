import { NextRequest, NextResponse } from "next/server";
import { deleteFarmStrategy, getFarmDetailData } from "@/db/queries/farmDetail";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const strategyId = decodeURIComponent(id);
    const leagueId = request.nextUrl.searchParams.get("league") ?? undefined;

    const data = getFarmDetailData(strategyId, leagueId);
    if (!data) {
      return NextResponse.json(
        { error: "Farm strategy not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("[GET /api/farms/[id]] failed:", error);
    return NextResponse.json(
      { error: "Failed to load farm detail" },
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
    const strategyId = decodeURIComponent(id);
    const deleted = deleteFarmStrategy(strategyId);

    if (!deleted) {
      return NextResponse.json(
        { error: "Farm strategy not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[DELETE /api/farms/[id]] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete farm strategy" },
      { status: 500 }
    );
  }
}
