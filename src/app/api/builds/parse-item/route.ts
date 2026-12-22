import { NextRequest, NextResponse } from "next/server";
import { parsePoe2ItemText } from "@/core/build/itemParser";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { rawText?: unknown };
    if (typeof body.rawText !== "string" || body.rawText.trim().length === 0) {
      return NextResponse.json(
        { error: "rawText は必須です" },
        { status: 400 }
      );
    }

    const parsed = parsePoe2ItemText(body.rawText);
    return NextResponse.json(parsed);
  } catch (error) {
    console.error("[POST /api/builds/parse-item] failed:", error);
    return NextResponse.json(
      { error: "Failed to parse item text" },
      { status: 500 }
    );
  }
}
