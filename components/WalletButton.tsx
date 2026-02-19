"use client";

import { useEffect, useRef, useState } from "react";
import { useWallet } from "@/contexts/WalletContext";
import type { Profile } from "@/lib/supabase";

function truncateAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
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

export function WalletButton() {
  const { address, isConnected, isConnecting, connect, disconnect } = useWallet();
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Profile state
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [username, setUsername] = useState("");
  const [twitter, setTwitter] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Fetch profile when dropdown opens
  useEffect(() => {
    if (!open || !address) return;
    setProfileLoading(true);
    setSaveError(null);
    setSaveSuccess(false);
    fetch(`/api/profile?wallet=${encodeURIComponent(address)}`)
      .then((r) => r.json())
      .then((data) => {
        setProfile(data.profile);
        setUsername(data.profile?.username ?? "");
        setTwitter(data.profile?.twitter ?? "");
      })
      .catch(() => {})
      .finally(() => setProfileLoading(false));
  }, [open, address]);

  const handleSave = async () => {
    if (!address) return;
    setSaving(true);
    setSaveError(null);
    try {
      const body: Record<string, string> = { wallet: address, username };
      if (!profile?.twitter && twitter.trim()) {
        body.twitter = twitter;
      }
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save");
      setProfile(data.profile);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  // ── Not connected ──────────────────────────────────────────────────────────
  if (!isConnected || !address) {
    return (
      <button
        onClick={connect}
        disabled={isConnecting}
        className="px-4 py-2 text-sm font-medium bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors disabled:opacity-60"
      >
        {isConnecting ? "Connecting…" : "Connect Wallet"}
      </button>
    );
  }

  // ── Connected ──────────────────────────────────────────────────────────────
  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger button */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium border border-grey-100 rounded-lg hover:border-grey-500 transition-colors bg-white"
      >
        <div
          className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-white text-[10px] font-bold"
          style={{ backgroundColor: avatarColor(address) }}
        >
          {address.slice(2, 4).toUpperCase()}
        </div>
        <span className="text-black hidden sm:block max-w-[120px] truncate">
          {profile?.username || truncateAddress(address)}
        </span>
        <svg
          className={`w-3.5 h-3.5 text-grey-800 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-xl border border-grey-100 shadow-shadow2 z-50 overflow-hidden">
          {/* Address header */}
          <div className="flex items-center gap-3 px-4 py-3 border-b border-grey-100 bg-grey-50">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-bold"
              style={{ backgroundColor: avatarColor(address) }}
            >
              {address.slice(2, 4).toUpperCase()}
            </div>
            <div className="min-w-0">
              {profile?.username && (
                <p className="text-sm font-semibold text-black leading-tight">{profile.username}</p>
              )}
              <p className="text-xs text-grey-800 font-mono truncate">{truncateAddress(address)}</p>
            </div>
          </div>

          {/* Profile form */}
          <div className="p-4 space-y-3">
            {profileLoading ? (
              <>
                <div className="skeleton h-9 rounded-lg" />
                <div className="skeleton h-9 rounded-lg" />
                <div className="skeleton h-8 rounded-lg" />
              </>
            ) : (
              <>
                {/* Username */}
                <div>
                  <label className="block text-xs font-medium text-grey-800 mb-1">
                    Username{" "}
                    <span className="text-grey-500 font-normal">max 30 chars</span>
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="your_name"
                    maxLength={30}
                    className="w-full px-3 py-1.5 text-sm border border-grey-100 rounded-lg focus:outline-none focus:border-grey-500 bg-white"
                  />
                </div>

                {/* Twitter / X */}
                <div>
                  <label className="block text-xs font-medium text-grey-800 mb-1">
                    Twitter / X{" "}
                    {profile?.twitter ? (
                      <span className="text-green font-normal">connected</span>
                    ) : (
                      <span className="text-grey-500 font-normal">optional · set once</span>
                    )}
                  </label>

                  {profile?.twitter ? (
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-grey-50 rounded-lg border border-grey-100">
                      <svg className="w-3.5 h-3.5 text-grey-800 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.744l7.73-8.835L1.254 2.25H8.08l4.253 5.622zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                      </svg>
                      <a
                        href={`https://x.com/${profile.twitter}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-black hover:underline truncate"
                      >
                        @{profile.twitter}
                      </a>
                      <span className="ml-auto text-xs text-grey-500 shrink-0">locked</span>
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={twitter}
                      onChange={(e) => setTwitter(e.target.value)}
                      placeholder="@handle"
                      maxLength={51}
                      className="w-full px-3 py-1.5 text-sm border border-grey-100 rounded-lg focus:outline-none focus:border-grey-500 bg-white"
                    />
                  )}
                </div>

                {saveError && <p className="text-xs text-red-500">{saveError}</p>}

                <button
                  onClick={handleSave}
                  disabled={saving}
                  className={`w-full py-1.5 text-sm font-medium rounded-lg transition-colors disabled:opacity-50 ${
                    saveSuccess
                      ? "bg-green/10 text-green border border-green/30"
                      : "bg-red-500 text-white hover:bg-red-600"
                  }`}
                >
                  {saving ? "Saving…" : saveSuccess ? "Saved ✓" : "Save Profile"}
                </button>
              </>
            )}
          </div>

          {/* Disconnect */}
          <div className="px-4 pb-4">
            <button
              onClick={() => {
                disconnect();
                setOpen(false);
              }}
              className="w-full py-1.5 text-sm font-medium text-grey-800 border border-grey-100 rounded-lg hover:border-grey-500 hover:text-black transition-colors"
            >
              Disconnect
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
