import { createClient } from "@/app/_lib/supabase/server";
import type { ScoreRow } from "@/app/_lib/types";

// Fecha y zona fijas: se formatea solo en servidor para que no varíe entre
// servidor y navegador.
const dateFormatter = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

// Todas las lecturas devuelven `null` si Supabase falla (error de la API,
// configuración ausente o red), para que las páginas muestren un estado de
// error en lugar de un 500.

export async function getPlayableGameIds(): Promise<string[] | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("games")
      .select("id")
      .eq("playable", true);

    if (error) throw error;
    return data.map((game) => game.id);
  } catch (error) {
    console.error("[leaderboard] getPlayableGameIds", error);
    return null;
  }
}

export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoreRow[] | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("scores")
      .select("name, score, created_at")
      .eq("game_id", gameId)
      .order("score", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(limit);

    if (error) throw error;
    return data.map((row, index) => ({
      rank: index + 1,
      name: row.name,
      score: row.score,
      date: dateFormatter.format(new Date(row.created_at)),
    }));
  } catch (error) {
    console.error("[leaderboard] getLeaderboard", error);
    return null;
  }
}

export async function getGameStats(
  gameId: string,
): Promise<{ best: number; plays: number } | null> {
  try {
    const supabase = await createClient();
    // Una sola consulta: la fila de mayor puntuación y el recuento total.
    const { data, count, error } = await supabase
      .from("scores")
      .select("score", { count: "exact" })
      .eq("game_id", gameId)
      .order("score", { ascending: false })
      .limit(1);

    if (error) throw error;
    return { best: data[0]?.score ?? 0, plays: count ?? 0 };
  } catch (error) {
    console.error("[leaderboard] getGameStats", error);
    return null;
  }
}
