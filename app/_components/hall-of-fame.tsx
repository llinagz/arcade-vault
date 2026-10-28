"use client";

import { useState } from "react";
import Link from "next/link";
import { LeaderboardNotice } from "@/app/_components/leaderboard-notice";
import { GAMES } from "@/app/_lib/data";
import type { ScoreRow } from "@/app/_lib/types";

type Props = {
  // `null` = no se pudo leer qué juegos son jugables.
  playableIds: string[] | null;
  // Ranking por id de juego jugable; `null` = falló la lectura de ese ranking.
  rankings: Record<string, ScoreRow[] | null>;
};

function PodiumSlot({
  tone,
  rank,
  row,
}: {
  tone: "silver" | "bronze";
  rank: string;
  row: ScoreRow | undefined;
}) {
  return (
    <div className={"podium-slot " + tone + (row ? "" : " is-vacant")}>
      <div className="rank-num">{rank}</div>
      <div className="name">{row ? row.name : "—"}</div>
      {row && (
        <>
          <div className="score">{row.score.toLocaleString("es-ES")}</div>
          <div className="date">{row.date}</div>
        </>
      )}
    </div>
  );
}

export function HallOfFame({ playableIds, rankings }: Props) {
  // `null` = Supabase no responde; se conserva el catálogo completo en ese caso.
  const visibleGames = playableIds
    ? GAMES.filter((g) => playableIds.includes(g.id))
    : GAMES;
  const [tab, setTab] = useState(visibleGames[0]?.id ?? "");

  const isPlayable = playableIds?.includes(tab) ?? false;
  const rows = isPlayable ? rankings[tab] : null;
  const [first, second, third] = rows ?? [];

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel" style={{ fontSize: 10 }}>
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        {visibleGames.map((g) => (
          <button
            key={g.id}
            className={"chip" + (tab === g.id ? " active" : "")}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>

      {playableIds === null || (isPlayable && !rows) ? (
        <div className="hall-table">
          <LeaderboardNotice tone="error" title="RANKING NO DISPONIBLE">
            No se pudo cargar la tabla. Vuelve a intentarlo en unos segundos.
          </LeaderboardNotice>
        </div>
      ) : !isPlayable ? (
        <div className="hall-table">
          <LeaderboardNotice tone="soon" title="PRÓXIMAMENTE">
            Este juego aún no tiene ranking.
          </LeaderboardNotice>
        </div>
      ) : rows && rows.length === 0 ? (
        <div className="hall-table">
          <LeaderboardNotice tone="empty" title="SÉ EL PRIMERO EN LA TABLA">
            Aún no hay puntuaciones. Juega y guarda la tuya.
          </LeaderboardNotice>
        </div>
      ) : (
        <>
          <div className="podium">
            <PodiumSlot tone="silver" rank="02" row={second} />
            <div className="podium-slot gold">
              <div
                className="pixel"
                style={{
                  fontSize: 9,
                  color: "var(--gold)",
                  letterSpacing: "0.18em",
                }}
              >
                CAMPEÓN
              </div>
              <div className="rank-num" style={{ fontSize: 36, marginTop: 4 }}>
                01
              </div>
              <div className="name">{first.name}</div>
              <div className="score" style={{ fontSize: 20 }}>
                {first.score.toLocaleString("es-ES")}
              </div>
              <div className="date">{first.date}</div>
            </div>
            <PodiumSlot tone="bronze" rank="03" row={third} />
          </div>

          <div className="hall-table">
            <div className="th">
              <div>RANGO</div>
              <div>JUGADOR</div>
              <div>PUNTUACIÓN</div>
              <div>FECHA</div>
            </div>
            {rows?.map((r, i) => (
              <div
                key={tab + r.rank}
                className={
                  "tr" +
                  (i === 0
                    ? " top1"
                    : i === 1
                      ? " top2"
                      : i === 2
                        ? " top3"
                        : "")
                }
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
                <div className="pl">{r.name}</div>
                <div className="sc">{r.score.toLocaleString("es-ES")}</div>
                <div className="dt">{r.date}</div>
              </div>
            ))}
          </div>
        </>
      )}

      <div style={{ textAlign: "center", marginTop: 32 }}>
        <Link href="/biblioteca" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
