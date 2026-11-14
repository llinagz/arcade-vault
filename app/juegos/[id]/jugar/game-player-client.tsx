"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ENGINES } from "@/app/_games/registry";
import { SKINS, type GameDefinition, type Skin } from "@/app/_games/types";
import { saveScore } from "@/app/_lib/save-score";
import { useSession } from "@/app/_components/session-provider";
import { useSkin } from "@/app/_components/skin-provider";
import { TouchPad } from "@/app/_components/touch-pad";
import {
  GameCanvas,
  type GameCanvasHandle,
} from "@/app/_components/game-canvas";
import type { Game } from "@/app/_lib/types";

const SKIN_LABELS: Record<Skin, string> = {
  neon: "NEÓN",
  retro: "RETRO",
  clasico: "CLÁSICO",
};

export function GamePlayerClient({ game }: { game: Game }) {
  // Motor real del juego, si lo tiene; si no, se conserva la simulación.
  const def = ENGINES[game.id] as GameDefinition | undefined;
  const factory = def?.factory;
  const showLives = def?.showLives ?? true;
  const router = useRouter();
  const { user } = useSession();
  const { skin, setSkin } = useSkin();
  const canvasRef = useRef<GameCanvasHandle>(null);

  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [engineLevel, setEngineLevel] = useState(1);
  const level = factory ? engineLevel : Math.floor(score / 2500) + 1;
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [name, setName] = useState(user ? user.name : "INVITADO");
  const [saveState, setSaveState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  // Cuenta las partidas: un guardado en curso no debe pisar el estado de otra.
  const runRef = useRef(0);

  useEffect(() => {
    // Reset the editable name whenever the session user resolves/changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(user ? user.name : "INVITADO");
  }, [user]);

  useEffect(() => {
    if (factory || over || paused) return;
    const t = setInterval(
      () => setScore((s) => s + Math.floor(10 + Math.random() * 90)),
      220,
    );
    return () => clearInterval(t);
  }, [factory, over, paused]);

  // Con motor real: P y Esc alternan la pausa, y ocultar la pestaña pausa la partida.
  useEffect(() => {
    if (!factory || over) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code !== "KeyP" && e.code !== "Escape") return;
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.isContentEditable)
      )
        return;
      setPaused((p) => !p);
    };
    const onVisibility = () => {
      if (document.hidden) setPaused(true);
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [factory, over]);

  const endGame = () => {
    if (factory)
      canvasRef.current?.end(); // el motor avisa por onGameOver
    else setOver(true);
  };
  const restart = () => {
    canvasRef.current?.restart();
    setScore(0);
    if (showLives) setLives(3);
    setEngineLevel(1);
    setPaused(false);
    setOver(false);
    runRef.current += 1;
    setSaveState("idle");
  };

  const handleSave = async () => {
    if (!name.trim() || saveState === "saving") return;
    const run = runRef.current;
    setSaveState("saving");
    const { ok } = await saveScore({ gameId: game.id, name, score });
    if (run !== runRef.current) return;
    setSaveState(ok ? "saved" : "error");
  };

  // Se renderiza dos veces: en el HUD (escritorio) y bajo el pad (táctil);
  // el CSS muestra solo una según `pointer: coarse`.
  const skinPicker = (className: string) => (
    <div className={`hud-actions skin-picker ${className}`}>
      {SKINS.map((s) => (
        <button
          key={s}
          className={`btn${s === skin ? "" : " ghost"}`}
          aria-pressed={s === skin}
          onClick={() => setSkin(s)}
        >
          {SKIN_LABELS[s]}
        </button>
      ))}
    </div>
  );

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div className="hud-stats">
          <div className="hud-stat player-name">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          {showLives && (
            <div className="hud-stat lives">
              <div className="l">Vidas</div>
              <div className="v">{"♥ ".repeat(lives).trim() || "—"}</div>
            </div>
          )}
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button
            className="btn yellow"
            onClick={(e) => {
              setPaused((p) => !p);
              // Sin foco, Espacio dispara en lugar de volver a pulsar el botón
              if (factory) e.currentTarget.blur();
            }}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button className="btn magenta" onClick={endGame}>
            FIN
          </button>
          <button
            className="btn ghost"
            onClick={() => router.push(`/juegos/${game.id}`)}
          >
            SALIR
          </button>
        </div>
        {factory && skinPicker("skin-picker-hud")}
      </div>

      <div className="crt">
        <div className="crt-screen">
          {factory ? (
            <GameCanvas
              ref={canvasRef}
              factory={factory}
              paused={paused}
              skin={skin}
              callbacks={{
                onScore: setScore,
                onLives: setLives,
                onLevel: setEngineLevel,
                onGameOver: (finalScore) => {
                  setScore(finalScore);
                  setOver(true);
                },
              }}
            />
          ) : (
            <div className="game-arena">
              <div className="grid-floor"></div>
              <div className="enemy e1"></div>
              <div className="enemy e2"></div>
              <div className="enemy e3"></div>
              <div className="player-ship"></div>
            </div>
          )}
          {paused && (
            <div
              className="crt-content"
              style={{ background: "rgba(0,0,0,0.6)", zIndex: 5 }}
            >
              <div>
                <div className="pixel neon-yellow" style={{ fontSize: 22 }}>
                  EN PAUSA
                </div>
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    color: "var(--ink-dim)",
                    marginTop: 10,
                    letterSpacing: "0.16em",
                  }}
                >
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>
      {def && <TouchPad controls={def.controls} disabled={paused || over} />}
      {factory && skinPicker("skin-picker-mobile")}

      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {!factory ? (
              <div className="test-notice">
                PARTIDA DE PRUEBA · NO SE GUARDA
              </div>
            ) : saveState === "saved" ? (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            ) : (
              <>
                <div className="input-row">
                  <input
                    value={name}
                    onChange={(e) =>
                      setName(e.target.value.toUpperCase().slice(0, 10))
                    }
                    placeholder="TUS INICIALES"
                    disabled={saveState === "saving"}
                  />
                  <button
                    className="btn yellow"
                    onClick={handleSave}
                    disabled={!name.trim() || saveState === "saving"}
                  >
                    {saveState === "saving"
                      ? "GUARDANDO…"
                      : "GUARDAR PUNTUACIÓN"}
                  </button>
                </div>
                {saveState === "error" && (
                  <div className="save-error" role="alert">
                    NO SE PUDO GUARDAR LA PUNTUACIÓN. REVISA LA CONEXIÓN Y
                    REINTÉNTALO.
                  </div>
                )}
              </>
            )}
            <div className="actions">
              <button className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <button
                className="btn magenta"
                onClick={() => router.push("/biblioteca")}
              >
                VOLVER AL VAULT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
