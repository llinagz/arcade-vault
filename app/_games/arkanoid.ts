// Port a TypeScript de references/started-games/04-arkanoid/game.js y levels.js.
// Mismo orden y nombres que el original para poder compararlos 1:1.

import type { GameCallbacks, GameEngine, Skin } from "./types";

const W = 800;
const H = 600;

const PADDLE_SPEED = 400;
const BLOCK_COLS = 10;
const BLOCK_ROWS = 6;
const BLOCK_W = 64;
const BLOCK_H = 24;
const BLOCK_COLORS = ["red", "yellow", "cyan", "magenta", "hotpink", "green"];
const BLOCKS_ORIGIN_X = (W - BLOCK_COLS * BLOCK_W) / 2;
const BLOCKS_ORIGIN_Y = 80;
const BASE_BALL_VX = 200;
const BASE_BALL_VY = -300;
const PADDLE_W = 81;
const PADDLE_H = 14;
const PADDLE_Y = 560;
const BALL_SIZE = 16;
const EXPLOSION_DURATION = 250; // ms

// ── Niveles ───────────────────────────────────────────────────────────────────
type BlockSpec = { col: number; row: number; color: string };
type ArkanoidLevel = { speedMultiplier: number; blocks: BlockSpec[] };

const LEVELS: ArkanoidLevel[] = (() => {
  const rowColors1 = BLOCK_COLORS;
  const rowColors2 = ["gray", "cyan", "hotpink", "yellow", "magenta", "green"];
  const rowColors4 = ["cyan", "magenta", "green", "yellow", "hotpink", "red"];

  const l1: BlockSpec[] = [];
  for (let row = 0; row < BLOCK_ROWS; row++)
    for (let col = 0; col < BLOCK_COLS; col++)
      l1.push({ col, row, color: rowColors1[row] });

  const l2: BlockSpec[] = [];
  const pyStart = [4, 3, 2, 1, 0, 0];
  const pyEnd = [5, 6, 7, 8, 9, 9];
  for (let row = 0; row < BLOCK_ROWS; row++)
    for (let col = pyStart[row]; col <= pyEnd[row]; col++)
      l2.push({ col, row, color: rowColors2[row] });

  const l3: BlockSpec[] = [];
  for (let row = 0; row < BLOCK_ROWS; row++)
    for (let col = 0; col < BLOCK_COLS; col++)
      if ((col + row) % 2 === 0)
        l3.push({ col, row, color: row < 3 ? "yellow" : "magenta" });

  const gaps4 = [
    [2, 5, 8],
    [0, 4, 7, 9],
    [1, 3, 6],
    [2, 5, 8, 9],
    [0, 4, 7],
    [1, 3, 6, 9],
  ];
  const l4: BlockSpec[] = [];
  for (let row = 0; row < BLOCK_ROWS; row++)
    for (let col = 0; col < BLOCK_COLS; col++)
      if (!gaps4[row].includes(col))
        l4.push({ col, row, color: rowColors4[row] });

  const l5: BlockSpec[] = [];
  for (let row = 0; row < BLOCK_ROWS; row++)
    for (let col = 0; col < BLOCK_COLS; col++) {
      const isFrame = col === 0 || col === 9 || row === 0 || row === 5;
      const isCross = col === 4 || row === 2;
      if (isFrame || isCross)
        l5.push({
          col,
          row,
          color: isCross && !isFrame ? "hotpink" : "cyan",
        });
    }

  return [
    { speedMultiplier: 1.0, blocks: l1 },
    { speedMultiplier: 1.1, blocks: l2 },
    { speedMultiplier: 1.21, blocks: l3 },
    { speedMultiplier: 1.33, blocks: l4 },
    { speedMultiplier: 1.46, blocks: l5 },
  ];
})();

// ── Utils ─────────────────────────────────────────────────────────────────────
type AABB = { x: number; y: number; w: number; h: number };

const collideAABB = (a: AABB, b: AABB) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ── Dibujo (formas y gradientes de Canvas 2D, sin spritesheet) ────────────────
const BLOCK_SHADES: Record<string, [string, string]> = {
  red: ["#ff6b6b", "#b71c1c"],
  yellow: ["#fff176", "#b8860b"],
  cyan: ["#80f0ff", "#0097a7"],
  magenta: ["#ff7aff", "#9c1d9c"],
  hotpink: ["#ffa6d9", "#c2185b"],
  green: ["#8bffa0", "#2e7d32"],
  gray: ["#d9d9d9", "#616161"],
};

type Block = AABB & { color: string; alive: boolean };
type Explosion = AABB & { color: string; elapsed: number };
type Ball = AABB & { vx: number; vy: number };

function drawBlock(ctx: CanvasRenderingContext2D, block: Block) {
  const [light, dark] = BLOCK_SHADES[block.color] ?? ["#ffffff", "#888888"];
  const gradient = ctx.createLinearGradient(
    block.x,
    block.y,
    block.x,
    block.y + block.h,
  );
  gradient.addColorStop(0, light);
  gradient.addColorStop(1, dark);
  ctx.fillStyle = gradient;
  ctx.fillRect(block.x, block.y, block.w, block.h);
  ctx.strokeStyle = "rgba(0,0,0,0.4)";
  ctx.lineWidth = 1;
  ctx.strokeRect(block.x + 0.5, block.y + 0.5, block.w - 1, block.h - 1);
}

function drawExplosion(ctx: CanvasRenderingContext2D, exp: Explosion) {
  const t = exp.elapsed / EXPLOSION_DURATION;
  const alpha = Math.max(1 - t, 0);
  const scale = 1 + t * 0.6;
  const cx = exp.x + exp.w / 2;
  const cy = exp.y + exp.h / 2;
  const w = exp.w * scale;
  const h = exp.h * scale;
  const [light] = BLOCK_SHADES[exp.color] ?? ["#ffffff"];
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = light;
  ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
  ctx.restore();
}

function drawPaddle(ctx: CanvasRenderingContext2D, paddle: AABB) {
  const gradient = ctx.createLinearGradient(
    paddle.x,
    paddle.y,
    paddle.x,
    paddle.y + paddle.h,
  );
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(1, "#9aa5b1");
  ctx.fillStyle = gradient;
  ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
}

function drawBall(ctx: CanvasRenderingContext2D, ball: Ball) {
  const cx = ball.x + ball.w / 2;
  const cy = ball.y + ball.h / 2;
  const r = ball.w / 2;
  const gradient = ctx.createRadialGradient(
    cx - r * 0.3,
    cy - r * 0.3,
    r * 0.1,
    cx,
    cy,
    r,
  );
  gradient.addColorStop(0, "#ffffff");
  gradient.addColorStop(1, "#c6ccd4");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

// ── Motor ─────────────────────────────────────────────────────────────────────
type GameState = "playing" | "gameover";

const CAPTURED_KEYS = ["ArrowLeft", "ArrowRight"];

const isTextTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable);

export function createArkanoid(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
  // `skin` solo se acepta aquí por consistencia de firma con `GameFactory`
  // (app/_games/types.ts); Arkanoid aún no tiene `PALETTES` propio (pendiente
  // de una invocación futura de skin-designer, ver references/game-with-themes.md).
  _skin: Skin,
): GameEngine {
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Arkanoid: no se pudo obtener el contexto 2D del canvas.");
  }
  const ctx: CanvasRenderingContext2D = context;

  // ── Estado del juego ────────────────────────────────────────────────────────
  let paddle: AABB = { x: 0, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H };
  let ball: Ball = { x: 0, y: 0, w: BALL_SIZE, h: BALL_SIZE, vx: 0, vy: 0 };
  let blocks: Block[] = [];
  let explosions: Explosion[] = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let gameState: GameState = "playing";

  let paused = false;
  let destroyed = false;
  let gameOverFired = false;
  let rafId = 0;
  let lastTime: number | null = null;

  // ── Input ───────────────────────────────────────────────────────────────────
  const keys: Record<string, boolean | undefined> = {};

  function clearKeys() {
    for (const code of Object.keys(keys)) keys[code] = false;
  }

  // Solo se capturan teclas mientras se juega: en pausa, tras el fin o con el
  // foco en un campo de texto, el navegador las gestiona con normalidad.
  const capturing = (e: KeyboardEvent) =>
    !paused && gameState !== "gameover" && !isTextTarget(e.target);

  function onKeyDown(e: KeyboardEvent) {
    if (!capturing(e)) return;
    if (CAPTURED_KEYS.includes(e.key)) {
      e.preventDefault();
      keys[e.key] = true;
    }
  }

  function onKeyUp(e: KeyboardEvent) {
    if (CAPTURED_KEYS.includes(e.key)) {
      keys[e.key] = false;
      if (capturing(e)) e.preventDefault();
    }
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  // ── Callbacks (solo cuando el valor cambia) ─────────────────────────────────
  let emittedScore = score;
  let emittedLives = lives;
  let emittedLevel = level;

  function setScore(value: number) {
    score = value;
    if (score === emittedScore) return;
    emittedScore = score;
    callbacks.onScore(score);
  }

  function setLives(value: number) {
    lives = value;
    if (lives === emittedLives) return;
    emittedLives = lives;
    callbacks.onLives(lives);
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
  function blocksForLevel(n: number): Block[] {
    return LEVELS[n - 1].blocks.map((b) => ({
      x: BLOCKS_ORIGIN_X + b.col * BLOCK_W,
      y: BLOCKS_ORIGIN_Y + b.row * BLOCK_H,
      w: BLOCK_W,
      h: BLOCK_H,
      color: b.color,
      alive: true,
    }));
  }

  function ballForLevel(n: number): Ball {
    const speed = LEVELS[n - 1].speedMultiplier;
    return {
      x: paddle.x + (paddle.w - BALL_SIZE) / 2,
      y: paddle.y - BALL_SIZE,
      w: BALL_SIZE,
      h: BALL_SIZE,
      vx: BASE_BALL_VX * speed,
      vy: BASE_BALL_VY * speed,
    };
  }

  function loadLevel(n: number) {
    setLevel(n);
    blocks = blocksForLevel(n);
    explosions = [];
    ball = ballForLevel(n);
  }

  function loseLife() {
    setLives(lives - 1);
    if (lives <= 0) {
      gameState = "gameover";
      fireGameOver();
    } else {
      ball = ballForLevel(level);
    }
  }

  function initGame() {
    paddle = { x: (W - PADDLE_W) / 2, y: PADDLE_Y, w: PADDLE_W, h: PADDLE_H };
    level = 1;
    blocks = blocksForLevel(level);
    explosions = [];
    ball = ballForLevel(level);
    score = 0;
    lives = 3;
    gameState = "playing";
    gameOverFired = false;

    // Inicializa el HUD de la plataforma aunque los valores no hayan cambiado
    emittedScore = score;
    emittedLives = lives;
    emittedLevel = level;
    callbacks.onScore(score);
    callbacks.onLives(lives);
    callbacks.onLevel(level);
  }

  function update(dt: number) {
    if (gameState !== "playing") return;

    // Paleta
    if (keys["ArrowLeft"]) paddle.x = Math.max(0, paddle.x - PADDLE_SPEED * dt);
    if (keys["ArrowRight"])
      paddle.x = Math.min(W - paddle.w, paddle.x + PADDLE_SPEED * dt);

    // Movimiento de la pelota
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Rebotes en paredes (izquierda, derecha, superior)
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
    }
    if (ball.x + ball.w >= W) {
      ball.x = W - ball.w;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
    }

    // Rebote en la paleta (con el margen de 8 px del original)
    if (
      ball.vy > 0 &&
      ball.x + ball.w > paddle.x &&
      ball.x < paddle.x + paddle.w &&
      ball.y + ball.h >= paddle.y &&
      ball.y + ball.h <= paddle.y + paddle.h + 8
    ) {
      ball.y = paddle.y - ball.h;
      ball.vy = -Math.abs(ball.vy);
    }

    // Colisión con bloques (como máximo uno por frame)
    for (const block of blocks) {
      if (!block.alive) continue;
      if (collideAABB(ball, block)) {
        block.alive = false;
        explosions.push({
          x: block.x,
          y: block.y,
          w: block.w,
          h: block.h,
          color: block.color,
          elapsed: 0,
        });
        setScore(score + 10);
        ball.vy = -ball.vy;
        if (blocks.every((b) => !b.alive)) {
          if (level < 5) {
            loadLevel(level + 1);
          } else {
            gameState = "gameover";
            fireGameOver();
          }
        }
        break;
      }
    }

    // Explosiones
    for (const exp of explosions) exp.elapsed += dt * 1000;
    explosions = explosions.filter((exp) => exp.elapsed < EXPLOSION_DURATION);

    // Pelota perdida
    if (ball.y > H) loseLife();
  }

  // ── Draw ────────────────────────────────────────────────────────────────────
  // Sin HUD ni GAME OVER: eso lo pinta la plataforma.
  function draw() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);

    for (const block of blocks) if (block.alive) drawBlock(ctx, block);
    for (const exp of explosions) drawExplosion(ctx, exp);

    drawPaddle(ctx, paddle);
    drawBall(ctx, ball);
  }

  // ── Loop principal ──────────────────────────────────────────────────────────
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
      if (destroyed || gameState === "gameover") return;
      gameState = "gameover";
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
