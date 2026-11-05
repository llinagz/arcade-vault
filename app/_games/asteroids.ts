// Port a TypeScript de references/started-games/02-asteroids/game.js.
// Mismo orden y nombres que el original para poder compararlos 1:1.

import {
  DEFAULT_SKIN,
  type GameCallbacks,
  type GameEngine,
  type Skin,
} from "./types";

const W = 800;
const H = 600;

// Paleta de dibujo por skin, mismo patrón que tetris.ts (app/_games/tetris.ts).
// `clasico` reproduce los colores originales (blanco para nave/balas/
// asteroides, naranja para la llama del propulsor, cian para el pulso del
// power-up); `neon` reutiliza las variables neón de app/globals.css; `retro`
// deriva todo de un único fósforo ámbar CRT en 2-3 intensidades.
export type AsteroidsPalette = {
  ship: string;
  bullet: string;
  asteroid: string;
  thrust: string; // llama del propulsor (ya incluye su propia alpha)
  accent: string; // pulso del power-up y aviso "DISPARO TRIPLE"
  particle: string; // componentes "r,g,b" de la explosión, con alpha aparte
  background: string;
};

export const PALETTES: Record<Skin, AsteroidsPalette> = {
  clasico: {
    ship: "#fff",
    bullet: "#fff",
    asteroid: "#fff",
    thrust: "rgba(255, 130, 0, 0.85)",
    accent: "#0ff",
    particle: "255,255,255",
    background: "#000",
  },
  neon: {
    ship: "#00f5ff", // --cyan
    bullet: "#f5ff00", // --yellow
    asteroid: "#ff006e", // --magenta
    thrust: "rgba(0, 255, 136, 0.85)", // --green
    accent: "#00f5ff", // --cyan
    particle: "0,245,255",
    background: "#0a0a0f",
  },
  retro: {
    ship: "#ffb000",
    bullet: "#ffb000",
    asteroid: "#8a5a00",
    thrust: "rgba(255, 176, 0, 0.85)",
    accent: "#ffb000",
    particle: "255,176,0",
    background: "#000",
  },
};

type Keys = Record<string, boolean | undefined>;

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap = (v: number, max: number) => ((v % max) + max) % max;
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const randInt = (min: number, max: number) => Math.floor(rand(min, max + 1));

// Convierte un color hex (#rgb o #rrggbb) de una paleta en rgba con la alpha
// dada, para los efectos con pulso/transparencia (power-up, aviso de disparo
// triple).
function withAlpha(hex: string, alpha: number): string {
  let h = hex.replace("#", "");
  if (h.length === 3)
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha.toFixed(2)})`;
}

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl: number;
  radius: number;
  dead: boolean;

  constructor(x: number, y: number, angle: number) {
    this.x = x;
    this.y = y;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl = 1.1;
    this.radius = 2;
    this.dead = false;
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, palette: AsteroidsPalette) {
    ctx.fillStyle = palette.bullet;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII = [0, 16, 30, 50]; // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32]; // velocidad base por tamaño
const POINTS = [0, 100, 50, 20]; // puntos por tamaño

// Variante fija de asteroide grande (silueta cóncava con muesca), como fracción del radio
const NOTCHED_SHAPE: ReadonlyArray<readonly [number, number]> = [
  [-0.096, -0.896],
  [0.448, -0.768],
  [0.992, -0.064],
  [0.384, -0.128],
  [0.864, 0.416],
  [0.64, 0.768],
  [0.064, 0.96],
  [-0.576, 0.608],
  [-0.928, 0.032],
  [-0.8, -0.512],
];

class Asteroid {
  x: number;
  y: number;
  size: number;
  radius: number;
  dead: boolean;
  vx: number;
  vy: number;
  rotSpeed: number;
  rot: number;
  verts: Array<[number, number]>;

  constructor(x: number, y: number, size = 3) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.radius = RADII[size];
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Polígono irregular (o variante fija con muesca en tamaño grande)
    if (size === 3 && Math.random() < 0.3) {
      this.verts = NOTCHED_SHAPE.map(([dx, dy]) => [
        dx * this.radius,
        dy * this.radius,
      ]);
    } else {
      const n = randInt(8, 13);
      this.verts = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = this.radius * rand(0.6, 1.0);
        this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
    }
  }

  update(dt: number) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split(): Asteroid[] {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw(ctx: CanvasRenderingContext2D, palette: AsteroidsPalette) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = palette.asteroid;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Ship ──────────────────────────────────────────────────────────────────────
class Ship {
  x = W / 2;
  y = H / 2;
  angle = -Math.PI / 2;
  vx = 0;
  vy = 0;
  radius = 12;
  thrusting = false;
  invincible = 3;
  shootCooldown = 0;
  tripleShotTimer = 0;
  dead = false;

  reset() {
    this.x = W / 2;
    this.y = H / 2;
    this.angle = -Math.PI / 2;
    this.vx = 0;
    this.vy = 0;
    this.radius = 12;
    this.thrusting = false;
    this.invincible = 3;
    this.shootCooldown = 0;
    this.tripleShotTimer = 0;
    this.dead = false;
  }

  update(dt: number, keys: Keys) {
    if (this.dead) return;
    if (this.invincible > 0) this.invincible -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.tripleShotTimer > 0) this.tripleShotTimer -= dt;

    const ROT = 3.5; // rad/s
    const THRUST = 260; // px/s²
    const DRAG = 0.987;

    if (keys["ArrowLeft"]) this.angle -= ROT * dt;
    if (keys["ArrowRight"]) this.angle += ROT * dt;

    this.thrusting = !!keys["ArrowUp"];
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    // Normalizado con dt: idéntico al original a 60 Hz, independiente de la frecuencia
    const drag = DRAG ** (dt * 60);
    this.vx *= drag;
    this.vy *= drag;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot(): Bullet[] {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    if (this.tripleShotTimer > 0) {
      const SPREAD = 0.22;
      return [
        new Bullet(ox, oy, this.angle - SPREAD),
        new Bullet(ox, oy, this.angle),
        new Bullet(ox, oy, this.angle + SPREAD),
      ];
    }
    return [new Bullet(ox, oy, this.angle)];
  }

  draw(ctx: CanvasRenderingContext2D, palette: AsteroidsPalette) {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0)
      return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    ctx.strokeStyle = palette.ship;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";

    // Silueta clásica: triángulo con muesca trasera
    ctx.beginPath();
    ctx.moveTo(20, 0); // nariz
    ctx.lineTo(-12, -9); // ala izquierda
    ctx.lineTo(-7, 0); // muesca trasera
    ctx.lineTo(-12, 9); // ala derecha
    ctx.closePath();
    ctx.stroke();

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(6, 14), 0);
      ctx.lineTo(-8, 4);
      ctx.strokeStyle = palette.thrust;
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  ttl: number;
  dead: boolean;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl = this.life;
    this.dead = false;
  }

  update(dt: number) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, palette: AsteroidsPalette) {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(${palette.particle},${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Power-up: Disparo Triple ─────────────────────────────────────────────────
class PowerUp {
  x: number;
  y: number;
  radius: number;
  ttl: number;
  age: number;
  dead: boolean;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.radius = 10;
    this.ttl = 6;
    this.age = 0;
    this.dead = false;
  }

  update(dt: number) {
    this.age += dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, palette: AsteroidsPalette) {
    const pulse = 0.6 + 0.4 * Math.sin(this.age * 6);
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.strokeStyle = withAlpha(palette.accent, pulse);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.stroke();
    // tres líneas en abanico representando el disparo triple
    const angles = [-0.35, 0, 0.35];
    for (const a of angles) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(
        Math.cos(a - Math.PI / 2) * (this.radius - 3),
        Math.sin(a - Math.PI / 2) * (this.radius - 3),
      );
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ── Motor ─────────────────────────────────────────────────────────────────────
type State = "playing" | "dead" | "gameover";

const CAPTURED_KEYS = [
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
];

const isTextTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.isContentEditable);

export function createAsteroids(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
  skin: Skin,
): GameEngine {
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Asteroids: no se pudo obtener el contexto 2D del canvas.");
  }
  const ctx: CanvasRenderingContext2D = context;
  const palette = PALETTES[skin] ?? PALETTES[DEFAULT_SKIN];

  // ── Estado del juego ────────────────────────────────────────────────────────
  let ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerups: PowerUp[] = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let state: State = "playing";
  let deadTimer = 0;
  let tripleShotSpawned = false;

  let paused = false;
  let destroyed = false;
  let gameOverFired = false;
  let rafId = 0;
  let lastTime: number | null = null;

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
  function spawnAsteroids(count: number) {
    const SAFE_DIST = 130;
    for (let i = 0; i < count; i++) {
      let x: number, y: number;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  function initGame() {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    powerups = [];
    score = 0;
    lives = 3;
    level = 1;
    state = "playing";
    deadTimer = 0;
    tripleShotSpawned = false;
    gameOverFired = false;
    spawnAsteroids(4);

    // Inicializa el HUD de la plataforma aunque los valores no hayan cambiado
    emittedScore = score;
    emittedLives = lives;
    emittedLevel = level;
    callbacks.onScore(score);
    callbacks.onLives(lives);
    callbacks.onLevel(level);
  }

  function nextLevel() {
    setLevel(level + 1);
    bullets = [];
    particles = [];
    powerups = [];
    ship.reset();
    spawnAsteroids(3 + level);
  }

  function explode(x: number, y: number, count = 8) {
    for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
  }

  function killShip() {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    setLives(lives - 1);
    if (lives <= 0) {
      state = "gameover";
      fireGameOver();
    } else {
      state = "dead";
      deadTimer = 2;
    }
  }

  function update(dt: number) {
    if (state === "gameover") {
      particles.forEach((p) => p.update(dt));
      particles = particles.filter((p) => !p.dead);
      return;
    }

    if (state === "dead") {
      deadTimer -= dt;
      particles.forEach((p) => p.update(dt));
      particles = particles.filter((p) => !p.dead);
      asteroids.forEach((a) => a.update(dt));
      if (deadTimer <= 0) {
        state = "playing";
        ship.reset();
      }
      return;
    }

    // Disparar
    if (pressed("Space")) {
      bullets.push(...ship.tryShoot());
    }

    ship.update(dt, keys);
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    particles.forEach((p) => p.update(dt));

    bullets = bullets.filter((b) => !b.dead);
    particles = particles.filter((p) => !p.dead);

    // Bala vs asteroide
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          setScore(score + POINTS[a.size]);
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          if (!tripleShotSpawned && Math.random() < 0.2) {
            powerups.push(new PowerUp(a.x, a.y));
            tripleShotSpawned = true;
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);

    // Nave vs power-up
    for (const p of powerups) {
      if (!p.dead && dist(ship, p) < ship.radius + p.radius) {
        p.dead = true;
        ship.tripleShotTimer = 10;
      }
    }
    powerups.forEach((p) => p.update(dt));
    powerups = powerups.filter((p) => !p.dead);

    // Nave vs asteroide
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }

    // Nivel completado
    if (asteroids.length === 0) nextLevel();
  }

  // ── Draw ────────────────────────────────────────────────────────────────────
  // Sin HUD, GAME OVER ni reinicio: eso lo pinta la plataforma. Solo se
  // conserva el aviso del disparo triple, que no tiene equivalente en el HUD.
  function draw() {
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, W, H);

    particles.forEach((p) => p.draw(ctx, palette));
    powerups.forEach((p) => p.draw(ctx, palette));
    asteroids.forEach((a) => a.draw(ctx, palette));
    bullets.forEach((b) => b.draw(ctx, palette));
    ship.draw(ctx, palette);

    if (ship.tripleShotTimer > 0) {
      ctx.textAlign = "left";
      ctx.fillStyle = palette.accent;
      ctx.font = "13px monospace";
      ctx.fillText(
        `DISPARO TRIPLE ${ship.tripleShotTimer.toFixed(1)}s`,
        14,
        26,
      );
    }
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
