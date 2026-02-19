"use client";

import { useState } from "react";
import { MarkdownContent } from "./MarkdownContent";

interface PostFormProps {
  voteId: string;
  parentId?: string;
  onSubmit: (content: string) => Promise<void>;
  onCancel?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
}

export function PostForm({
  onSubmit,
  onCancel,
  placeholder = "Write a comment… (Markdown supported)",
  autoFocus = false,
}: PostFormProps) {
  const [content, setContent] = useState("");
  const [preview, setPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(content.trim());
      setContent("");
      setPreview(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      {/* Tab bar */}
      <div className="flex gap-1 text-sm border-b border-grey-100 mb-2">
        <button
          type="button"
          onClick={() => setPreview(false)}
          className={`px-3 py-1.5 font-medium transition-colors ${
            !preview
              ? "text-black border-b-2 border-red-500"
              : "text-grey-800 hover:text-black"
          }`}
        >
          Write
        </button>
        <button
          type="button"
          onClick={() => setPreview(true)}
          disabled={!content}
          className={`px-3 py-1.5 font-medium transition-colors disabled:opacity-40 ${
            preview
              ? "text-black border-b-2 border-red-500"
              : "text-grey-800 hover:text-black"
          }`}
        >
          Preview
        </button>
      </div>

      {preview ? (
        <div className="min-h-24 p-3 bg-grey-50 rounded-lg border border-grey-100">
          {content ? (
            <MarkdownContent content={content} />
          ) : (
            <span className="text-grey-800 text-sm italic">Nothing to preview</span>
          )}
        </div>
      ) : (
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={placeholder}
          autoFocus={autoFocus}
          rows={4}
          className="w-full p-3 text-sm border border-grey-100 rounded-lg bg-white resize-none focus:outline-none focus:border-grey-500 transition-colors"
        />
      )}

      {error && (
        <p className="text-sm text-red-500">{error}</p>
      )}

      <div className="flex justify-end gap-2">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-grey-800 hover:text-black transition-colors"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={!content.trim() || submitting}
          className="px-4 py-2 text-sm font-medium bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors disabled:opacity-50"
        >
          {submitting ? "Posting…" : "Post"}
        </button>
      </div>
    </form>
  );
}
