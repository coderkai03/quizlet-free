"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  selectNextBatch,
  updateProgressFormula,
  isMastered,
  MASTERED_THRESHOLD,
} from "@/lib/learnEngine";

type Card = {
  id: string;
  term_text: string;
  definition_text: string;
  term_html: string | null;
  definition_html: string | null;
  image_urls: string[] | null;
  card_index: number;
};

type ProgressRow = {
  card_id: string;
  confidence: number;
  times_seen: number;
  times_correct: number;
  times_wrong: number;
  last_reviewed_at: string | null;
};

export function LearnSession({ setId, cards }: { setId: string; cards: Card[] }) {
  const router = useRouter();
  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [batch, setBatch] = useState<string[]>([]);
  const [batchIndex, setBatchIndex] = useState(0);
  const [phase, setPhase] = useState<"answer" | "rate" | "summary" | "mastered" | "loading">("loading");
  const [userAnswer, setUserAnswer] = useState("");
  const [loadingProgress, setLoadingProgress] = useState(true);

  const totalCards = cards.length;
  const cardMap = Object.fromEntries(cards.map((c) => [c.id, c]));

  const loadProgress = useCallback(async () => {
    const res = await fetch(`/api/sets/${setId}/progress`);
    if (!res.ok) return;
    const data = await res.json();
    setProgress(data.progress || []);
  }, [setId]);

  useEffect(() => {
    loadProgress().finally(() => setLoadingProgress(false));
  }, [loadProgress]);

  useEffect(() => {
    if (loadingProgress || totalCards === 0) return;
    if (phase !== "loading" && phase !== "answer" && batch.length > 0) return;
    const progressMap = Object.fromEntries(
      progress.map((p) => [p.card_id, p])
    );
    const withProgress = cards.map((c) => ({
      cardId: c.id,
      confidence: progressMap[c.id]?.confidence ?? 0.2,
      lastReviewedAt: progressMap[c.id]?.last_reviewed_at ?? null,
    }));
    const next = selectNextBatch(withProgress, totalCards);
    if (next.length === 0) {
      const allMastered = withProgress.every((w) => isMastered(w.confidence));
      setPhase(allMastered ? "mastered" : "summary");
      return;
    }
    setBatch(next);
    setBatchIndex(0);
    setPhase("answer");
  }, [loadingProgress, totalCards, progress, cards, phase, batch.length]);

  const currentCardId = batch[batchIndex];
  const currentCard = currentCardId ? cardMap[currentCardId] : null;

  async function submitAnswer() {
    if (!currentCardId) return;
    setPhase("rate");
  }

  async function rate(result: "correct" | "wrong") {
    if (!currentCardId) return;
    await fetch("/api/progress/update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cardId: currentCardId, result }),
    });
    const prevRow = progress.find((p) => p.card_id === currentCardId);
    const prevConf = prevRow?.confidence ?? 0.2;
    const newConf = Math.min(1, Math.max(0, updateProgressFormula(prevConf, result)));
    setProgress((p) => {
      const next = p.filter((x) => x.card_id !== currentCardId);
      next.push({
        card_id: currentCardId,
        confidence: newConf,
        times_seen: (prevRow?.times_seen ?? 0) + 1,
        times_correct: result === "correct" ? (prevRow?.times_correct ?? 0) + 1 : (prevRow?.times_correct ?? 0),
        times_wrong: result === "wrong" ? (prevRow?.times_wrong ?? 0) + 1 : (prevRow?.times_wrong ?? 0),
        last_reviewed_at: new Date().toISOString(),
      });
      return next;
    });
    if (batchIndex >= batch.length - 1) {
      setPhase("summary");
      return;
    }
    setBatchIndex((i) => i + 1);
    setUserAnswer("");
    setPhase("answer");
  }

  function startNextBatch() {
    setBatch([]);
    setPhase("loading");
    loadProgress();
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (phase === "rate") {
        if (e.key === "1" || e.key === "c") rate("correct");
        else if (e.key === "2" || e.key === "w") rate("wrong");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [phase, currentCardId, batchIndex, batch.length]);

  if (totalCards === 0) return <p className="text-zinc-500">No cards in this set.</p>;

  if (phase === "loading" && batch.length === 0) {
    return <p className="text-zinc-500">Loading…</p>;
  }

  if (phase === "mastered") {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100 mb-2">Mastered</h2>
        <p className="text-zinc-600 dark:text-zinc-400 mb-6">All cards have reached confidence ≥ {MASTERED_THRESHOLD}.</p>
        <button
          type="button"
          onClick={() => router.push(`/sets/${setId}`)}
          className="rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-sm font-medium text-white dark:text-zinc-900"
        >
          Back to set
        </button>
      </div>
    );
  }

  if (phase === "summary") {
    return (
      <div className="space-y-4">
        <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">Batch complete</h2>
        <p className="text-zinc-600 dark:text-zinc-400">Review more cards or end the session.</p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={startNextBatch}
            className="rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-sm font-medium text-white dark:text-zinc-900"
          >
            Next batch
          </button>
          <button
            type="button"
            onClick={() => router.push(`/sets/${setId}`)}
            className="rounded-lg border border-zinc-300 dark:border-zinc-600 px-4 py-2 text-sm font-medium"
          >
            End session
          </button>
        </div>
      </div>
    );
  }

  if (phase === "answer" && currentCard) {
    return (
      <div className="space-y-6">
        <p className="text-sm text-zinc-500">
          Card {batchIndex + 1} of {batch.length} in this batch
        </p>
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">Term</p>
          {currentCard.term_html ? (
            <div className="prose dark:prose-invert max-w-none mb-4" dangerouslySetInnerHTML={{ __html: currentCard.term_html }} />
          ) : (
            <p className="text-zinc-900 dark:text-zinc-100 mb-4">{currentCard.term_text}</p>
          )}
          <label className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">
            Type the definition
          </label>
          <input
            type="text"
            value={userAnswer}
            onChange={(e) => setUserAnswer(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && submitAnswer()}
            placeholder="Your answer..."
            className="w-full rounded-lg border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 px-3 py-2"
            autoFocus
          />
          <button
            type="button"
            onClick={submitAnswer}
            className="mt-4 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-sm font-medium text-white dark:text-zinc-900"
          >
            Show answer
          </button>
        </div>
      </div>
    );
  }

  if (phase === "rate" && currentCard) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-6">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">Correct definition</p>
          {currentCard.definition_html ? (
            <div className="prose dark:prose-invert max-w-none mb-6" dangerouslySetInnerHTML={{ __html: currentCard.definition_html }} />
          ) : (
            <p className="text-zinc-900 dark:text-zinc-100 mb-6">{currentCard.definition_text}</p>
          )}
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2">Were you correct?</p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => rate("correct")}
              className="rounded-lg bg-green-700 text-white px-4 py-2 text-sm font-medium"
            >
              I was correct (1)
            </button>
            <button
              type="button"
              onClick={() => rate("wrong")}
              className="rounded-lg bg-red-700 text-white px-4 py-2 text-sm font-medium"
            >
              I was wrong (2)
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <p className="text-zinc-500">Loading…</p>;
}
