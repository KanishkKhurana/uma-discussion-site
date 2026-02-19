import { VoteDetail } from "@/components/VoteDetail";
import { DiscussionThread } from "@/components/DiscussionThread";
import { getVoteById } from "@/lib/uma";
import Link from "next/link";

interface Props {
  params: { voteId: string };
}

export default async function VotePage({ params }: Props) {
  const voteId = decodeURIComponent(params.voteId);
  const vote = await getVoteById(voteId);

  if (!vote) {
    return (
      <div className="py-16 text-center">
        <p className="text-grey-800 mb-4">Vote not found.</p>
        <Link href="/" className="text-sm text-red-500 hover:underline">
          ← Back to votes
        </Link>
      </div>
    );
  }

  return (
    <div className="pb-16">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-sm text-grey-800 hover:text-black transition-colors mb-6"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="w-4 h-4"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M15 19l-7-7 7-7"
          />
        </svg>
        All votes
      </Link>

      <VoteDetail vote={vote} />
      <DiscussionThread voteId={voteId} />
    </div>
  );
}

export async function generateMetadata({ params }: Props) {
  const voteId = decodeURIComponent(params.voteId);
  const vote = await getVoteById(voteId);
  return {
    title: vote ? `${vote.title} — UMA Discussions` : "Vote — UMA Discussions",
    description: vote?.description || "Discuss UMA votes",
  };
}
