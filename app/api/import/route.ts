import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserId } from "@/lib/auth";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { parseFlashcardsHTML, parseTestHTML } from "@/lib/quizletParsers";
import { sanitizeHtml } from "@/lib/sanitize";

const ImportBodySchema = z.object({
  flashcardsUrl: z.string().url(),
  testUrl: z.string().url().optional(),
  sourceUrl: z.string().url().optional(),
});

export async function POST(req: Request) {
  try {
    const userId = await requireUserId();
    const body = await req.json();
    const parsed = ImportBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid body", details: parsed.error.flatten() }, { status: 400 });
    }
    const { flashcardsUrl, testUrl, sourceUrl } = parsed.data;
    const importerUrl = process.env.IMPORTER_SERVICE_URL || "http://localhost:3001";
    const fetchRes = await fetch(`${importerUrl}/fetch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ flashcardsUrl, testUrl }),
      signal: AbortSignal.timeout(60000),
    });
    if (!fetchRes.ok) {
      const err = await fetchRes.json().catch(() => ({}));
      return NextResponse.json(
        { error: err.error || "Importer failed", message: err.message },
        { status: 502 }
      );
    }
    const { flashcardsHtml, testHtml } = (await fetchRes.json()) as {
      flashcardsHtml: string;
      testHtml?: string;
    };
    const flashcardData = parseFlashcardsHTML(flashcardsHtml);
    const testData = testHtml ? parseTestHTML(testHtml) : { distractorMap: {} };
    if (flashcardData.cards.length === 0) {
      return NextResponse.json({ error: "No cards found in flashcard page" }, { status: 400 });
    }
    const supabase = getSupabaseServer();
    const { data: setRow, error: setError } = await supabase
      .from("sets")
      .insert({
        created_by: userId,
        title: flashcardData.title || "Imported set",
        description: flashcardData.description,
        source_url: sourceUrl ?? flashcardsUrl,
        test_distractor_map: testData.distractorMap ?? {},
      })
      .select("id")
      .single();
    if (setError || !setRow) {
      return NextResponse.json({ error: setError?.message || "Failed to create set" }, { status: 500 });
    }
    const setId = setRow.id;
    const cardsToInsert = flashcardData.cards.map((c, i) => ({
      set_id: setId,
      term_html: sanitizeHtml(c.termHtml),
      definition_html: sanitizeHtml(c.definitionHtml),
      term_text: c.termText.slice(0, 2000),
      definition_text: c.definitionText.slice(0, 2000),
      image_urls: c.imageUrls || [],
      card_index: i,
    }));
    const { error: cardsError } = await supabase.from("cards").insert(cardsToInsert);
    if (cardsError) {
      await supabase.from("sets").delete().eq("id", setId);
      return NextResponse.json({ error: cardsError.message }, { status: 500 });
    }
    return NextResponse.json({ setId });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Import failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
