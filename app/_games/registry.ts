import { createArkanoid } from "./arkanoid";
import { createAsteroids } from "./asteroids";
import { createTetris } from "./tetris";
import type { GameDefinition, TouchButton } from "./types";

const LEFT: TouchButton = {
  slot: "left",
  code: "ArrowLeft",
  label: "←",
  ariaLabel: "Izquierda",
};
const RIGHT: TouchButton = {
  slot: "right",
  code: "ArrowRight",
  label: "→",
  ariaLabel: "Derecha",
};

// id de juego -> motor real. Los juegos que no estén aquí usan la simulación.
export const ENGINES: Record<string, GameDefinition> = {
  asteroids: {
    factory: createAsteroids,
    controls: [
      LEFT,
      RIGHT,
      { slot: "up", code: "ArrowUp", label: "↑", ariaLabel: "Empuje" },
      { slot: "a", code: "Space", label: "DISPARO", ariaLabel: "Disparar" },
    ],
  },
  tetris: {
    factory: createTetris,
    showLives: false,
    controls: [
      LEFT,
      RIGHT,
      { slot: "down", code: "ArrowDown", label: "↓", ariaLabel: "Caída suave" },
      { slot: "a", code: "ArrowUp", label: "ROTAR", ariaLabel: "Rotar pieza" },
      { slot: "b", code: "Space", label: "CAÍDA", ariaLabel: "Caída dura" },
    ],
  },
  arkanoid: {
    factory: createArkanoid,
    controls: [LEFT, RIGHT],
  },
};
