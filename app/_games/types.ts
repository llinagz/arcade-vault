export type GameCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void;
};

export type GameEngine = {
  pause(): void;
  resume(): void;
  restart(): void; // nueva partida: score 0, vidas 3, nivel 1
  end(): void; // fin forzado (botón FIN): dispara onGameOver una sola vez
  destroy(): void; // cancela el bucle y retira los listeners
};

export type GameFactory = (
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
) => GameEngine;

export type GameDefinition = {
  factory: GameFactory;
  showLives?: boolean; // por defecto true
};
