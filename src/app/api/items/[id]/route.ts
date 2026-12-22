import { NextRequest, NextResponse } from "next/server";
import { getItemDetailData } from "@/db/queries/itemDetail";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const itemId = decodeURIComponent(id);
    const leagueId = request.nextUrl.searchParams.get("league") ?? undefined;
    const range = request.nextUrl.searchParams.get("range") ?? undefined;

    const data = getItemDetailData(itemId, leagueId, range);
    if (!data) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("[GET /api/items/[id]] failed:", error);
    return NextResponse.json(
      { error: "Failed to load item detail" },
      { status: 500 }
    );
  }
}
