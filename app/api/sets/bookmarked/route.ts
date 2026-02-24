import { NextResponse } from "next/server";
import { requireUserId } from "@/lib/auth";
import { getSupabaseServer } from "@/lib/supabaseServer";

export async function GET() {
  try {
    const userId = await requireUserId();
    const supabase = getSupabaseServer();
    const { data: bookmarks, error: bError } = await supabase
      .from("bookmarks")
      .select("set_id")
      .eq("user_id", userId);
    if (bError) return NextResponse.json({ error: bError.message }, { status: 500 });
    const setIds = (bookmarks || []).map((b) => b.set_id);
    if (setIds.length === 0) return NextResponse.json({ sets: [] });
    const { data: sets, error: sError } = await supabase
      .from("sets")
      .select("id, title, description")
      .in("id", setIds);
    if (sError) return NextResponse.json({ error: sError.message }, { status: 500 });
    const { data: counts } = await supabase.from("cards").select("set_id").in("set_id", setIds);
    const countBySet = (counts || []).reduce(
      (acc: Record<string, number>, row: { set_id: string }) => {
        acc[row.set_id] = (acc[row.set_id] || 0) + 1;
        return acc;
      },
      {}
    );
    const setsWithCount = (sets || []).map((s) => ({
      id: s.id,
      title: s.title,
      description: s.description,
      cardCount: countBySet[s.id] ?? 0,
    }));
    return NextResponse.json({ sets: setsWithCount });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
