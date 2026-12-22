import { NextRequest, NextResponse } from "next/server";
import { getPriceListData } from "@/db/queries/prices";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const leagueId = request.nextUrl.searchParams.get("league") ?? undefined;
    const data = getPriceListData(leagueId);
    return NextResponse.json(data);
  } catch (error) {
    console.error("[GET /api/prices] failed:", error);
    return NextResponse.json(
      { error: "Failed to load price data" },
      { status: 500 }
    );
  }
}
