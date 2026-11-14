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

export type Skin = "neon" | "retro" | "clasico";
export const SKINS: Skin[] = ["neon", "retro", "clasico"];
export const DEFAULT_SKIN: Skin = "clasico";

export type GameFactory = (
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
  skin: Skin,
) => GameEngine;

// Posición de un botón en el pad táctil: cruz (up/down/left/right) o acción (a/b).
export type TouchSlot = "up" | "down" | "left" | "right" | "a" | "b";

export type TouchButton = {
  slot: TouchSlot; // posición en el pad
  code: string; // KeyboardEvent.code que se despacha: "ArrowLeft", "Space"…
  label: string; // texto visible: "←", "DISPARO"
  ariaLabel: string; // nombre accesible: "Izquierda", "Disparar"
};

export type GameDefinition = {
  factory: GameFactory;
  showLives?: boolean; // por defecto true
  controls: TouchButton[]; // pad táctil del juego (obligatorio)
};
