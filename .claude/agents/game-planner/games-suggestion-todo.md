# Propuestas de juegos — TODO

Listado consolidado de 20 candidatos a implementar con motor real y leaderboard, generado por el agente `game-planner` (análisis en paralelo por bloques de género, 2026-11-03). Detalle completo y justificación en `.claude/agents/game-planner/memoria-sugerencias.md`.

## Esfuerzo bajo

- [ ] **invasores** _(ya en catálogo, `GAMES`)_ — Space Invaders clásico. Candidato recomendado a continuación: encaja en todas las dimensiones de la plataforma sin ampliarla.
- [ ] **ranaria** _(ya en catálogo, `GAMES`)_ — Frogger. Encaje casi total, cero fricción.
- [ ] **serpentina** _(ya en catálogo, `GAMES`)_ — Snake. Patrón de entrada ya documentado como ejemplo en `encaje-plataforma.md`.
- [ ] **Memorama / Concentración** _(idea nueva)_ — Grid de cartas boca abajo, sin vidas (`showLives:false`). El de menor riesgo técnico.
- [ ] **Whack-a-mole** _(idea nueva)_ — Reacción cronometrada, mecánicamente el más simple, pero el que menos se parece al resto del catálogo.
- [ ] **Lights Out** _(idea nueva)_ — Puzzle de grid con cursor por teclado, mecánica trivial.
- [ ] **Corredor sin fin / endless runner** _(idea nueva)_ — Salto/agache con obstáculos y velocidad creciente.

## Esfuerzo bajo-medio

- [ ] **Tron / Lightcycles** _(idea nueva)_ — Motos de luz 1 jugador vs CPU; la IA de la moto rival es lo único no trivial.
- [ ] **Sokoban** _(idea nueva)_ — Lógica de empuje simple, pero exige diseñar ~10-20 niveles y una fórmula de puntuación propia.
- [ ] **2048** _(idea nueva)_ — Muy poca superficie de reglas; requiere acotar el tope de puntuación.
- [ ] **Planeador / flappy-bird-like** _(idea nueva)_ — Requiere **ampliar la plataforma**: vidas=1 en vez de 3 fijas.

## Esfuerzo medio

- [ ] **gloton** _(ya en catálogo, `GAMES`)_ — Pac-Man. Con IA de persecución simple (no la original) el coste baja a medio.
- [ ] **Galaga / Galaxian** _(idea nueva)_ — Variedad real frente a invasores (enemigos en picado, patrones).
- [ ] **Missile Command** _(idea nueva)_ — Requiere adaptar un cursor de teclado en vez de mira de ratón.
- [ ] **Berzerk** _(idea nueva)_ — Shooter de laberinto con movimiento libre y enemigos que evitan paredes.
- [ ] **Autopista / esquiva de tráfico** _(idea nueva)_ — Scroll continuo con generación procedural de tráfico.
- [ ] **Slalom** _(idea nueva)_ — Scroll vertical, puntuación por puertas acertadas/falladas.
- [ ] **Minesweeper** _(idea nueva)_ — Requiere adaptar entrada de dos acciones (revelar/marcar) e invertir la fórmula de puntuación (menos tiempo = mejor).
- [ ] **Centipede** _(idea nueva)_ — Ciempiés segmentado, más estado por entidad que Asteroids/Invasores.

## Esfuerzo medio-alto / alto (menor prioridad)

- [ ] **Bomberman simplificado** _(idea nueva)_ — Mapas destructibles, explosiones en cadena, varios enemigos simultáneos: el más ambicioso.
- [ ] **Match-3 (estilo Bejeweled)** _(idea nueva)_ — Requiere **ampliar la plataforma** con entrada tipo puntero (clic/arrastre).
- [ ] **duelo-pixel** _(ya en catálogo, `GAMES`, categoría VERSUS)_ — Pong. El modo a 2 jugadores no encaja con el esquema actual de un solo jugador/teclado; habría que rediseñarlo como 1 jugador vs CPU.
- [ ] **Scramble / run-and-gun lateral** _(idea nueva)_ — Exige un mundo más ancho que el lienzo (cámara/scroll), lo que roza ampliar la plataforma.

## Descartados explícitamente (no implementar)

- **rocas** _(ya en catálogo, `GAMES`)_ — Duplica temáticamente a `asteroids`, ya implementado con motor real.
- **caida** _(ya en catálogo, `GAMES`)_ — Es la entrada simulada de Tetris; `tetris` ya tiene motor real.
- **bloque-buster** _(ya en catálogo, `GAMES`)_ — Es la entrada simulada de Arkanoid; `arkanoid` ya tiene motor real.
