"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type {
  GameCallbacks,
  GameEngine,
  GameFactory,
} from "@/app/_games/types";

export type GameCanvasHandle = {
  end(): void;
  restart(): void;
};

type GameCanvasProps = {
  factory: GameFactory;
  callbacks: GameCallbacks;
  paused: boolean;
  ref?: Ref<GameCanvasHandle>;
};

// Monta el motor de un juego en un <canvas> de 800×600 (resolución lógica fija,
// escalada por CSS) y lo destruye al desmontar. Debe colocarse dentro de
// `.crt-screen`.
export function GameCanvas({
  factory,
  callbacks,
  paused,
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
    const engine = factory(canvas, {
      onScore: (score) => callbacksRef.current.onScore(score),
      onLives: (lives) => callbacksRef.current.onLives(lives),
      onLevel: (level) => callbacksRef.current.onLevel(level),
      onGameOver: (finalScore) => callbacksRef.current.onGameOver(finalScore),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [factory]);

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
