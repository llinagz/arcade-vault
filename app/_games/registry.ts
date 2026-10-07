import { createAsteroids } from "./asteroids";
import type { GameFactory } from "./types";

// id de juego -> motor real. Los juegos que no estén aquí usan la simulación.
export const ENGINES: Record<string, GameFactory> = {
  asteroids: createAsteroids,
};
