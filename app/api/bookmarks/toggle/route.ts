import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserId } from "@/lib/auth";
import { getSupabaseServer } from "@/lib/supabaseServer";

const ToggleBodySchema = z.object({
  setId: z.string().uuid(),
});

export async function POST(req: Request) {
  try {
    const userId = await requireUserId();
    const body = await req.json();
    const parsed = ToggleBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }
    const { setId } = parsed.data;
    const supabase = getSupabaseServer();
    const { data: existing } = await supabase
      .from("bookmarks")
      .select("set_id")
      .eq("user_id", userId)
      .eq("set_id", setId)
      .maybeSingle();
    if (existing) {
      await supabase.from("bookmarks").delete().eq("user_id", userId).eq("set_id", setId);
      return NextResponse.json({ bookmarked: false });
    }
    await supabase.from("bookmarks").insert({ user_id: userId, set_id: setId });
    return NextResponse.json({ bookmarked: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
