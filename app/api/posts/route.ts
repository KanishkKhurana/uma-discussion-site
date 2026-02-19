import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";

const ETH_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;
const MAX_COMMENTS_PER_VOTE = 2;

// ── GET /api/posts?voteId=... ─────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const voteId = req.nextUrl.searchParams.get("voteId");
  if (!voteId) {
    return NextResponse.json({ error: "voteId is required" }, { status: 400 });
  }

  try {
    const supabase = createServerClient();
    const { data, error } = await supabase
      .from("posts")
      .select("*")
      .eq("vote_id", voteId)
      .order("created_at", { ascending: true });

    if (error) throw error;

    return NextResponse.json({ posts: data ?? [] });
  } catch (err) {
    console.error("GET /api/posts error:", err);
    return NextResponse.json({ error: "Failed to fetch posts" }, { status: 500 });
  }
}

// ── POST /api/posts ───────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { voteId, content, author } = body as Record<string, unknown>;

  if (typeof voteId !== "string" || !voteId.trim()) {
    return NextResponse.json({ error: "voteId is required" }, { status: 400 });
  }
  if (typeof content !== "string" || !content.trim()) {
    return NextResponse.json({ error: "content is required" }, { status: 400 });
  }
  if (typeof author !== "string" || !ETH_ADDRESS_RE.test(author)) {
    return NextResponse.json(
      { error: "author must be a valid Ethereum address" },
      { status: 400 }
    );
  }

  const normalizedAuthor = author.toLowerCase();

  try {
    const supabase = createServerClient();

    // ── Enforce 2-comment limit per wallet per vote ───────────────────────────
    const { count, error: countError } = await supabase
      .from("posts")
      .select("*", { count: "exact", head: true })
      .eq("vote_id", voteId.trim())
      .eq("author", normalizedAuthor);

    if (countError) throw countError;

    if ((count ?? 0) >= MAX_COMMENTS_PER_VOTE) {
      return NextResponse.json(
        { error: `Each wallet can only post ${MAX_COMMENTS_PER_VOTE} comments per vote. You have no comments remaining.` },
        { status: 429 }
      );
    }

    const { data, error } = await supabase
      .from("posts")
      .insert({
        vote_id: voteId.trim(),
        content: content.trim(),
        author: normalizedAuthor,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ post: data }, { status: 201 });
  } catch (err) {
    console.error("POST /api/posts error:", err);
    return NextResponse.json({ error: "Failed to create post" }, { status: 500 });
  }
}
