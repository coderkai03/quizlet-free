import { NextResponse } from "next/server";
import { requireUserId } from "@/lib/auth";
import { getSupabaseServer } from "@/lib/supabaseServer";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ setId: string }> }
) {
  try {
    const userId = await requireUserId();
    const { setId } = await params;
    const supabase = getSupabaseServer();
    const { data: cards } = await supabase.from("cards").select("id").eq("set_id", setId);
    const cardIds = (cards || []).map((c) => c.id);
    if (cardIds.length === 0) return NextResponse.json({ progress: [] });
    const { data: progress, error } = await supabase
      .from("card_progress")
      .select("card_id, confidence, times_seen, times_correct, times_wrong, last_reviewed_at")
      .eq("user_id", userId)
      .in("card_id", cardIds);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ progress: progress || [] });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
