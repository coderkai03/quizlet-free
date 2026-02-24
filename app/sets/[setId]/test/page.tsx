import Link from "next/link";
import { notFound } from "next/navigation";
import { TestSession } from "@/components/TestSession";

async function getSet(setId: string) {
  const base = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const res = await fetch(`${base}/api/sets/${setId}`, { cache: "no-store" });
  if (!res.ok) return null;
  return res.json();
}

export default async function TestPage({
  params,
}: {
  params: { setId: string };
}) {
  const { setId } = params;
  const data = await getSet(setId);
  if (!data?.set) notFound();
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href={`/sets/${setId}`} className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
            Test · {data.set.title || "Set"}
          </Link>
          <Link href={`/sets/${setId}`} className="text-sm text-zinc-600 dark:text-zinc-400 hover:underline">
            Back to set
          </Link>
        </div>
      </header>
      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6">
        <TestSession
          setId={setId}
          cards={data.cards}
          distractorMap={data.set.test_distractor_map ?? {}}
        />
      </main>
    </div>
  );
}
