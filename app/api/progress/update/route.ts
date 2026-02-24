import { NextResponse } from "next/server";
import { z } from "zod";
import { requireUserId } from "@/lib/auth";
import { getSupabaseServer } from "@/lib/supabaseServer";
import { updateProgressFormula } from "@/lib/learnEngine";

const UpdateBodySchema = z.object({
  cardId: z.string().uuid(),
  result: z.enum(["correct", "wrong"]),
});

export async function POST(req: Request) {
  try {
    const userId = await requireUserId();
    const body = await req.json();
    const parsed = UpdateBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid body" }, { status: 400 });
    }
    const { cardId, result } = parsed.data;
    const supabase = getSupabaseServer();
    const { data: row, error: fetchError } = await supabase
      .from("card_progress")
      .select("confidence, times_seen, times_correct, times_wrong")
      .eq("user_id", userId)
      .eq("card_id", cardId)
      .maybeSingle();
    if (fetchError) return NextResponse.json({ error: fetchError.message }, { status: 500 });
    const currentConf = row?.confidence ?? 0.2;
    const newConf = Math.min(1, Math.max(0, updateProgressFormula(currentConf, result)));
    const updates = {
      confidence: newConf,
      times_seen: (row?.times_seen ?? 0) + 1,
      times_correct: result === "correct" ? (row?.times_correct ?? 0) + 1 : (row?.times_correct ?? 0),
      times_wrong: result === "wrong" ? (row?.times_wrong ?? 0) + 1 : (row?.times_wrong ?? 0),
      last_reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    const { error: upsertError } = await supabase.from("card_progress").upsert(
      {
        user_id: userId,
        card_id: cardId,
        ...updates,
      },
      { onConflict: "user_id,card_id" }
    );
    if (upsertError) return NextResponse.json({ error: upsertError.message }, { status: 500 });
    return NextResponse.json({ confidence: newConf });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
