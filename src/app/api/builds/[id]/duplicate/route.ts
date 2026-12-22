import { NextRequest, NextResponse } from "next/server";
import { duplicateBuildProfile } from "@/db/queries/builds";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    let requestedName: string | undefined;
    try {
      const body = (await request.json()) as { name?: unknown };
      if (typeof body.name === "string" && body.name.trim().length > 0) {
        requestedName = body.name.trim();
      }
    } catch {
      requestedName = undefined;
    }

    const duplicated = duplicateBuildProfile(
      decodeURIComponent(id),
      requestedName
    );
    if (!duplicated) {
      return NextResponse.json({ error: "Build not found" }, { status: 404 });
    }
    return NextResponse.json(duplicated, { status: 201 });
  } catch (error) {
    console.error("[POST /api/builds/[id]/duplicate] failed:", error);
    return NextResponse.json(
      { error: "Failed to duplicate build profile" },
      { status: 500 }
    );
  }
}
