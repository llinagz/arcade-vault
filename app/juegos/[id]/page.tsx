import Link from "next/link";
import { notFound } from "next/navigation";
import { LeaderboardNotice } from "@/app/_components/leaderboard-notice";
import { GAMES } from "@/app/_lib/data";
import {
  getGameStats,
  getLeaderboard,
  getPlayableGameIds,
} from "@/app/_lib/leaderboard";

export default async function GameDetailPage({
  params,
}: PageProps<"/juegos/[id]">) {
  const { id } = await params;
  const game = GAMES.find((g) => g.id === id);
  if (!game) notFound();

  // `null` = Supabase no responde; no se sabe si el juego es jugable, así que
  // no se bloquea el acceso para no ocultar un juego real por un fallo transitorio.
  const playableIds = await getPlayableGameIds();
  const isPlayable = playableIds?.includes(game.id) ?? false;
  if (playableIds !== null && !isPlayable) notFound();

  const [scores, stats] = isPlayable
    ? await Promise.all([getLeaderboard(game.id, 10), getGameStats(game.id)])
    : [null, null];

  // Los juegos sin ranking real conservan las cifras de data.ts; si la lectura
  // falla se muestra "—" en lugar de cifras inventadas.
  const showsRealStats = playableIds === null || isPlayable;
  const plays = showsRealStats
    ? stats
      ? stats.plays.toLocaleString("es-ES")
      : "—"
    : game.plays;
  const best = showsRealStats
    ? stats
      ? stats.best.toLocaleString("es-ES")
      : "—"
    : game.best.toLocaleString("es-ES");

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover}></div>
        </div>
        <div style={{ marginTop: 20 }} className="detail-info">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">{plays}</div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div
                className="v"
                style={{
                  color: "var(--magenta)",
                  textShadow: "0 0 6px rgba(255,0,110,0.5)",
                }}
              >
                {best}
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div
                className="v"
                style={{
                  color: "var(--yellow)",
                  textShadow: "0 0 6px rgba(245,255,0,0.5)",
                }}
              >
                ★ ★ ★ ☆ ☆
              </div>
            </div>
          </div>
          <div className="detail-actions">
            <Link href={`/juegos/${game.id}/jugar`} className="btn xl pulse">
              ▶ JUGAR AHORA
            </Link>
            <Link href="/biblioteca" className="btn ghost lg">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>

      <aside>
        <div className="leaderboard">
          <h3>MEJORES PUNTUACIONES</h3>
          {playableIds === null || (isPlayable && scores === null) ? (
            <LeaderboardNotice tone="error" title="RANKING NO DISPONIBLE">
              No se pudo cargar la tabla. Vuelve a intentarlo en unos segundos.
            </LeaderboardNotice>
          ) : !isPlayable ? (
            <LeaderboardNotice tone="soon" title="PRÓXIMAMENTE">
              Este juego aún no tiene ranking.
            </LeaderboardNotice>
          ) : scores && scores.length === 0 ? (
            <LeaderboardNotice tone="empty" title="SÉ EL PRIMERO EN LA TABLA">
              Aún no hay puntuaciones. Juega y guarda la tuya.
            </LeaderboardNotice>
          ) : (
            scores?.map((r, i) => (
              <div
                key={r.rank}
                className={
                  "lb-row" +
                  (i === 0
                    ? " top1"
                    : i === 1
                      ? " top2"
                      : i === 2
                        ? " top3"
                        : "")
                }
              >
                <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
                <div className="pl">
                  {r.name}
                  <div
                    style={{
                      fontSize: 10,
                      color: "var(--ink-faint)",
                      letterSpacing: "0.1em",
                    }}
                  >
                    {r.date}
                  </div>
                </div>
                <div className="sc">{r.score.toLocaleString("es-ES")}</div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
