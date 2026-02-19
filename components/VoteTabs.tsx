"use client";

type Tab = "active" | "upcoming" | "past";

interface VoteTabsProps {
  activeTab: Tab;
  onChange: (tab: Tab) => void;
  counts?: { active: number; upcoming: number; past: number };
}

const TABS: { id: Tab; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "upcoming", label: "Upcoming" },
  { id: "past", label: "Past" },
];

export function VoteTabs({ activeTab, onChange, counts }: VoteTabsProps) {
  return (
    <div className="flex gap-1 border-b border-grey-100">
      {TABS.map(({ id, label }) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          className={`px-4 py-3 text-sm font-medium transition-colors relative ${
            activeTab === id
              ? "text-black after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-red-500"
              : "text-grey-800 hover:text-black"
          }`}
        >
          {label}
          {counts && counts[id] > 0 && (
            <span
              className={`ml-1.5 text-xs px-1.5 py-0.5 rounded-full ${
                activeTab === id
                  ? "bg-red-500 text-white"
                  : "bg-grey-100 text-grey-800"
              }`}
            >
              {counts[id]}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
