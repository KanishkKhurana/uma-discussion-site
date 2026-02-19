"use client";

import { useEffect, useState } from "react";
import { VoteTabs } from "@/components/VoteTabs";
import { VoteCard } from "@/components/VoteCard";
import type { Vote } from "@/lib/uma";

type Tab = "active" | "upcoming" | "past";

function VoteGrid({ votes, loading }: { votes: Vote[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-xl border border-grey-100 p-5 space-y-3"
          >
            <div className="skeleton h-5 w-3/4 rounded" />
            <div className="skeleton h-3 w-1/2 rounded" />
            <div className="skeleton h-4 w-full rounded" />
            <div className="skeleton h-4 w-2/3 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (votes.length === 0) {
    return (
      <div className="text-center py-16 text-grey-800 text-sm">
        No votes found.
      </div>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
      {votes.map((vote) => (
        <VoteCard key={vote.voteId} vote={vote} />
      ))}
    </div>
  );
}

export default function HomePage() {
  const [tab, setTab] = useState<Tab>("active");
  const [activeVotes, setActiveVotes] = useState<Vote[]>([]);
  const [upcomingVotes, setUpcomingVotes] = useState<Vote[]>([]);
  const [pastVotes, setPastVotes] = useState<Vote[]>([]);
  const [loadingActive, setLoadingActive] = useState(true);
  const [loadingUpcoming, setLoadingUpcoming] = useState(false);
  const [loadingPast, setLoadingPast] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Fetch active votes on mount
  useEffect(() => {
    setLoadingActive(true);
    fetch("/api/votes?type=active")
      .then((r) => r.json())
      .then((d) => setActiveVotes(d.votes ?? []))
      .catch(() => setActiveVotes([]))
      .finally(() => setLoadingActive(false));
  }, []);

  // Fetch upcoming / past on tab switch
  useEffect(() => {
    if (tab === "upcoming" && upcomingVotes.length === 0) {
      setLoadingUpcoming(true);
      fetch("/api/votes?type=upcoming")
        .then((r) => r.json())
        .then((d) => setUpcomingVotes(d.votes ?? []))
        .catch(() => setUpcomingVotes([]))
        .finally(() => setLoadingUpcoming(false));
    }
    if (tab === "past" && pastVotes.length === 0) {
      setLoadingPast(true);
      setErrorMsg(null);
      fetch("/api/votes?type=past")
        .then((r) => r.json())
        .then((d) => {
          if (d.error) setErrorMsg(d.error);
          else setPastVotes(d.votes ?? []);
        })
        .catch(() => setErrorMsg("Failed to load past votes"))
        .finally(() => setLoadingPast(false));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const counts = {
    active: activeVotes.length,
    upcoming: upcomingVotes.length,
    past: pastVotes.length,
  };

  const currentVotes =
    tab === "active"
      ? activeVotes
      : tab === "upcoming"
        ? upcomingVotes
        : pastVotes;

  const currentLoading =
    tab === "active"
      ? loadingActive
      : tab === "upcoming"
        ? loadingUpcoming
        : loadingPast;

  return (
    <div className="pb-16">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold text-black mb-1">Votes</h1>
        <p className="text-sm text-grey-800">
          Join the discussion on every UMA vote.
        </p>
      </div>

      <div className="mb-6">
        <VoteTabs activeTab={tab} onChange={setTab} counts={counts} />
      </div>

      {tab === "past" && errorMsg ? (
        <div className="text-center py-8 text-sm text-grey-800">
          {errorMsg.includes("not set")
            ? "Configure NEXT_PUBLIC_GRAPH_ENDPOINT to show past votes."
            : errorMsg}
        </div>
      ) : (
        <VoteGrid votes={currentVotes} loading={currentLoading} />
      )}
    </div>
  );
}
