"use client";

import { useAuth } from "@clerk/nextjs";
import { useEffect, useState } from "react";

export function BookmarkButton({ setId }: { setId: string }) {
  const { isSignedIn } = useAuth();
  const [bookmarked, setBookmarked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!isSignedIn) return;
    fetch("/api/sets/bookmarked")
      .then((r) => r.json())
      .then((data: { sets?: { id: string }[] }) => {
        const ids = (data.sets || []).map((s) => s.id);
        setBookmarked(ids.includes(setId));
      })
      .finally(() => setChecked(true));
  }, [isSignedIn, setId]);

  async function toggle() {
    if (!isSignedIn || loading) return;
    setLoading(true);
    try {
      const res = await fetch("/api/bookmarks/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setId }),
      });
      const data = await res.json();
      if (res.ok && typeof data.bookmarked === "boolean") setBookmarked(data.bookmarked);
    } finally {
      setLoading(false);
    }
  }

  if (!isSignedIn || !checked) return null;
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={loading}
      className="rounded-lg border border-zinc-300 dark:border-zinc-600 px-4 py-2 text-sm font-medium disabled:opacity-50"
    >
      {bookmarked ? "Unbookmark" : "Bookmark"}
    </button>
  );
}
