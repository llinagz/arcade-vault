import { GAMES } from "@/app/_lib/data";
import { getPlayableGameIds } from "@/app/_lib/leaderboard";
import { BibliotecaClient } from "./biblioteca-client";

export default async function BibliotecaPage() {
  // `null` = Supabase no responde; se conserva el catálogo completo en ese caso.
  const playableIds = await getPlayableGameIds();
  const games = playableIds
    ? GAMES.filter((g) => playableIds.includes(g.id))
    : GAMES;

  return <BibliotecaClient games={games} />;
}
