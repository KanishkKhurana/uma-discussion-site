"use client";

import Link from "next/link";
import type { Vote } from "@/lib/uma";

const PLATFORM_URLS: Record<string, string> = {
  Polymarket: "https://polymarket.com",
  "Predict.Fun": "https://predict.fun",
  Probable: "https://probable.com",
  OSnap: "https://uma.xyz/osnap",
  Across: "https://across.to",
};

interface VoteCardProps {
  vote: Vote;
  postCount?: number;
}

function formatPhaseLabel(vote: Vote): string {
  if (vote.phase === "commit") return "Commit";
  if (vote.phase === "reveal") return "Reveal";
  if (vote.phase === "upcoming") return "Upcoming";
  return "Resolved";
}

function formatPhaseColor(phase: string): string {
  if (phase === "commit") return "text-green bg-green/10";
  if (phase === "reveal") return "text-yellow bg-yellow/10";
  if (phase === "upcoming") return "text-grey-800 bg-grey-100";
  return "text-grey-800 bg-grey-100";
}

function originBadge(origin: string): string {
  if (origin === "Polymarket") return "bg-blue-50 text-blue-600 border border-blue-100";
  if (origin === "Predict.Fun") return "bg-purple-50 text-purple-600 border border-purple-100";
  if (origin === "Probable") return "bg-orange-50 text-orange-600 border border-orange-100";
  if (origin === "Across") return "bg-teal-50 text-teal-600 border border-teal-100";
  if (origin === "OSnap") return "bg-indigo-50 text-indigo-600 border border-indigo-100";
  return "bg-grey-50 text-grey-800 border border-grey-100";
}

function formatTimeAgo(timestamp: number): string {
  const now = Math.floor(Date.now() / 1000);
  const diff = now - timestamp;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function truncateIdentifier(id: string): string {
  if (id.length <= 20) return id;
  return `${id.slice(0, 10)}…${id.slice(-6)}`;
}

export function VoteCard({ vote, postCount = 0 }: VoteCardProps) {
  return (
    <Link
      href={`/vote/${encodeURIComponent(vote.voteId)}`}
      className="block bg-white rounded-xl border border-grey-100 p-5 hover:shadow-shadow1 hover:border-grey-500 transition-all"
    >
      <div className="flex items-start justify-between gap-3 mb-2">
        <h3 className="font-medium text-base text-black leading-snug flex-1 min-w-0 line-clamp-2">
          {vote.title}
        </h3>
        <span
          className={`shrink-0 text-xs font-medium px-2 py-0.5 rounded-full ${formatPhaseColor(vote.phase)}`}
        >
          {formatPhaseLabel(vote)}
        </span>
      </div>

      <div className="flex items-center gap-2 mb-2">
        {vote.origin && (
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${originBadge(vote.origin)}`}>
            {vote.origin}
          </span>
        )}
        {vote.isGovernance && (
          <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-100 text-red-600 border border-red-100">
            Governance
          </span>
        )}
        {vote.umipNumber && (
          <span className="text-xs text-grey-800">{vote.umipNumber}</span>
        )}
      </div>

      {vote.description && (
        <p className="text-sm text-grey-800 line-clamp-2 mb-3">
          {vote.description}
        </p>
      )}

      <div className="flex items-center justify-between text-xs text-grey-800">
        <span className="flex items-center gap-2">
          <span>{formatTimeAgo(vote.time)}</span>
          {vote.origin && PLATFORM_URLS[vote.origin] && (
            <a
              href={PLATFORM_URLS[vote.origin]}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-0.5 text-xs font-medium text-grey-800 hover:text-black transition-colors underline underline-offset-2"
            >
              {vote.origin} ↗
            </a>
          )}
        </span>
        <span className="flex items-center gap-1">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="w-3.5 h-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
          {postCount}
        </span>
      </div>
    </Link>
  );
}
