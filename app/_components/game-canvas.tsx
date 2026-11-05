"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type {
  GameCallbacks,
  GameEngine,
  GameFactory,
  Skin,
} from "@/app/_games/types";

export type GameCanvasHandle = {
  end(): void;
  restart(): void;
};

type GameCanvasProps = {
  factory: GameFactory;
  callbacks: GameCallbacks;
  paused: boolean;
  skin: Skin;
  ref?: Ref<GameCanvasHandle>;
};

// Monta el motor de un juego en un <canvas> de 800×600 (resolución lógica fija,
// escalada por CSS) y lo destruye al desmontar. Debe colocarse dentro de
// `.crt-screen`.
//
// `skin` forma parte de las dependencias del efecto que crea el motor: un
// cambio de skin remonta el motor (y por tanto reinicia la partida en curso),
// porque hoy ninguna factoría admite cambiar la paleta sin recrearse.
export function GameCanvas({
  factory,
  callbacks,
  paused,
  skin,
  ref,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const callbacksRef = useRef(callbacks);

  // El motor se crea una sola vez por `factory`; los callbacks se leen siempre
  // de la última versión sin recrearlo.
  useEffect(() => {
    callbacksRef.current = callbacks;
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = factory(
      canvas,
      {
        onScore: (score) => callbacksRef.current.onScore(score),
        onLives: (lives) => callbacksRef.current.onLives(lives),
        onLevel: (level) => callbacksRef.current.onLevel(level),
        onGameOver: (finalScore) => callbacksRef.current.onGameOver(finalScore),
      },
      skin,
    );
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [factory, skin]);

  useEffect(() => {
    if (paused) engineRef.current?.pause();
    else engineRef.current?.resume();
  }, [paused, factory]);

  useImperativeHandle(
    ref,
    () => ({
      end: () => engineRef.current?.end(),
      restart: () => engineRef.current?.restart(),
    }),
    [],
  );

  return (
    <canvas
      ref={canvasRef}
      className="game-canvas"
      width={800}
      height={600}
      aria-label="Pantalla de juego"
    />
  );
}
