import { connection } from "next/server";
import { HallOfFame } from "@/app/_components/hall-of-fame";
import { getLeaderboard, getPlayableGameIds } from "@/app/_lib/leaderboard";

export default async function HallOfFamePage() {
  // El ranking cambia con cada partida: se renderiza por petición, no en el build.
  await connection();

  const playableIds = await getPlayableGameIds();

  const entries = await Promise.all(
    (playableIds ?? []).map(
      async (id) => [id, await getLeaderboard(id, 12)] as const,
    ),
  );

  return (
    <HallOfFame
      playableIds={playableIds}
      rankings={Object.fromEntries(entries)}
    />
  );
}
