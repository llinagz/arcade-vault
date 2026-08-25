import Link from "next/link";
import { seededScores } from "@/app/_lib/data";

const TICKER_SEED = 4173;
const TOP_SEED = 8821;

export function HomeActivity() {
  const ticker = seededScores(TICKER_SEED, 7);
  const top = seededScores(TOP_SEED, 5);

  return (
    <div className="activity-grid">
      <div className="activity-card">
        <div className="ac-head">
          <div className="ac-title pixel">▸ ÚLTIMAS PUNTUACIONES</div>
        </div>
        <div className="ticker">
          {ticker.map((r, i) => (
            <div key={r.name} className="tick-row" style={{ animationDelay: i * 60 + "ms" }}>
              <span className="tk-p neon-cyan">{r.name}</span>
              <span className="tk-mid">▸ {r.date}</span>
              <span className="tk-s">+{r.score.toLocaleString("es-ES")}</span>
              <span className="tk-t">HACE {(i + 1) * 4} MIN</span>
            </div>
          ))}
        </div>
      </div>

      <div className="activity-card">
        <div className="ac-head">
          <div className="ac-title pixel neon-magenta">▸ TOP JUGADORES · HOY</div>
          <Link href="/salon" className="lb-link">
            VER SALÓN →
          </Link>
        </div>
        <div className="top-list">
          {top.map((r, i) => (
            <div
              key={r.name}
              className={"top-row" + (i === 0 ? " top1" : i === 1 ? " top2" : i === 2 ? " top3" : "")}
            >
              <span className="tp-rk">#{String(r.rank).padStart(2, "0")}</span>
              <span className="tp-bar">
                <span className="tp-fill" style={{ width: 100 - i * 16 + "%" }}></span>
              </span>
              <span className="tp-p">{r.name}</span>
              <span className="tp-s">{r.score.toLocaleString("es-ES")}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
