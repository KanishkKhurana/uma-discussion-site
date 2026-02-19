import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type Post = {
  id: string;
  vote_id: string;
  author: string;
  content: string;
  parent_id: string | null;
  created_at: string;
  updated_at: string;
  replies?: Post[];
};

export type Profile = {
  id: string;
  wallet: string;
  username: string | null;
  twitter: string | null;
  created_at: string;
  updated_at: string;
};

// ── Browser client (singleton, anon key) ─────────────────────────────────────

let _browserClient: SupabaseClient | null = null;

export function getBrowserClient(): SupabaseClient {
  if (_browserClient) return _browserClient;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY"
    );
  }
  _browserClient = createClient(url, key);
  return _browserClient;
}

/**
 * Named export `supabase` for convenience in client components.
 * This is a Proxy that defers initialization until first access,
 * so it works safely in both SSR and browser environments.
 */
export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const client = getBrowserClient();
    const value = (client as unknown as Record<string | symbol, unknown>)[prop as string];
    if (typeof value === "function") return value.bind(client);
    return value;
  },
});

// ── Server client (service role key, never cached) ────────────────────────────

export function createServerClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url) throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set");
  if (!serviceRoleKey) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
