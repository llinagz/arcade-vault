# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

No build, no bundler, no package.json, no test suite. Everything lives in three files: `index.html`, `game.js`, `favicon.svg`.

Run locally:
```bash
npx serve .
```
Then open `http://localhost:3000`. Or just double-click `index.html`.

There is no lint/test/build step to run after changes — verify by opening the page in a browser and playing.

## Architecture

Single-file game loop in `game.js` (plain ES6 classes, HTML5 Canvas, no frameworks/deps). Canvas is fixed 800x600 (`W`, `H` constants).

- **Entities**: `Bullet`, `Asteroid`, `Ship`, `Particle` — each is a class with `update(dt)` and `draw()`. All movement wraps toroidally via `wrap(v, max)` (space has no edges).
- **Global mutable state** (not encapsulated in a class/object): `ship`, `bullets`, `asteroids`, `particles`, `score`, `lives`, `level`, `state`, `deadTimer`. `state` is one of `'playing' | 'dead' | 'gameover'` and gates behavior in `update()`.
- **Game loop**: `requestAnimationFrame` drives `loop(ts)` → `update(dt)` then `draw()`. `dt` is clamped to 0.05s max to avoid physics blowups on tab-switch/lag.
- **Collision detection**: brute-force O(n²) distance checks in `update()` — bullet-vs-asteroid and ship-vs-asteroid. Arrays are rebuilt each frame via `.filter(dead)` rather than mutated in place.
- **Asteroid sizing**: size 3 (large) → splits into two size 2 (medium) → splits into two size 1 (small, no further split). `RADII`, `SPEEDS`, `POINTS` arrays are indexed by size.
- **Input**: raw keyboard state in `keys{}` (held) and `justPressed{}` (edge-triggered, consumed via `pressed(code)`). Arrow keys + Space have `preventDefault` to stop page scroll.
- **Level progression**: clearing all asteroids calls `nextLevel()`, which increments `level` and spawns `3 + level` new large asteroids.

Known gap: README describes power-ups and a "shooting star" asteroid type that are not implemented in `game.js` — don't assume they exist without checking the code first.
