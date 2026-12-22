import { NextRequest, NextResponse } from "next/server";
import {
  deleteBuildProfile,
  getBuildDetailData,
  updateBuildProfile,
  type UpdateBuildInput,
} from "@/db/queries/builds";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const data = getBuildDetailData(decodeURIComponent(id));
    if (!data) {
      return NextResponse.json({ error: "Build not found" }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("[GET /api/builds/[id]] failed:", error);
    return NextResponse.json(
      { error: "Failed to load build detail" },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as UpdateBuildInput;

    const updated = updateBuildProfile(decodeURIComponent(id), body);
    if (!updated) {
      return NextResponse.json({ error: "Build not found" }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (error) {
    console.error("[PUT /api/builds/[id]] failed:", error);
    return NextResponse.json(
      { error: "Failed to update build profile" },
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
    const deleted = deleteBuildProfile(decodeURIComponent(id));
    if (!deleted) {
      return NextResponse.json({ error: "Build not found" }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("[DELETE /api/builds/[id]] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete build profile" },
      { status: 500 }
    );
  }
}
