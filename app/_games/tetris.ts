// Motor de Tetris: tablero 10×20, bolsa de 7 piezas, rotación simple en 4
// estados. references/started-games/03-tetris no contiene código de
// referencia; las reglas están definidas en specs/07-tetris-juego-real.md.

import {
  DEFAULT_SKIN,
  type GameCallbacks,
  type GameEngine,
  type Skin,
} from "./types";

export const BOARD_COLS = 10;
export const BOARD_ROWS = 20;
export const CELL = 24;

export type PieceType = "I" | "O" | "T" | "S" | "Z" | "J" | "L";

const PIECE_TYPES: readonly PieceType[] = ["I", "O", "T", "S", "Z", "J", "L"];

type Cell = readonly [col: number, row: number]; // dentro de una caja 4×4

// Formas por pieza y estado de rotación (0°, 90°, 180°, 270°), caja 4×4.
const SHAPES: Record<PieceType, readonly (readonly Cell[])[]> = {
  I: [
    [
      [0, 1],
      [1, 1],
      [2, 1],
      [3, 1],
    ],
    [
      [2, 0],
      [2, 1],
      [2, 2],
      [2, 3],
    ],
    [
      [0, 2],
      [1, 2],
      [2, 2],
      [3, 2],
    ],
    [
      [1, 0],
      [1, 1],
      [1, 2],
      [1, 3],
    ],
  ],
  O: [
    [
      [1, 0],
      [2, 0],
      [1, 1],
      [2, 1],
    ],
    [
      [1, 0],
      [2, 0],
      [1, 1],
      [2, 1],
    ],
    [
      [1, 0],
      [2, 0],
      [1, 1],
      [2, 1],
    ],
    [
      [1, 0],
      [2, 0],
      [1, 1],
      [2, 1],
    ],
  ],
  T: [
    [
      [1, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
    [
      [1, 0],
      [1, 1],
      [2, 1],
      [1, 2],
    ],
    [
      [0, 1],
      [1, 1],
      [2, 1],
      [1, 2],
    ],
    [
      [1, 0],
      [0, 1],
      [1, 1],
      [1, 2],
    ],
  ],
  S: [
    [
      [1, 0],
      [2, 0],
      [0, 1],
      [1, 1],
    ],
    [
      [1, 0],
      [1, 1],
      [2, 1],
      [2, 2],
    ],
    [
      [1, 1],
      [2, 1],
      [0, 2],
      [1, 2],
    ],
    [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 2],
    ],
  ],
  Z: [
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [2, 1],
    ],
    [
      [2, 0],
      [1, 1],
      [2, 1],
      [1, 2],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 2],
      [2, 2],
    ],
    [
      [1, 0],
      [0, 1],
      [1, 1],
      [0, 2],
    ],
  ],
  J: [
    [
      [0, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
    [
      [1, 0],
      [2, 0],
      [1, 1],
      [1, 2],
    ],
    [
      [0, 1],
      [1, 1],
      [2, 1],
      [2, 2],
    ],
    [
      [1, 0],
      [1, 1],
      [0, 2],
      [1, 2],
    ],
  ],
  L: [
    [
      [2, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
    [
      [1, 0],
      [1, 1],
      [1, 2],
      [2, 2],
    ],
    [
      [0, 1],
      [1, 1],
      [2, 1],
      [0, 2],
    ],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [1, 2],
    ],
  ],
};

// Paleta de dibujo por skin. `clasico` reproduce los colores originales del
// motor sin cambios; `neon` reutiliza las variables neón de app/globals.css
// (más tres tonos vivos adicionales para completar las 7 piezas); `retro`
// deriva todo de un único fósforo verde CRT en 2-3 intensidades.
export type TetrisPalette = {
  pieces: Record<PieceType, string>;
  board: string; // borde del tablero y del panel SIGUIENTE
  grid: string; // borde de cada celda ocupada
  text: string; // etiqueta "SIGUIENTE"
  background: string;
};

export const PALETTES: Record<Skin, TetrisPalette> = {
  clasico: {
    pieces: {
      I: "#2dd4ff",
      O: "#ffe14d",
      T: "#c266ff",
      S: "#3ef08a",
      Z: "#ff4d6d",
      J: "#4d7bff",
      L: "#ff9a3d",
    },
    board: "rgba(255,255,255,0.4)",
    grid: "rgba(255,255,255,0.25)",
    text: "#fff",
    background: "#000",
  },
  neon: {
    pieces: {
      I: "#00f5ff", // --cyan
      O: "#f5ff00", // --yellow
      T: "#ff006e", // --magenta
      S: "#00ff88", // --green
      Z: "#ff2d6b", // tono vivo adicional (familia magenta)
      J: "#2d6bff", // tono vivo adicional (familia cian/azul)
      L: "#ff9a00", // tono vivo adicional (familia ámbar)
    },
    board: "rgba(0,245,255,0.5)",
    grid: "rgba(0,245,255,0.3)",
    text: "#00f5ff",
    background: "#0a0a0f",
  },
  retro: {
    pieces: {
      I: "#33ff66",
      O: "#33ff66",
      T: "#1a8f3c",
      S: "#33ff66",
      Z: "#1a8f3c",
      J: "#33ff66",
      L: "#1a8f3c",
    },
    board: "rgba(51,255,102,0.5)",
    grid: "rgba(51,255,102,0.3)",
    text: "#33ff66",
    background: "#000",
  },
};

export type Board = (PieceType | null)[][]; // [fila][columna]; fila 0 = arriba

export type Origin = { col: number; row: number };

export function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_ROWS }, () =>
    Array<PieceType | null>(BOARD_COLS).fill(null),
  );
}

// Columna centrada para la caja 4×4; todas las piezas aparecen en la misma
// fila, con sus celdas internas ya desplazadas en SHAPES.
export function spawnOrigin(): Origin {
  return { col: 3, row: 0 };
}

export function pieceCells(type: PieceType, rotation: number): readonly Cell[] {
  return SHAPES[type][((rotation % 4) + 4) % 4];
}

export function canPlace(
  board: Board,
  type: PieceType,
  rotation: number,
  origin: Origin,
): boolean {
  for (const [dc, dr] of pieceCells(type, rotation)) {
    const col = origin.col + dc;
    const row = origin.row + dr;
    if (col < 0 || col >= BOARD_COLS || row >= BOARD_ROWS) return false;
    if (row < 0) continue; // por encima del tablero visible: nunca choca
    if (board[row][col] !== null) return false;
  }
  return true;
}

export function lockPiece(
  board: Board,
  type: PieceType,
  rotation: number,
  origin: Origin,
): Board {
  const next = board.map((row) => [...row]);
  for (const [dc, dr] of pieceCells(type, rotation)) {
    const col = origin.col + dc;
    const row = origin.row + dr;
    if (row >= 0 && row < BOARD_ROWS && col >= 0 && col < BOARD_COLS) {
      next[row][col] = type;
    }
  }
  return next;
}

export function clearLines(board: Board): {
  board: Board;
  linesCleared: number;
} {
  const remaining = board.filter((row) => row.some((cell) => cell === null));
  const linesCleared = BOARD_ROWS - remaining.length;
  const emptyRows = Array.from({ length: linesCleared }, () =>
    Array<PieceType | null>(BOARD_COLS).fill(null),
  );
  return { board: [...emptyRows, ...remaining], linesCleared };
}

// Bolsa de 7 piezas (7-bag): cada bolsa contiene las 7 formas exactamente una
// vez, en orden aleatorio (Fisher-Yates).
export function createBag(): PieceType[] {
  const bag = [...PIECE_TYPES];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

// Intervalo de gravedad por nivel (ms): nivel 1 → 1000 ms, tope mínimo 100 ms.
export function gravityIntervalMs(level: number): number {
  return Math.max(100, 1000 - (level - 1) * 75);
}

const LINE_SCORE = [0, 100, 300, 500, 800] as const;

// Puntos por limpiar `linesCleared` líneas a la vez, multiplicados por `level`.
export function lineScore(linesCleared: number, level: number): number {
  return (LINE_SCORE[linesCleared] ?? 0) * level;
}

// Nivel según las líneas totales acumuladas en la partida (sube cada 10).
export function levelForLines(totalLines: number): number {
  return Math.floor(totalLines / 10) + 1;
}

// Temporización de movimiento lateral mantenido (DAS: retardo inicial; ARR:
// repetición posterior) y puntos por celda de caída suave/dura.
export const DAS_MS = 170;
export const ARR_MS = 50;
export const SOFT_DROP_POINTS_PER_CELL = 1;
export const HARD_DROP_POINTS_PER_CELL = 2;

// Intervalo de gravedad mientras se mantiene ↓ (caída suave): sustituye al
// intervalo por nivel mientras la tecla está pulsada.
const SOFT_DROP_INTERVAL_MS = 50;

const W = 800;
const H = 600;
const BOARD_X = 220;
const BOARD_Y = (H - BOARD_ROWS * CELL) / 2;
const PANEL_X = BOARD_X + BOARD_COLS * CELL + 40;
const PANEL_Y = BOARD_Y;

// ── Motor ─────────────────────────────────────────────────────────────────────
type EngineState = "playing" | "gameover";
type Keys = Record<string, boolean | undefined>;

const CAPTURED_KEYS = [
  "ArrowLeft",
  "ArrowRight",
  "ArrowDown",
  "ArrowUp",
  "Space",
];

const isTextTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable);

export function createTetris(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
  skin: Skin,
): GameEngine {
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Tetris: no se pudo obtener el contexto 2D del canvas.");
  }
  const ctx: CanvasRenderingContext2D = context;
  const palette = PALETTES[skin] ?? PALETTES[DEFAULT_SKIN];

  // ── Estado del juego ────────────────────────────────────────────────────────
  let board: Board = createEmptyBoard();
  let queue: PieceType[] = [];
  let currentType: PieceType = "I";
  let rotation = 0;
  let origin: Origin = spawnOrigin();
  let score = 0;
  let level = 1;
  let totalLines = 0;
  let state: EngineState = "playing";

  let paused = false;
  let destroyed = false;
  let gameOverFired = false;
  let rafId = 0;
  let lastTime: number | null = null;

  let gravityAcc = 0;
  let moveDir: -1 | 0 | 1 = 0;
  let dasTimer = 0;
  let dasTriggered = false;

  // ── Input ───────────────────────────────────────────────────────────────────
  const keys: Keys = {};
  const justPressed: Keys = {};

  function pressed(code: string) {
    const val = justPressed[code];
    justPressed[code] = false;
    return !!val;
  }

  function clearKeys() {
    for (const code of Object.keys(keys)) keys[code] = false;
    for (const code of Object.keys(justPressed)) justPressed[code] = false;
    moveDir = 0;
    dasTimer = 0;
    dasTriggered = false;
  }

  // Solo se capturan teclas mientras se juega: en pausa, tras el fin o con el
  // foco en un campo de texto, el navegador las gestiona con normalidad.
  const capturing = (e: KeyboardEvent) =>
    !paused && state !== "gameover" && !isTextTarget(e.target);

  function onKeyDown(e: KeyboardEvent) {
    if (!capturing(e)) return;
    if (CAPTURED_KEYS.includes(e.code)) e.preventDefault();
    if (!keys[e.code]) justPressed[e.code] = true;
    keys[e.code] = true;
  }

  function onKeyUp(e: KeyboardEvent) {
    keys[e.code] = false;
    if (capturing(e) && CAPTURED_KEYS.includes(e.code)) e.preventDefault();
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  // ── Callbacks (solo cuando el valor cambia) ─────────────────────────────────
  let emittedScore = score;
  let emittedLevel = level;

  function setScore(value: number) {
    score = value;
    if (score === emittedScore) return;
    emittedScore = score;
    callbacks.onScore(score);
  }

  function setLevel(value: number) {
    level = value;
    if (level === emittedLevel) return;
    emittedLevel = level;
    callbacks.onLevel(level);
  }

  function fireGameOver() {
    if (gameOverFired) return;
    gameOverFired = true;
    callbacks.onGameOver(score);
  }

  // ── Lógica ──────────────────────────────────────────────────────────────────
  function nextPieceType(): PieceType {
    if (queue.length === 0) queue.push(...createBag());
    const type = queue.shift()!;
    if (queue.length === 0) queue.push(...createBag());
    return type;
  }

  // Coloca la siguiente pieza de la bolsa; si no cabe, termina la partida.
  function spawnPiece() {
    const type = nextPieceType();
    const start = spawnOrigin();
    if (!canPlace(board, type, 0, start)) {
      state = "gameover";
      fireGameOver();
      return;
    }
    currentType = type;
    rotation = 0;
    origin = start;
    gravityAcc = 0;
  }

  function initGame() {
    board = createEmptyBoard();
    queue = [];
    score = 0;
    level = 1;
    totalLines = 0;
    state = "playing";
    gameOverFired = false;
    gravityAcc = 0;
    moveDir = 0;
    dasTimer = 0;
    dasTriggered = false;
    spawnPiece();

    // Inicializa el HUD de la plataforma aunque los valores no hayan cambiado
    emittedScore = score;
    emittedLevel = level;
    callbacks.onScore(score);
    callbacks.onLevel(level);
  }

  function tryMove(dc: number, dr: number): boolean {
    const candidate: Origin = { col: origin.col + dc, row: origin.row + dr };
    if (!canPlace(board, currentType, rotation, candidate)) return false;
    origin = candidate;
    return true;
  }

  function tryRotate() {
    const nextRotation = (rotation + 1) % 4;
    for (const dcol of [0, -1, 1]) {
      const candidate: Origin = { col: origin.col + dcol, row: origin.row };
      if (canPlace(board, currentType, nextRotation, candidate)) {
        rotation = nextRotation;
        origin = candidate;
        return;
      }
    }
  }

  // Fija la pieza activa, limpia líneas, puntúa y avanza de nivel; después
  // reparte la siguiente pieza (o termina la partida si no cabe).
  function lockAndAdvance() {
    board = lockPiece(board, currentType, rotation, origin);
    const cleared = clearLines(board);
    board = cleared.board;
    if (cleared.linesCleared > 0) {
      setScore(score + lineScore(cleared.linesCleared, level));
      totalLines += cleared.linesCleared;
      const newLevel = levelForLines(totalLines);
      if (newLevel !== level) setLevel(newLevel);
    }
    spawnPiece();
  }

  function hardDrop() {
    let distance = 0;
    while (
      canPlace(board, currentType, rotation, {
        col: origin.col,
        row: origin.row + 1,
      })
    ) {
      origin = { col: origin.col, row: origin.row + 1 };
      distance++;
    }
    if (distance > 0) setScore(score + distance * HARD_DROP_POINTS_PER_CELL);
    lockAndAdvance();
  }

  function updateHorizontalMovement(dtMs: number) {
    const left = !!keys["ArrowLeft"];
    const right = !!keys["ArrowRight"];
    const dir: -1 | 0 | 1 = left && !right ? -1 : right && !left ? 1 : 0;

    if (dir !== moveDir) {
      moveDir = dir;
      dasTimer = 0;
      dasTriggered = false;
      if (dir !== 0) tryMove(dir, 0);
      return;
    }
    if (dir === 0) return;

    dasTimer += dtMs;
    if (!dasTriggered) {
      if (dasTimer >= DAS_MS) {
        dasTriggered = true;
        dasTimer -= DAS_MS;
      }
      return;
    }
    while (dasTimer >= ARR_MS) {
      tryMove(dir, 0);
      dasTimer -= ARR_MS;
    }
  }

  function update(dt: number) {
    if (state === "gameover") return;

    updateHorizontalMovement(dt * 1000);

    if (pressed("ArrowUp")) tryRotate();
    if (pressed("Space")) {
      hardDrop();
      return;
    }

    const softDropping = !!keys["ArrowDown"];
    const interval = softDropping
      ? SOFT_DROP_INTERVAL_MS
      : gravityIntervalMs(level);
    gravityAcc += dt * 1000;
    if (gravityAcc < interval) return;
    gravityAcc -= interval;

    if (tryMove(0, 1)) {
      if (softDropping) setScore(score + SOFT_DROP_POINTS_PER_CELL);
    } else {
      lockAndAdvance();
    }
  }

  // ── Draw ────────────────────────────────────────────────────────────────────
  // Sin HUD de puntuación/nivel ni GAME OVER: eso lo pinta la plataforma. Solo
  // se dibuja el tablero, la pieza activa y el panel SIGUIENTE.
  function drawCell(x: number, y: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1, y + 1, CELL - 2, CELL - 2);
  }

  function drawBoard() {
    ctx.strokeStyle = palette.board;
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD_X, BOARD_Y, BOARD_COLS * CELL, BOARD_ROWS * CELL);

    for (let row = 0; row < BOARD_ROWS; row++) {
      for (let col = 0; col < BOARD_COLS; col++) {
        const cell = board[row][col];
        if (!cell) continue;
        drawCell(
          BOARD_X + col * CELL,
          BOARD_Y + row * CELL,
          palette.pieces[cell],
        );
      }
    }

    if (state === "playing") {
      for (const [dc, dr] of pieceCells(currentType, rotation)) {
        const row = origin.row + dr;
        if (row < 0) continue;
        const col = origin.col + dc;
        drawCell(
          BOARD_X + col * CELL,
          BOARD_Y + row * CELL,
          palette.pieces[currentType],
        );
      }
    }
  }

  function drawNextPanel() {
    const next = queue[0];
    ctx.fillStyle = palette.text;
    ctx.font = "13px monospace";
    ctx.textAlign = "left";
    ctx.fillText("SIGUIENTE", PANEL_X, PANEL_Y - 10);

    const boxSize = 4 * CELL * 0.7;
    ctx.strokeStyle = palette.board;
    ctx.lineWidth = 2;
    ctx.strokeRect(PANEL_X, PANEL_Y, boxSize, boxSize);

    if (!next) return;
    const miniCell = (boxSize / 4) | 0;
    for (const [dc, dr] of pieceCells(next, 0)) {
      drawCell(
        PANEL_X + dc * miniCell,
        PANEL_Y + dr * miniCell,
        palette.pieces[next],
      );
    }
  }

  function draw() {
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, W, H);
    drawBoard();
    drawNextPanel();
  }

  // ── Bucle principal ──────────────────────────────────────────────────────────
  function loop(ts: number) {
    if (destroyed) return;
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;
    if (!paused) update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  initGame();
  rafId = requestAnimationFrame(loop);

  // ── API pública ─────────────────────────────────────────────────────────────
  return {
    pause() {
      if (destroyed || paused) return;
      paused = true;
      clearKeys();
    },
    resume() {
      if (destroyed || !paused) return;
      paused = false;
      clearKeys();
      lastTime = null; // evita un salto de dt tras la pausa
    },
    restart() {
      if (destroyed) return;
      paused = false;
      clearKeys();
      lastTime = null;
      initGame();
    },
    end() {
      if (destroyed || state === "gameover") return;
      state = "gameover";
      clearKeys();
      fireGameOver();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
