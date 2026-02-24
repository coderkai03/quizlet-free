import Link from "next/link";
import { notFound } from "next/navigation";
import { BookmarkButton } from "./BookmarkButton";

async function getSet(setId: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const res = await fetch(`${base}/api/sets/${setId}`, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

export default async function SetPage({
  params,
}: {
  params: { setId: string };
}) {
  const { setId } = params;
  const data = await getSet(setId);
  if (!data?.set) notFound();
  const { set, cards } = data;
  const cardCount = cards?.length ?? 0;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            Quizlet Free
          </Link>
          <Link href="/" className="text-sm text-zinc-600 dark:text-zinc-400 hover:underline">
            Home
          </Link>
        </div>
      </header>
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-8">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {set.title || "Untitled set"}
            </h1>
            {set.description && (
              <p className="text-zinc-600 dark:text-zinc-400 mt-1">{set.description}</p>
            )}
            <p className="text-sm text-zinc-500 dark:text-zinc-500 mt-2">
              {cardCount} card{cardCount !== 1 ? "s" : ""}
            </p>
          </div>
          <BookmarkButton setId={setId} />
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Link
            href={`/sets/${setId}/flashcards`}
            className="rounded-lg border border-zinc-200 dark:border-zinc-700 p-4 text-center font-medium text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            Flashcards
          </Link>
          <Link
            href={`/sets/${setId}/learn`}
            className="rounded-lg border border-zinc-200 dark:border-zinc-700 p-4 text-center font-medium text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            Learn
          </Link>
          <Link
            href={`/sets/${setId}/test`}
            className="rounded-lg border border-zinc-200 dark:border-zinc-700 p-4 text-center font-medium text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            Practice test
          </Link>
        </div>
      </main>
    </div>
  );
}
