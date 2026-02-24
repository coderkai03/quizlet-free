import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabaseServer";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ setId: string }> }
) {
  try {
    const { setId } = await params;
    const supabase = getSupabaseServer();
    const { data: set, error: setError } = await supabase
      .from("sets")
      .select("id, title, description, source_url, created_at, test_distractor_map")
      .eq("id", setId)
      .single();
    if (setError || !set) {
      return NextResponse.json({ error: "Set not found" }, { status: 404 });
    }
    const { data: cards, error: cardsError } = await supabase
      .from("cards")
      .select("id, term_text, definition_text, term_html, definition_html, image_urls, card_index")
      .eq("set_id", setId)
      .order("card_index", { ascending: true });
    if (cardsError) return NextResponse.json({ error: cardsError.message }, { status: 500 });
    return NextResponse.json({ set, cards: cards || [] });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
