"use client";

import { useState, useCallback, useEffect } from "react";

type Card = {
  id: string;
  term_text: string;
  definition_text: string;
  term_html: string | null;
  definition_html: string | null;
  image_urls: string[] | null;
  card_index: number;
};

export function FlashcardViewer({ cards }: { cards: Card[] }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = cards[index];
  const total = cards.length;

  const flip = useCallback(() => setFlipped((f) => !f), []);
  const prev = useCallback(() => {
    setIndex((i) => (i <= 0 ? total - 1 : i - 1));
    setFlipped(false);
  }, [total]);
  const next = useCallback(() => {
    setIndex((i) => (i >= total - 1 ? 0 : i + 1));
    setFlipped(false);
  }, [total]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === " ") {
        e.preventDefault();
        flip();
      } else if (e.key === "ArrowLeft") prev();
      else if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [flip, prev, next]);

  if (!total) return <p className="text-zinc-500">No cards in this set.</p>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between text-sm text-zinc-500">
        <span>{index + 1} / {total}</span>
        <span className="text-zinc-400">Space: flip · ← →: navigate</span>
      </div>
      <button
        type="button"
        onClick={flip}
        className="w-full min-h-[200px] rounded-xl border-2 border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-6 text-left hover:border-zinc-400 dark:hover:border-zinc-500 transition-colors"
      >
        {!flipped ? (
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">Term</p>
            {card.term_html ? (
              <div className="prose dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: card.term_html }} />
            ) : (
              <p className="text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap">{card.term_text}</p>
            )}
            {(card.image_urls?.length ?? 0) > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {card.image_urls!.map((src, i) => (
                  <img key={i} src={src} alt="" className="max-h-32 rounded object-contain" />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">Definition</p>
            {card.definition_html ? (
              <div className="prose dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: card.definition_html }} />
            ) : (
              <p className="text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap">{card.definition_text}</p>
            )}
          </div>
        )}
      </button>
      <div className="flex justify-between gap-4">
        <button
          type="button"
          onClick={prev}
          className="rounded-lg border border-zinc-300 dark:border-zinc-600 px-4 py-2 text-sm font-medium"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={flip}
          className="rounded-lg border border-zinc-300 dark:border-zinc-600 px-4 py-2 text-sm font-medium"
        >
          Flip
        </button>
        <button
          type="button"
          onClick={next}
          className="rounded-lg border border-zinc-300 dark:border-zinc-600 px-4 py-2 text-sm font-medium"
        >
          Next
        </button>
      </div>
    </div>
  );
}
