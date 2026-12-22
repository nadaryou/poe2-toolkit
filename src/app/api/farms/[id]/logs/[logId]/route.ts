import { NextRequest, NextResponse } from "next/server";
import { deleteFarmRunLog } from "@/db/queries/farmDetail";

export const dynamic = "force-dynamic";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string; logId: string }> }
) {
  try {
    const { id, logId: rawLogId } = await context.params;
    const strategyId = decodeURIComponent(id);
    const logId = Number(rawLogId);

    if (!Number.isInteger(logId) || logId <= 0) {
      return NextResponse.json({ error: "Invalid logId" }, { status: 400 });
    }

    const deleted = deleteFarmRunLog(strategyId, logId);
    if (!deleted) {
      return NextResponse.json(
        { error: "Run log not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[DELETE /api/farms/[id]/logs/[logId]] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete run log" },
      { status: 500 }
    );
  }
}
