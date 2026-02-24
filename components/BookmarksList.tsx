"use client";

import Link from "next/link";
import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";

type BookmarkedSet = {
  id: string;
  title: string | null;
  description: string | null;
  cardCount: number;
};

export function BookmarksList() {
  const { isLoaded, isSignedIn } = useAuth();
  const [sets, setSets] = useState<BookmarkedSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    let cancelled = false;
    fetch("/api/sets/bookmarked")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load bookmarks");
        return res.json();
      })
      .then((data: { sets: BookmarkedSet[] }) => {
        if (!cancelled) setSets(data.sets ?? []);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Error");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isLoaded, isSignedIn]);

  if (!isLoaded) return <div className="text-zinc-500">Loading...</div>;
  if (error) return <p className="text-red-600 dark:text-red-400">{error}</p>;
  if (loading) return <div className="text-zinc-500">Loading bookmarks...</div>;
  if (sets.length === 0)
    return (
      <p className="text-zinc-500 dark:text-zinc-400">
        No bookmarked sets yet.{" "}
        <Link href="/import" className="underline hover:no-underline">
          Import a set
        </Link>{" "}
        to get started.
      </p>
    );

  return (
    <ul className="space-y-2">
      {sets.map((s) => (
        <li key={s.id}>
          <Link
            href={`/sets/${s.id}`}
            className="block rounded-lg border border-zinc-200 dark:border-zinc-700 p-4 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {s.title || "Untitled set"}
            </span>
            <span className="ml-2 text-sm text-zinc-500 dark:text-zinc-400">
              {s.cardCount} card{s.cardCount !== 1 ? "s" : ""}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
