"use client";

import type { Vote } from "@/lib/uma";
import { PlatformLink } from "./PlatformLink";

interface VoteDetailProps {
  vote: Vote;
}

function formatDate(timestamp: number): string {
  return new Date(timestamp * 1000).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function phaseLabel(phase: string): string {
  if (phase === "commit") return "Commit Phase";
  if (phase === "reveal") return "Reveal Phase";
  if (phase === "upcoming") return "Upcoming";
  return "Resolved";
}

function phaseBadgeClass(phase: string): string {
  if (phase === "commit") return "bg-green/10 text-green";
  if (phase === "reveal") return "bg-yellow/10 text-yellow";
  if (phase === "upcoming") return "bg-grey-100 text-grey-800";
  return "bg-grey-100 text-grey-800";
}

export function VoteDetail({ vote }: VoteDetailProps) {
  return (
    <div className="bg-white rounded-xl border border-grey-100 p-6 mb-6">
      <div className="flex flex-wrap items-start gap-3 mb-3">
        <h1 className="text-xl font-semibold text-black flex-1 min-w-0">
          {vote.title}
        </h1>
        <span
          className={`shrink-0 text-sm font-medium px-3 py-1 rounded-full ${phaseBadgeClass(vote.phase)}`}
        >
          {phaseLabel(vote.phase)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        {(vote as { origin?: string }).origin && (
          <span className="text-xs font-medium px-2 py-1 rounded-full bg-grey-50 border border-grey-100 text-grey-800">
            {(vote as { origin?: string }).origin}
          </span>
        )}
        {(vote as { isGovernance?: boolean }).isGovernance && (
          <span className="text-xs font-medium px-2 py-1 rounded-full bg-red-100 text-red-600">
            Governance
          </span>
        )}
        {(vote as { umipNumber?: string }).umipNumber && (
          <a
            href={(vote as { umipLink?: string }).umipLink}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-red-500 hover:underline"
          >
            {(vote as { umipNumber?: string }).umipNumber} ↗
          </a>
        )}
      </div>

      {vote.origin && vote.origin !== "UMA" && (
        <div className="mb-4">
          <PlatformLink
            origin={vote.origin}
            questionId={vote.polymarketQuestionId}
          />
        </div>
      )}

      {vote.description && (
        <p className="text-sm text-grey-800 mb-4 leading-relaxed whitespace-pre-wrap">
          {vote.description}
        </p>
      )}

      <div className="grid gap-2 text-sm">
        <div className="flex flex-col sm:flex-row sm:items-center gap-1">
          <span className="font-medium text-grey-800 shrink-0 sm:w-32">
            Identifier
          </span>
          <span className="font-mono text-xs bg-grey-50 px-2 py-1 rounded break-all">
            {vote.identifier}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-1">
          <span className="font-medium text-grey-800 shrink-0 sm:w-32">
            Timestamp
          </span>
          <span className="text-black">{formatDate(vote.time)}</span>
        </div>

        {vote.ancillaryData && (
          <div className="flex flex-col sm:flex-row sm:items-start gap-1">
            <span className="font-medium text-grey-800 shrink-0 sm:w-32">
              Ancillary Data
            </span>
            <span className="text-xs font-mono bg-grey-50 px-2 py-1 rounded break-all max-h-24 overflow-y-auto">
              {vote.ancillaryData}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
