"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase, type Post as PostType } from "@/lib/supabase";
import { useWallet } from "@/contexts/WalletContext";
import { Post } from "./Post";
import { PostForm } from "./PostForm";

interface DiscussionThreadProps {
  voteId: string;
}

type ProfileInfo = { username: string | null; twitter: string | null };

function buildTree(posts: PostType[]): PostType[] {
  const map = new Map<string, PostType>();
  const roots: PostType[] = [];

  for (const p of posts) {
    map.set(p.id, { ...p, replies: [] });
  }

  for (const p of map.values()) {
    if (!p.parent_id) {
      roots.push(p);
    } else {
      const parent = map.get(p.parent_id);
      if (parent) {
        parent.replies = parent.replies ?? [];
        parent.replies.push(p);
      } else {
        roots.push(p);
      }
    }
  }

  return roots;
}

const MAX_COMMENTS_PER_WALLET = 2;

export function DiscussionThread({ voteId }: DiscussionThreadProps) {
  const { address, isConnected } = useWallet();
  const [posts, setPosts] = useState<PostType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profilesMap, setProfilesMap] = useState<Record<string, ProfileInfo>>({});
  const fetchedWallets = useRef<Set<string>>(new Set());

  // ── Profile loading ───────────────────────────────────────────────────────
  const fetchProfilesForAuthors = useCallback(async (authors: string[]) => {
    const toFetch = authors.filter((a) => !fetchedWallets.current.has(a));
    if (toFetch.length === 0) return;
    for (const a of toFetch) fetchedWallets.current.add(a);

    const { data } = await supabase
      .from("profiles")
      .select("wallet, username, twitter")
      .in("wallet", toFetch);

    if (data) {
      setProfilesMap((prev) => {
        const next = { ...prev };
        for (const p of data) {
          next[p.wallet] = { username: p.username, twitter: p.twitter };
        }
        return next;
      });
    }
  }, []);

  // ── Fetch posts ───────────────────────────────────────────────────────────
  const fetchPosts = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`/api/posts?voteId=${encodeURIComponent(voteId)}`);
      if (!res.ok) throw new Error("Failed to load discussion");
      const data = await res.json();
      const loaded: PostType[] = data.posts ?? [];
      setPosts(loaded);
      const authors = [...new Set(loaded.map((p) => p.author))];
      fetchProfilesForAuthors(authors);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading posts");
    } finally {
      setLoading(false);
    }
  }, [voteId, fetchProfilesForAuthors]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  // ── Realtime subscription ─────────────────────────────────────────────────
  useEffect(() => {
    const channel = supabase
      .channel(`posts:${voteId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "posts",
          filter: `vote_id=eq.${voteId}`,
        },
        (payload) => {
          const newPost = payload.new as PostType;
          setPosts((prev) => {
            if (prev.some((p) => p.id === newPost.id)) return prev;
            fetchProfilesForAuthors([newPost.author]);
            return [...prev, newPost];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [voteId, fetchProfilesForAuthors]);

  // ── Comment limit tracking ────────────────────────────────────────────────
  const userPostCount = useMemo(() => {
    if (!address) return 0;
    return posts.filter((p) => p.author === address.toLowerCase()).length;
  }, [posts, address]);

  const canComment = userPostCount < MAX_COMMENTS_PER_WALLET;
  const commentsLeft = MAX_COMMENTS_PER_WALLET - userPostCount;

  // ── Create top-level post ─────────────────────────────────────────────────
  const handleNewPost = async (content: string) => {
    if (!address) throw new Error("Wallet not connected");
    const res = await fetch("/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voteId, content, author: address }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? "Failed to post");
    }
  };

  // ── Create reply ──────────────────────────────────────────────────────────
  const handleReply = async (parentId: string, content: string) => {
    if (!address) throw new Error("Wallet not connected");
    const res = await fetch(`/api/posts/${parentId}/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voteId, content, author: address, parentId }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error ?? "Failed to reply");
    }
  };

  const tree = buildTree(posts);

  return (
    <div>
      <h2 className="text-lg font-semibold text-black mb-4">
        Discussion
        {posts.length > 0 && (
          <span className="ml-2 text-sm font-normal text-grey-800">
            ({posts.length} {posts.length === 1 ? "post" : "posts"})
          </span>
        )}
      </h2>

      {/* Comment limit notice */}
      {isConnected && (
        <div
          className={`flex items-start gap-2 text-xs px-3 py-2.5 rounded-lg mb-4 border ${
            userPostCount >= MAX_COMMENTS_PER_WALLET
              ? "bg-red-50 text-red-600 border-red-100"
              : userPostCount === MAX_COMMENTS_PER_WALLET - 1
              ? "bg-yellow-50 text-yellow-700 border-yellow-100"
              : "bg-yellow/10 text-black border-yellow/20"
          }`}
        >
          <svg className="w-3.5 h-3.5 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>
            {userPostCount >= MAX_COMMENTS_PER_WALLET
              ? "You've used both comments for this vote. Your voice has been heard!"
              : userPostCount === MAX_COMMENTS_PER_WALLET - 1
              ? `⚠️ Last comment remaining — make it count!`
              : `Each wallet gets ${MAX_COMMENTS_PER_WALLET} comments per vote. You have ${commentsLeft} remaining — choose wisely.`}
          </span>
        </div>
      )}

      {/* New post form */}
      <div className="bg-white rounded-xl border border-grey-100 p-4 mb-6">
        {isConnected ? (
          canComment ? (
            <PostForm
              voteId={voteId}
              onSubmit={handleNewPost}
              placeholder="Start the discussion… (Markdown supported)"
            />
          ) : (
            <p className="text-sm text-grey-800 text-center py-2">
              You&apos;ve used both comments for this vote.
            </p>
          )
        ) : (
          <p className="text-sm text-grey-800 text-center py-2">
            Connect your wallet to join the discussion.
          </p>
        )}
      </div>

      {/* Posts */}
      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-grey-100 p-4">
              <div className="flex items-center gap-2 mb-3">
                <div className="skeleton w-7 h-7 rounded-full" />
                <div className="skeleton w-24 h-4 rounded" />
                <div className="skeleton w-16 h-3 rounded" />
              </div>
              <div className="space-y-2 ml-9">
                <div className="skeleton w-full h-4 rounded" />
                <div className="skeleton w-3/4 h-4 rounded" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-8 text-red-500 text-sm">{error}</div>
      ) : tree.length === 0 ? (
        <div className="text-center py-12 text-grey-800 text-sm">
          No posts yet. Be the first to comment!
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-grey-100 divide-y divide-grey-100">
          {tree.map((post) => (
            <div key={post.id} className="px-4">
              <Post
                post={post}
                voteId={voteId}
                onReply={handleReply}
                canComment={canComment}
                profilesMap={profilesMap}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
