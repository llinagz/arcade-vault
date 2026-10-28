import { notFound } from "next/navigation";
import { GAMES } from "@/app/_lib/data";
import { getPlayableGameIds } from "@/app/_lib/leaderboard";
import { GamePlayerClient } from "./game-player-client";

export default async function GamePlayerPage({
  params,
}: PageProps<"/juegos/[id]/jugar">) {
  const { id } = await params;
  const game = GAMES.find((g) => g.id === id);
  if (!game) notFound();

  // `null` = Supabase no responde; no se bloquea el acceso por un fallo transitorio.
  const playableIds = await getPlayableGameIds();
  const isPlayable = playableIds?.includes(game.id) ?? false;
  if (playableIds !== null && !isPlayable) notFound();

  return <GamePlayerClient game={game} />;
}
