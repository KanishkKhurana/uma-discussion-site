"use client";

import { useEffect, useState } from "react";

const PLATFORM_URLS: Record<string, string> = {
  "Predict.Fun": "https://predict.fun",
  Probable: "https://probable.com",
  OSnap: "https://uma.xyz/osnap",
  Across: "https://across.to",
};

const PLATFORM_LABELS: Record<string, string> = {
  Polymarket: "View on Polymarket",
  "Predict.Fun": "View on Predict.Fun",
  Probable: "View on Probable",
  OSnap: "View on OSnap",
  Across: "View on Across",
};

const PLATFORM_COLORS: Record<string, string> = {
  Polymarket: "text-blue-600 hover:text-blue-700",
  "Predict.Fun": "text-purple-600 hover:text-purple-700",
  Probable: "text-orange-600 hover:text-orange-700",
  OSnap: "text-indigo-600 hover:text-indigo-700",
  Across: "text-teal-600 hover:text-teal-700",
};

interface PlatformLinkProps {
  origin: string;
  questionId?: string; // Polymarket question ID for dynamic slug lookup
}

function ExternalIcon() {
  return (
    <svg
      className="w-3.5 h-3.5 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

export function PlatformLink({ origin, questionId }: PlatformLinkProps) {
  const [polymarketUrl, setPolymarketUrl] = useState<string | null>(null);
  const [polymarketLoading, setPolymarketLoading] = useState(
    origin === "Polymarket" && !!questionId
  );

  useEffect(() => {
    if (origin !== "Polymarket" || !questionId) return;
    let cancelled = false;
    fetch(`/api/polymarket-link?questionId=${questionId}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.slug) {
          setPolymarketUrl(`https://polymarket.com/event/${data.slug}`);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPolymarketLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [origin, questionId]);

  const label = PLATFORM_LABELS[origin];
  const color = PLATFORM_COLORS[origin] ?? "text-grey-800 hover:text-black";

  if (!label) return null;

  // For Polymarket: wait for slug fetch, fall back to polymarket.com
  if (origin === "Polymarket") {
    if (polymarketLoading) return null;
    const href = polymarketUrl ?? "https://polymarket.com";
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${color}`}
      >
        <ExternalIcon />
        {label}
      </a>
    );
  }

  // Static link for all other platforms
  const staticUrl = PLATFORM_URLS[origin];
  if (!staticUrl) return null;

  return (
    <a
      href={staticUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 text-sm font-medium transition-colors ${color}`}
    >
      <ExternalIcon />
      {label}
    </a>
  );
}
