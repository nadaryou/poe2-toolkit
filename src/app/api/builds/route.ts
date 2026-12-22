import { NextRequest, NextResponse } from "next/server";
import { createBuildProfile, getBuildListData } from "@/db/queries/builds";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = getBuildListData();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[GET /api/builds] failed:", error);
    return NextResponse.json(
      { error: "Failed to load builds" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      name?: unknown;
      className?: unknown;
      patchVersion?: unknown;
      mainSkillKind?: unknown;
      mainSkillName?: unknown;
      notes?: unknown;
    };

    if (typeof body.name !== "string" || body.name.trim().length === 0) {
      return NextResponse.json(
        { error: "ビルド名は必須です" },
        { status: 400 }
      );
    }

    const created = createBuildProfile({
      name: body.name,
      className:
        typeof body.className === "string" ? body.className : undefined,
      patchVersion:
        typeof body.patchVersion === "string" ? body.patchVersion : undefined,
      mainSkillKind:
        body.mainSkillKind === "spell" ? "spell" : "attack",
      mainSkillName:
        typeof body.mainSkillName === "string" ? body.mainSkillName : undefined,
      notes: typeof body.notes === "string" ? body.notes : null,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("[POST /api/builds] failed:", error);
    return NextResponse.json(
      { error: "Failed to create build profile" },
      { status: 500 }
    );
  }
}
