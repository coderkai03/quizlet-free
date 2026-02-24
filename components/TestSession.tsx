"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { shuffle } from "@/lib/utils";

type Card = {
  id: string;
  term_text: string;
  definition_text: string;
  term_html: string | null;
  definition_html: string | null;
  image_urls: string[] | null;
  card_index: number;
};

type Question = {
  cardId: string;
  promptHtml: string | null;
  promptText: string;
  choices: string[];
  correctIndex: number;
  selectedIndex: number | null;
};

type Props = {
  setId: string;
  cards: Card[];
  distractorMap?: Record<string, string[]>;
};

export function TestSession({ setId, cards, distractorMap = {} }: Props) {
  const router = useRouter();
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [finished, setFinished] = useState(false);
  const [updatingProgress, setUpdatingProgress] = useState(false);

  const total = questions.length;
  const current = questions[currentIndex];

  useEffect(() => {
    if (!cards.length) return;
    const maxQuestions = 50;
    const sample = shuffle(cards).slice(0, Math.min(maxQuestions, cards.length));
    const othersById = Object.fromEntries(cards.map((c) => [c.id, c]));
    const qs: Question[] = sample.map((card) => {
      const promptText = card.term_text;
      const promptHtml = card.term_html;
      const correct = card.definition_text;
      const fromMap = distractorMap[promptText] || [];
      let pool = fromMap.filter((t) => t && t !== correct);
      if (pool.length < 3) {
        const extra = shuffle(
          cards
            .filter((c) => c.id !== card.id)
            .map((c) => c.definition_text)
            .filter((t) => t && t !== correct)
        );
        for (const t of extra) {
          if (!pool.includes(t)) pool.push(t);
          if (pool.length >= 3) break;
        }
      }
      const distractors = pool.slice(0, 3);
      const allChoices = shuffle([correct, ...distractors]).slice(0, 4);
      const correctIndex = allChoices.indexOf(correct);
      return {
        cardId: card.id,
        promptHtml,
        promptText,
        choices: allChoices,
        correctIndex: correctIndex === -1 ? 0 : correctIndex,
        selectedIndex: null,
      };
    });
    setQuestions(qs);
    setCurrentIndex(0);
    setFinished(false);
  }, [cards, distractorMap]);

  const score = useMemo(() => {
    if (!finished || !questions.length) return null;
    let correct = 0;
    for (const q of questions) {
      if (q.selectedIndex === q.correctIndex) correct++;
    }
    return { correct, total: questions.length, percent: Math.round((correct / questions.length) * 100) };
  }, [finished, questions]);

  function answer(choiceIndex: number) {
    if (!current || finished) return;
    setQuestions((qs) =>
      qs.map((q, i) => (i === currentIndex ? { ...q, selectedIndex: choiceIndex } : q))
    );
    if (currentIndex >= total - 1) {
      setFinished(true);
    } else {
      setCurrentIndex((i) => i + 1);
    }
  }

  async function applyProgressUpdates() {
    setUpdatingProgress(true);
    try {
      for (const q of questions) {
        if (q.selectedIndex == null) continue;
        const result = q.selectedIndex === q.correctIndex ? "correct" : "wrong";
        await fetch("/api/progress/update", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cardId: q.cardId, result }),
        });
      }
    } finally {
      setUpdatingProgress(false);
      router.push(`/sets/${setId}`);
    }
  }

  if (!cards.length) {
    return <p className="text-zinc-500">No cards in this set.</p>;
  }

  if (!questions.length) {
    return <p className="text-zinc-500">Preparing questions…</p>;
  }

  if (finished && score) {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-zinc-100 mb-1">Test results</h2>
          <p className="text-zinc-600 dark:text-zinc-400">
            Score: {score.correct} / {score.total} ({score.percent}%)
          </p>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 mb-2">
            Review wrong answers
          </h3>
          <div className="space-y-4 max-h-80 overflow-y-auto border border-zinc-200 dark:border-zinc-700 rounded-lg p-3">
            {questions
              .filter((q) => q.selectedIndex != null && q.selectedIndex !== q.correctIndex)
              .map((q, idx) => (
                <div key={q.cardId} className="text-sm">
                  <p className="font-medium text-zinc-900 dark:text-zinc-100">
                    Q{idx + 1}: {q.promptText}
                  </p>
                  <p className="text-zinc-600 dark:text-zinc-400">
                    Your answer:{" "}
                    {q.selectedIndex != null ? q.choices[q.selectedIndex] : "No answer"}
                  </p>
                  <p className="text-zinc-600 dark:text-zinc-400">
                    Correct answer: {q.choices[q.correctIndex]}
                  </p>
                </div>
              ))}
            {questions.every(
              (q) => q.selectedIndex != null && q.selectedIndex === q.correctIndex
            ) && <p className="text-zinc-500">All answers were correct 🎉</p>}
          </div>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            disabled={updatingProgress}
            onClick={applyProgressUpdates}
            className="rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-sm font-medium text-white dark:text-zinc-900 disabled:opacity-50"
          >
            {updatingProgress ? "Updating…" : "Update progress & finish"}
          </button>
          <button
            type="button"
            onClick={() => router.push(`/sets/${setId}`)}
            className="rounded-lg border border-zinc-300 dark:border-zinc-600 px-4 py-2 text-sm font-medium"
          >
            Finish without updating
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between text-sm text-zinc-500">
        <span>
          Question {currentIndex + 1} / {total}
        </span>
      </div>
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-6">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 mb-2">Term</p>
        {current.promptHtml ? (
          <div
            className="prose dark:prose-invert max-w-none mb-4"
            dangerouslySetInnerHTML={{ __html: current.promptHtml }}
          />
        ) : (
          <p className="text-zinc-900 dark:text-zinc-100 mb-4">{current.promptText}</p>
        )}
        <div className="space-y-2">
          {current.choices.map((choice, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => answer(idx)}
              className="w-full text-left rounded-lg border border-zinc-300 dark:border-zinc-600 px-3 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {choice}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

