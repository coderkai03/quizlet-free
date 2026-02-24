"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function ImportForm() {
  const router = useRouter();
  const [flashcardsUrl, setFlashcardsUrl] = useState("");
  const [testUrl, setTestUrl] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!flashcardsUrl.trim()) {
      setError("Flashcards URL is required.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          flashcardsUrl: flashcardsUrl.trim(),
          testUrl: testUrl.trim() || undefined,
          sourceUrl: sourceUrl.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.message || data.error || "Import failed");
        return;
      }
      if (data.setId) router.push(`/sets/${data.setId}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-xl">
      <div>
        <label htmlFor="flashcardsUrl" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
          Flashcards page URL (required)
        </label>
        <input
          id="flashcardsUrl"
          type="url"
          value={flashcardsUrl}
          onChange={(e) => setFlashcardsUrl(e.target.value)}
          placeholder="https://quizlet.com/..."
          className="w-full rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3 py-2 text-zinc-900 dark:text-zinc-100"
          required
        />
      </div>
      <div>
        <label htmlFor="testUrl" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
          Test page URL (optional, for distractor options)
        </label>
        <input
          id="testUrl"
          type="url"
          value={testUrl}
          onChange={(e) => setTestUrl(e.target.value)}
          placeholder="https://quizlet.com/.../test"
          className="w-full rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3 py-2 text-zinc-900 dark:text-zinc-100"
        />
      </div>
      <div>
        <label htmlFor="sourceUrl" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-1">
          Source URL override (optional)
        </label>
        <input
          id="sourceUrl"
          type="url"
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          placeholder="Leave blank to use flashcards URL"
          className="w-full rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3 py-2 text-zinc-900 dark:text-zinc-100"
        />
      </div>
      {error && <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>}
      <button
        type="submit"
        disabled={loading}
        className="rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-sm font-medium text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-50"
      >
        {loading ? "Importing…" : "Import"}
      </button>
    </form>
  );
}
