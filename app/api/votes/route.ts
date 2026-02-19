import { NextRequest, NextResponse } from "next/server";
import { getActiveVotes, getUpcomingVotes, getPastVotes } from "@/lib/uma";

export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type") ?? "active";

  try {
    let votes;
    if (type === "active") {
      votes = await getActiveVotes();
    } else if (type === "upcoming") {
      votes = await getUpcomingVotes();
    } else if (type === "past") {
      votes = await getPastVotes();
    } else {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }
    return NextResponse.json({ votes });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
