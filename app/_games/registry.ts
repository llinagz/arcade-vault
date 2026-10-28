import { createArkanoid } from "./arkanoid";
import { createAsteroids } from "./asteroids";
import { createTetris } from "./tetris";
import type { GameDefinition } from "./types";

// id de juego -> motor real. Los juegos que no estén aquí usan la simulación.
export const ENGINES: Record<string, GameDefinition> = {
  asteroids: { factory: createAsteroids },
  tetris: { factory: createTetris, showLives: false },
  arkanoid: { factory: createArkanoid },
};
