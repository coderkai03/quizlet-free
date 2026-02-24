import Link from "next/link";
import { ImportForm } from "@/components/ImportForm";

export default function ImportPage() {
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
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100 mb-2">
          Import a set
        </h1>
        <p className="text-zinc-600 dark:text-zinc-400 mb-6">
          Enter the Quizlet flashcards page URL. The importer will fetch the page and extract the set. Optionally add the test page URL for better multiple-choice distractors.
        </p>
        <ImportForm />
      </main>
    </div>
  );
}
