/**
 * Learn mode: batch selection and confidence updates.
 * confidence in [0, 1], init 0.2
 * correct: confidence += (1 - confidence) * 0.25
 * wrong: confidence *= 0.5
 */
import { clamp } from "./utils";

export type CardProgressRow = {
  card_id: string;
  confidence: number;
  times_seen: number;
  times_correct: number;
  times_wrong: number;
  last_reviewed_at: string | null;
};

const INIT_CONFIDENCE = 0.2;
const MASTERED_THRESHOLD = 0.85;

export function getOrInitProgress(
  existing: CardProgressRow | null
): CardProgressRow & { confidence: number } {
  if (existing) return { ...existing, confidence: existing.confidence };
  return {
    card_id: "",
    confidence: INIT_CONFIDENCE,
    times_seen: 0,
    times_correct: 0,
    times_wrong: 0,
    last_reviewed_at: null,
  };
}

export function updateProgressFormula(
  current: number,
  result: "correct" | "wrong"
): number {
  if (result === "correct") {
    return current + (1 - current) * 0.25;
  }
  return current * 0.5;
}

/** Batch size: clamp(round(totalCards * 0.15), 6, 20). 70% lowest confidence, 30% random from rest. */
export function selectNextBatch(
  cardsWithProgress: Array<{ cardId: string; confidence: number; lastReviewedAt: string | null }>,
  totalCards: number
): string[] {
  const batchSize = clamp(Math.round(totalCards * 0.15), 6, 20);
  const lowCount = Math.round(batchSize * 0.7);
  const randCount = batchSize - lowCount;

  const sorted = [...cardsWithProgress].sort((a, b) => {
    const c = a.confidence - b.confidence;
    if (c !== 0) return c;
    const aTime = a.lastReviewedAt ?? "";
    const bTime = b.lastReviewedAt ?? "";
    return aTime.localeCompare(bTime);
  });

  const lowPoolSize = Math.max(lowCount * 2, lowCount);
  const lowPool = sorted.slice(0, lowPoolSize);
  const lowSelected = lowPool.slice(0, lowCount).map((c) => c.cardId);

  const remaining = sorted.slice(lowPoolSize);
  const randSelected: string[] = [];
  if (remaining.length > 0 && randCount > 0) {
    const shuffled = [...remaining].sort(() => Math.random() - 0.5);
    for (let i = 0; i < randCount && i < shuffled.length; i++) {
      randSelected.push(shuffled[i].cardId);
    }
  }

  const combined = [...lowSelected];
  for (const id of randSelected) {
    if (!combined.includes(id)) combined.push(id);
  }
  return combined;
}

export function isMastered(confidence: number): boolean {
  return confidence >= MASTERED_THRESHOLD;
}

export { MASTERED_THRESHOLD, INIT_CONFIDENCE };
