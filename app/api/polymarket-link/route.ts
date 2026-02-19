import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const questionId = req.nextUrl.searchParams.get("questionId");
  if (!questionId || !/^0x[0-9a-fA-F]{64}$/.test(questionId)) {
    return NextResponse.json({ error: "Missing or invalid questionId" }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://gamma-api.polymarket.com/markets?question_ids=${questionId}`,
      { next: { revalidate: 300 } }
    );
    if (!res.ok) return NextResponse.json({ slug: null });

    const data = await res.json() as Array<{ events: Array<{ slug: string }> }>;
    const slug = data?.[0]?.events?.[0]?.slug ?? null;

    return NextResponse.json({ slug }, {
      headers: { "Cache-Control": "public, max-age=300, s-maxage=86400" },
    });
  } catch {
    return NextResponse.json({ slug: null });
  }
}
