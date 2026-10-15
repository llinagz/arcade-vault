import { createClient } from "@/app/_lib/supabase/client";

// Inserta una puntuación anónima. La política RLS de `scores` solo admite
// juegos con `playable = true` y los CHECK de la tabla validan nombre y rango.
export async function saveScore(input: {
  gameId: string;
  name: string;
  score: number;
}): Promise<{ ok: boolean }> {
  try {
    const supabase = createClient();
    const { error } = await supabase.from("scores").insert({
      game_id: input.gameId,
      name: input.name.trim().toUpperCase().slice(0, 10),
      score: input.score,
    });

    if (error) throw error;
    return { ok: true };
  } catch (error) {
    console.error("[save-score]", error);
    return { ok: false };
  }
}
