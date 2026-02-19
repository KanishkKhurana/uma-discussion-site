import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";

const ETH_ADDRESS_RE = /^0x[0-9a-fA-F]{40}$/;

// ── GET /api/profile?wallet=0x... ─────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const wallet = req.nextUrl.searchParams.get("wallet")?.toLowerCase();
  if (!wallet || !ETH_ADDRESS_RE.test(wallet)) {
    return NextResponse.json({ error: "Invalid wallet address" }, { status: 400 });
  }

  try {
    const supabase = createServerClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("wallet", wallet)
      .maybeSingle();

    if (error) throw error;
    return NextResponse.json({ profile: data ?? null });
  } catch (err) {
    console.error("GET /api/profile error:", err);
    return NextResponse.json({ error: "Failed to fetch profile" }, { status: 500 });
  }
}

// ── PUT /api/profile ──────────────────────────────────────────────────────────
// Body: { wallet, username?, twitter? }
export async function PUT(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { wallet, username, twitter } = body as Record<string, unknown>;

  if (typeof wallet !== "string" || !ETH_ADDRESS_RE.test(wallet)) {
    return NextResponse.json({ error: "Invalid wallet address" }, { status: 400 });
  }

  const normalizedWallet = wallet.toLowerCase();

  if (username !== undefined) {
    if (typeof username !== "string") {
      return NextResponse.json({ error: "username must be a string" }, { status: 400 });
    }
    if (username.trim().length > 30) {
      return NextResponse.json({ error: "Username must be 30 characters or less" }, { status: 400 });
    }
    if (username.trim() && !/^[\w\-]+$/.test(username.trim())) {
      return NextResponse.json(
        { error: "Username can only contain letters, numbers, underscores, and dashes" },
        { status: 400 }
      );
    }
  }

  if (twitter !== undefined) {
    if (typeof twitter !== "string") {
      return NextResponse.json({ error: "twitter must be a string" }, { status: 400 });
    }
    const cleaned = twitter.trim().replace(/^@/, "");
    if (cleaned.length > 50) {
      return NextResponse.json({ error: "Twitter handle must be 50 characters or less" }, { status: 400 });
    }
  }

  try {
    const supabase = createServerClient();

    // Fetch existing profile to enforce twitter set-once rule
    const { data: existing } = await supabase
      .from("profiles")
      .select("twitter")
      .eq("wallet", normalizedWallet)
      .maybeSingle();

    // Twitter can only be set once — reject if already set and trying to change it
    if (twitter !== undefined && existing?.twitter) {
      const incoming = (twitter as string).trim().replace(/^@/, "");
      if (incoming && incoming !== existing.twitter) {
        return NextResponse.json(
          { error: "Twitter handle can only be set once and cannot be changed." },
          { status: 400 }
        );
      }
    }

    const updates: Record<string, string | null> = {
      wallet: normalizedWallet,
      updated_at: new Date().toISOString(),
    };

    if (username !== undefined) {
      updates.username = (username as string).trim() || null;
    }

    // Only write twitter if it isn't already saved
    if (twitter !== undefined && !existing?.twitter) {
      const cleaned = (twitter as string).trim().replace(/^@/, "");
      updates.twitter = cleaned || null;
    }

    const { data, error } = await supabase
      .from("profiles")
      .upsert(updates, { onConflict: "wallet" })
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({ profile: data });
  } catch (err) {
    console.error("PUT /api/profile error:", err);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
