"use client";

import { useState } from "react";
import type { Post as PostType } from "@/lib/supabase";
import { MarkdownContent } from "./MarkdownContent";
import { PostForm } from "./PostForm";
import { useWallet } from "@/contexts/WalletContext";

type ProfileInfo = { username: string | null; twitter: string | null };

interface PostProps {
  post: PostType;
  voteId: string;
  depth?: number;
  onReply: (parentId: string, content: string) => Promise<void>;
  canComment?: boolean;
  profilesMap?: Record<string, ProfileInfo>;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function truncateAddress(addr: string): string {
  if (addr.length < 10) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

function avatarColor(address: string): string {
  const colors = [
    "#FF4A4A", "#4A90FF", "#50C878", "#FF9500",
    "#9B59B6", "#1ABC9C", "#E74C3C", "#3498DB",
  ];
  let hash = 0;
  for (const ch of address) hash = (hash * 31 + ch.charCodeAt(0)) & 0xfffffff;
  return colors[hash % colors.length];
}

export function Post({ post, voteId, depth = 0, onReply, canComment = true, profilesMap = {} }: PostProps) {
  const [replying, setReplying] = useState(false);
  const { isConnected } = useWallet();
  const maxDepth = 4;

  const handleReply = async (content: string) => {
    await onReply(post.id, content);
    setReplying(false);
  };

  const profile = profilesMap[post.author];
  const displayName = profile?.username || truncateAddress(post.author);
  const isUsername = Boolean(profile?.username);
  const twitterHandle = profile?.twitter;
  const canReply = isConnected && canComment;

  return (
    <div className={`${depth > 0 ? "ml-6 pl-4 border-l-2 border-grey-100" : ""}`}>
      <div className="py-4">
        {/* Author row */}
        <div className="flex items-center gap-2 mb-2">
          {/* Avatar */}
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-bold"
            style={{ backgroundColor: avatarColor(post.author) }}
            title={post.author}
          >
            {post.author.slice(2, 4).toUpperCase()}
          </div>

          <span
            className={`text-sm font-medium text-black ${!isUsername ? "font-mono" : ""}`}
            title={post.author}
          >
            {displayName}
          </span>

          {twitterHandle && (
            <a
              href={`https://x.com/${twitterHandle}`}
              target="_blank"
              rel="noopener noreferrer"
              title={`@${twitterHandle} on X`}
              className="text-grey-500 hover:text-black transition-colors"
            >
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>
          )}

          <span className="text-xs text-grey-800">{timeAgo(post.created_at)}</span>
        </div>

        {/* Content */}
        <div className="ml-9">
          <MarkdownContent content={post.content} />

          {/* Reply button */}
          {depth < maxDepth && (
            <button
              onClick={() => (canReply ? setReplying((r) => !r) : null)}
              title={
                !isConnected
                  ? "Connect wallet to reply"
                  : !canComment
                  ? "You've used all your comments for this vote"
                  : undefined
              }
              className={`mt-2 text-xs font-medium transition-colors ${
                canReply
                  ? "text-grey-800 hover:text-black cursor-pointer"
                  : "text-grey-500 cursor-not-allowed"
              }`}
            >
              {replying ? "Cancel" : "↩ Reply"}
            </button>
          )}

          {replying && (
            <div className="mt-3">
              <PostForm
                voteId={voteId}
                parentId={post.id}
                onSubmit={handleReply}
                onCancel={() => setReplying(false)}
                placeholder="Write a reply…"
                autoFocus
              />
            </div>
          )}
        </div>
      </div>

      {/* Nested replies */}
      {post.replies && post.replies.length > 0 && (
        <div>
          {post.replies.map((reply) => (
            <Post
              key={reply.id}
              post={reply}
              voteId={voteId}
              depth={depth + 1}
              onReply={onReply}
              canComment={canComment}
              profilesMap={profilesMap}
            />
          ))}
        </div>
      )}
    </div>
  );
}
