# 07 · Tetris: juego jugable con leaderboard real

**Estado:** Aprobado
**Depende de:** 05, 06
**Fecha:** 2026-10-26

**Objetivo:** Crear el juego Tetris (diseño clásico guideline, sin referencia de código: `references/started-games/03-tetris` no contiene ninguna) como motor TypeScript sobre canvas y publicarlo como la entrada `TETRIS` del catálogo, jugable en `/juegos/tetris/jugar`, con sus puntuaciones guardadas en Supabase y su leaderboard real en `/juegos/tetris` y `/salon`.

## Alcance

**Dentro:**

- Ampliación retrocompatible de la plataforma: `ENGINES` pasa de `Record<string, GameFactory>` a `Record<string, GameDefinition>`, donde `GameDefinition = { factory: GameFactory; showLives?: boolean }` (`showLives` por defecto `true`). `app/juegos/[id]/jugar/page.tsx` lee `showLives` para decidir si muestra el indicador de vidas del HUD y si `restart()` fuerza `setLives(3)`. Asteroids conserva su comportamiento exacto (no declara `showLives`, que vale `true`).
- Migración `supabase/migrations/<versión>_add_tetris_game.sql` que inserta `('tetris', 'TETRIS', true)` en `games`. Se aplica con la herramienta MCP `apply_migration`.
- Nuevo motor `app/_games/tetris.ts`, que exporta `createTetris(canvas, callbacks)`. Implementa las reglas descritas en el modelo de datos: tablero de 10×20, bolsa de 7 piezas, rotación simple en 4 estados, gravedad por nivel, puntuación guideline y fin de partida al no caber una pieza nueva.
- Registro del motor en `ENGINES` (`app/_games/registry.ts`), como última entrada del plan.
- Nueva entrada `TETRIS` en `GAMES` (`app/_lib/data.ts`), en la posición 1 (justo después de `ASTEROIDS`).
- Nueva portada CSS `.cover-tetris` en `app/globals.css`, solo con gradientes y pseudoelementos: fondo oscuro con una pila de bloques cuadrados apilados en la parte baja, en tonos magenta, evocando una partida a medio jugar.
- Actualización de `CLAUDE.md` ("Estado del proyecto" y "Arquitectura").

**Fuera:**

- Reutilizar o modificar la entrada simulada `CAÍDA` (`caida`, `cover-tetro`) o cualquier otro juego del catálogo, salvo el cambio de posición que provoca la inserción.
- Wall kicks avanzados (SRS completo): la rotación es simple, en 4 estados, con un único intento de desplazamiento lateral si la rotación directa choca.
- Hold de pieza, ghost piece (sombra de caída) y multijugador.
- Controles táctiles, ratón y sonido.
- Autenticación, `user_id`, antitrampas y moderación de nombres: el guardado sigue siendo anónimo, como en el spec 06.
- Datos reales en `GameCard`, la home y la biblioteca.
- Modificar `references/started-games/`.
- Suite de tests (el proyecto no tiene ninguna configurada).

## Modelo de datos

Entrada nueva del catálogo, con el tipo `Game` existente:

```ts
// app/_lib/data.ts — posición 1 de GAMES (justo tras ASTEROIDS)
{
  id: "tetris",
  title: "TETRIS",
  short: "Encaja las piezas antes de que lleguen arriba.",
  long: "Siete piezas geométricas caen en una cuadrícula vacía. Gíralas, deslízalas y completa filas enteras para que desaparezcan. La caída se acelera cada 10 líneas y un solo descuido puede llenar el tablero.",
  cat: "PUZZLE",
  cover: "cover-tetris",
  color: "magenta",
  best: 0,
  plays: "0",
}
```

Fila nueva de `games`, en una migración nueva. Nunca se edita la de los specs anteriores:

```sql
insert into public.games (id, title, playable) values ('tetris', 'TETRIS', true);
```

Cambios en el contrato y en el registro (firmas, con los valores por defecto que mantienen a Asteroids igual):

```ts
// app/_games/types.ts
export type GameDefinition = {
  factory: GameFactory;
  showLives?: boolean; // por defecto true
};

// app/_games/registry.ts
export const ENGINES: Record<string, GameDefinition> = {
  asteroids: { factory: createAsteroids },
  tetris: { factory: createTetris, showLives: false },
};
```

`app/juegos/[id]/jugar/page.tsx` consulta `ENGINES[game.id]` y lee `def?.showLives ?? true`:

- Si es `true` (Asteroids): el indicador de corazones se muestra como hoy y `restart()` sigue llamando a `setLives(3)` tras `canvasRef.current?.restart()`.
- Si es `false` (Tetris): el indicador de corazones no se renderiza, y `restart()` no llama a `setLives(3)` ni asume ningún valor de vidas. El motor de Tetris nunca invoca `onLives`.

Convenciones del motor de Tetris:

- Lienzo lógico de 800×600 (sin ampliar). El tablero de 10×20 celdas se dibuja centrado verticalmente dentro del canvas, con celdas cuadradas de 24 px (tablero de 240×480 px), y un panel a la derecha del tablero con el rótulo `SIGUIENTE` y la silueta de la próxima pieza.
- Estado encapsulado en la factoría (tablero, pieza activa, bolsa de piezas, puntuación, nivel, líneas totales, estado de pausa/fin); callbacks solo cuando el valor cambia, y una vez al crear y al reiniciar: `onScore(0)` y `onLevel(1)`. No se invoca `onLives` nunca.
- Bucle con `requestAnimationFrame` y `dt` acotado a 0,05 s. La gravedad es de paso fijo: un acumulador suma `dt` y, al superar el intervalo del nivel actual, la pieza baja una fila. Intervalo por nivel (ms): `max(100, 1000 - (nivel - 1) * 75)` (nivel 1 → 1000 ms, nivel 5 → 700 ms, nivel 13 y superiores → 100 ms, tope mínimo).
- Piezas: las 7 clásicas (`I`, `O`, `T`, `S`, `Z`, `J`, `L`), repartidas con una bolsa de 7 piezas barajada (7-bag): cada bolsa contiene las 7 exactamente una vez en orden aleatorio, y se repone al vaciarse. Rotación simple en 4 estados (0°, 90°, 180°, 270°) por matrices fijas; si la rotación directa choca, se intenta desplazar la pieza una celda a la izquierda y luego una a la derecha antes de descartar la rotación.
- Controles: `←`/`→` mueven la pieza una celda, mantenidas con repetición controlada (DAS 170 ms antes de repetir, luego ARR cada 50 ms); `↓` es caída suave (soft drop), mantenida, que además de bajar una fila por tick de gravedad acelerado suma 1 punto por celda bajada manualmente; `↑` rota en sentido horario, una vez por pulsación (`justPressed`); `Espacio` es caída dura (hard drop), una vez por pulsación: baja la pieza hasta que colisiona y la fija de inmediato, sumando 2 puntos por celda recorrida. Teclas capturadas con `preventDefault`: `ArrowLeft`, `ArrowRight`, `ArrowDown`, `ArrowUp`, `Space`. `P` y `Esc` quedan para la pausa de la plataforma.
- Reglas de puntuación al fijar una pieza y limpiar líneas, multiplicadas por el nivel actual en el momento de limpiar: 1 línea (single) = 100 × nivel, 2 líneas (double) = 300 × nivel, 3 líneas (triple) = 500 × nivel, 4 líneas (tetris) = 800 × nivel. Las líneas completas se eliminan y las de encima descienden en el mismo tick.
- Niveles: sube en 1 cada 10 líneas acumuladas en toda la partida (nivel = `floor(líneasTotales / 10) + 1`), lo que acelera la gravedad según la fórmula anterior. No hay tope de nivel.
- Sin vidas: no hay indicador de vidas ni pérdida de vida. Fin de partida: cuando una pieza nueva no cabe en su posición de aparición (colisiona con bloques ya fijados), se dispara `onGameOver` una sola vez con la puntuación actual.
- El canvas no dibuja HUD de puntuación ni nivel, ni `GAME OVER`. Solo dibuja el tablero, la pieza activa y el panel `SIGUIENTE` con la silueta de la próxima pieza.

## Plan de implementación

0. **Ampliación de plataforma: metadatos de motor.** Cambiar `app/_games/types.ts` para añadir `GameDefinition`; `app/_games/registry.ts` pasa a `Record<string, GameDefinition>` con `asteroids: { factory: createAsteroids }`; modificar `app/juegos/[id]/jugar/page.tsx` para leer `ENGINES[game.id]` como `GameDefinition`, extraer `factory` y `showLives = def?.showLives ?? true`, y condicionar el indicador de corazones y la llamada a `setLives(3)` en `restart()` a ese valor. Asteroids sigue igual: se comprueba con `/juegos/asteroids/jugar` antes de seguir.
1. **Fila en `games`.** Escribir `supabase/migrations/<versión>_add_tetris_game.sql`.
   - **Pedir confirmación explícita al usuario** antes de aplicarlo con `apply_migration`, porque escribe en el proyecto remoto.
   - Renombrar el fichero con la versión que devuelve `list_migrations`.
   - Comprobar con `list_tables` y `get_advisors` (seguridad).
   - La app no cambia: `tetris` todavía no está en `GAMES`.
2. **Entidades del motor.** Crear `app/_games/tetris.ts` con las constantes (formas de las 7 piezas y sus 4 rotaciones, dimensiones del tablero, fórmula de gravedad, puntos por línea), la bolsa de 7 piezas, las utilidades de colisión y limpieza de líneas, tipadas y sin globales. Compila y pasa lint; aún no se usa.
3. **Motor completo.** En el mismo fichero, exportar `createTetris(canvas, callbacks)`:
   - `update` (gravedad por acumulador, movimiento lateral con DAS/ARR, soft drop, hard drop, rotación, fijado de pieza, limpieza de líneas, puntuación y nivel) y `draw` (tablero, pieza activa, panel `SIGUIENTE`) sin HUD.
   - Bucle rAF.
   - Teclado con las reglas de captura de `app/_games/asteroids.ts` (ignorar `<input>`/`<textarea>`/`contentEditable`, no capturar en pausa ni tras el fin, limpiar teclas al pausar/reanudar/reiniciar).
   - `pause`, `resume`, `restart` (vuelve a 0 puntos, nivel 1, tablero vacío, nueva bolsa), `end` y `destroy`, todos idempotentes donde corresponde.
   - Aún no está registrado.
4. **Catálogo y portada.** Añadir `TETRIS` a `GAMES` en la posición 1 y `.cover-tetris` a `globals.css`.
   - `/juegos/tetris` ya muestra el leaderboard real vacío (`SÉ EL PRIMERO EN LA TABLA`).
   - `/jugar` sigue con la simulación y su aviso `PARTIDA DE PRUEBA · NO SE GUARDA`.
5. **Registro.** Añadir `tetris: { factory: createTetris, showLives: false }` a `ENGINES`. `/juegos/tetris/jugar` monta el motor, oculta el indicador de vidas y el modal guarda con `saveScore()`.
6. **Documentación del proyecto.** Actualizar `CLAUDE.md`:
   - Juegos con motor (ahora 2: `asteroids`, `tetris`) y juegos simulados (7), con los recuentos corregidos.
   - El motor `tetris`, su fila `playable` y el contrato ampliado (`GameDefinition`, `showLives`).

## Criterios de aceptación

- [ ] `list_tables` muestra `games` con la fila `tetris` y `playable = true`, y `supabase/migrations/` contiene el SQL aplicado con la versión de `list_migrations`.
- [ ] `get_advisors` (seguridad) no reporta avisos nuevos.
- [ ] `TETRIS` aparece en `/biblioteca`, en el filtro `PUZZLE` y en `/juegos/tetris` con la portada `.cover-tetris`, distinta de `.cover-tetro` (CAÍDA).
- [ ] `TETRIS` ocupa la posición 1 de `GAMES` (justo tras ASTEROIDS) y aparece en la vista previa de la home (`slice(0, 6)`); `INVASORES` sale de esa vista previa.
- [ ] La pestaña por defecto de `/salon` sigue siendo ASTEROIDS (no cambia al insertar TETRIS en la posición 1).
- [ ] `/juegos/tetris/jugar` muestra un `<canvas>` dentro de `.crt-screen` y no contiene `.game-arena`.
- [ ] Al empezar, el HUD muestra `0`, el indicador de vidas no aparece (ni corazones ni hueco reservado) y nivel `01`.
- [ ] `←`/`→` mantenidas mueven la pieza repetidamente (tras un retardo inicial), `↓` mantenida acelera la caída, `↑` rota la pieza una vez por pulsación y `Espacio` la deja caer de inmediato y la fija; ninguna desplaza la página.
- [ ] Completar una sola línea con el nivel en 1 suma exactamente 100 puntos al HUD; completar 2, 3 y 4 líneas a la vez suman 300, 500 y 800 puntos (× el nivel vigente en ese momento).
- [ ] Bajar una pieza 5 celdas con `↓` mantenida suma 5 puntos adicionales (caída suave); un hard drop de 8 celdas con `Espacio` suma 16 puntos (caída dura).
- [ ] Tras limpiar 10 líneas acumuladas en la partida, el HUD de nivel pasa de `01` a `02`, y la pieza empieza a caer más rápido (intervalo de gravedad de 1000 ms a 925 ms).
- [ ] En 14 piezas consecutivas salen las 7 formas exactamente dos veces cada una (verificable registrando la secuencia de una partida).
- [ ] Si una pieza nueva no cabe al aparecer (colisiona con bloques fijados), aparece el modal "FIN DEL JUEGO" con la misma puntuación que el HUD, sin que el canvas dibuje ningún texto de fin.
- [ ] El botón PAUSA, `P` y `Esc` detienen y reanudan la partida (la pieza y la gravedad quedan inmóviles) y alternan el texto PAUSA/REANUDAR.
- [ ] Cambiar a otra pestaña del navegador y volver deja la partida en pausa.
- [ ] Pulsar PAUSA con el ratón, reanudar y pulsar `↓` baja la pieza y no vuelve a pausar.
- [ ] El botón FIN abre el modal "FIN DEL JUEGO" con la puntuación del HUD y congela el juego.
- [ ] Escribir iniciales (incluido un espacio) en el modal no mueve la pieza ni desplaza la página.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'tetris'`, el nombre en mayúsculas y la puntuación del modal.
- [ ] Tras guardar, la puntuación aparece en su posición en `/juegos/tetris` y en la pestaña TETRIS de `/salon`. `Mejor global` y `Partidas` coinciden con `max(score)` y `count(*)`.
- [ ] Con `scores` vacío para `tetris`, `/juegos/tetris` y `/salon` muestran el estado vacío sin errores.
- [ ] JUGAR DE NUEVO vuelve al estado inicial: puntuación `0`, nivel `01`, tablero vacío y sin indicador de vidas.
- [ ] Con `next dev` (StrictMode) una sola pulsación de `↑` o `Espacio` produce una sola acción y no hay dos bucles activos.
- [ ] Al salir de `/jugar`, el bucle se cancela y los listeners se retiran: en `/juegos/tetris` las flechas vuelven a desplazar la página.
- [ ] `/juegos/asteroids/jugar` se comporta igual que antes: HUD inicial `0`, `♥ ♥ ♥` y `01`, guardado y JUGAR DE NUEVO sin cambios.
- [ ] `/juegos/caida/jugar` (juego simulado) conserva `.game-arena`, el HUD completo (vidas y nivel) y el aviso `PARTIDA DE PRUEBA · NO SE GUARDA`.
- [ ] Con la publishable key, un `INSERT` en `scores` para un juego con `playable = false` se sigue rechazando.
- [ ] La consola del navegador no muestra errores al cargar `/juegos/tetris/jugar` ni durante una partida completa.
- [ ] `git status` no muestra cambios bajo `references/`, y `package.json` no cambia.
- [ ] Las filas de prueba de `scores` se han borrado con `execute_sql`, con confirmación explícita del usuario antes de borrar.
- [ ] `CLAUDE.md` menciona el motor `tetris`, el contrato `GameDefinition`/`showLives` y los recuentos de juegos actualizados (2 con motor, 7 simulados).
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **Entrada nueva `tetris`, no reutilizar `caida`.** Motivo: cada juego real tiene identidad propia, como `asteroids` frente a `rocas`. Descartado: dar motor a la entrada simulada CAÍDA (mezcla dos juegos bajo un mismo `id`).
- **Posición 1 en `GAMES`, justo tras ASTEROIDS.** Motivo: es el segundo juego real del catálogo y debe verse en la vista previa de la home. Contrapartida: INVASORES sale de `slice(0, 6)` (antes sí se veía). No cambia la pestaña por defecto del salón, que sigue siendo la posición 0 (ASTEROIDS). Descartado: al final del array (menos visibilidad para el segundo juego real).
- **`best: 0` y `plays: "0"`.** Motivo: las tarjetas no leen la base de datos y una cifra inventada contradice al ranking real, que empieza vacío.
- **`color: "magenta"`, igual que `cover-tetro` (CAÍDA).** Motivo: decisión explícita del usuario por coherencia estética con el género puzzle, aunque la recomendación por defecto de la skill era diferenciarlo de la entrada simulada parecida.
- **La carpeta `references/started-games/03-tetris` no tiene código; las reglas se definen en este spec.** Solo contiene carpetas de skills vacías, `.DS_Store` y un `.github/workflows` vacío, sin ningún `.js`/`.ts`/`.html` de juego. Valores elegidos para las reglas estándar del género: puntuación guideline clásica con multiplicador de nivel, 7-bag, rotación simple sin wall-kicks avanzados, nivel cada 10 líneas.
- **Ampliación de plataforma: `ENGINES` con metadatos (`GameDefinition`, `showLives`).** Motivo: Tetris no tiene vidas y el HUD de la plataforma siempre las muestra hoy; la skill descarta explícitamente emitir `onLives` de relleno. Descartado: emitir `onLives(1)` fijo (apaño que la propia guía de la skill prohíbe) y condicionar por `id === "tetris"` dentro de `/jugar` (rama por id, también descartada por la skill).
- **Tablero centrado con panel lateral `SIGUIENTE`, sin ampliar el lienzo de 800×600.** Motivo: mantiene el supuesto fijo de la plataforma (lienzo y proporción 4:3) y es puro "adaptar en el motor", sin tocar el contrato de `GameCanvas`. Descartado: ampliar el lienzo lógico (afecta a `game-canvas.tsx` y a todos los motores existentes).
- **Un fichero por juego (`app/_games/tetris.ts`) con el estado encapsulado en la factoría.** Motivo: es el patrón de `asteroids.ts`, compatible con StrictMode y reinicios.
- **HUD y fin de partida de la plataforma.** Motivo: coherencia con el resto de juegos y reutilización del modal de guardado. En el canvas solo queda el panel `SIGUIENTE`.
- **Fin de partida al no caber una pieza nueva**, estándar del género. Descartado: un límite de tiempo o de piezas (no es como se juega Tetris habitualmente).
- **Sin lock delay**: la pieza se fija en cuanto no puede seguir bajando en el siguiente tick de gravedad o tras un hard drop. Motivo: mantiene el motor simple y determinista, más fácil de verificar con criterios de aceptación exactos. Descartado: lock delay configurable (añade estado y casos límite sin un beneficio claro para este alcance).
- **Rotación simple en 4 estados con un único intento de desplazamiento lateral**, no SRS completo con tabla de wall-kicks. Motivo: acota el alcance; es jugable y predecible. Descartado: SRS completo (tabla de kicks por pieza y por transición, mucho más código para un beneficio marginal aquí).
- **Migración nueva con `INSERT`.** Motivo: una migración aplicada nunca se edita. El juego solo admite puntuaciones cuando su fila tiene `playable = true`.
- **El registro en `ENGINES` es el último paso.** Motivo: así nunca hay un estado intermedio en el que el modal intente guardar en un juego sin fila `playable`.
- **Guardado anónimo y sin antitrampas,** como en el spec 06.

## Riesgos identificados

| Riesgo                                                                                                    | Mitigación                                                                                                                   |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `ENGINES` (código) y `playable` (BD) divergen.                                                            | La migración va antes del registro, y los criterios comprueban la fila y el guardado.                                        |
| El cambio de forma de `ENGINES` (de `GameFactory` a `GameDefinition`) rompe el uso existente en `/jugar`. | Paso 0 del plan, con criterio explícito de que Asteroids sigue igual antes de tocar nada más.                                |
| Tras pulsar PAUSA con el ratón, el botón conserva el foco.                                                | `/jugar` ya hace `blur()`, y el motor hace `preventDefault` de sus teclas mientras se juega. Cubierto por un criterio.       |
| Las teclas capturadas (incluida `Espacio` para hard drop) rompen el campo de iniciales del modal.         | El motor ignora `<input>`, `<textarea>` y `contentEditable`, y no captura en pausa ni tras el fin. Cubierto por un criterio. |
| StrictMode deja dos bucles o dos juegos de listeners.                                                     | `destroy()` idempotente y completo. Cubierto por un criterio.                                                                |
| Quedan teclas pegadas (DAS/ARR) si el `keyup` llega en pausa.                                             | Limpiar las teclas y los temporizadores de repetición al pausar, al reanudar y al reiniciar.                                 |
| La fórmula de gravedad por nivel resulta injugable (demasiado rápida o lenta) al probarla.                | Tope mínimo de 100 ms documentado en el spec; si se revisa, es un cambio de una línea en la constante, no de arquitectura.   |
| La migración se aplica al remoto sin entorno de pruebas.                                                  | Revisar el SQL, pedir confirmación, y comprobar con `list_tables` y `get_advisors`.                                          |
| Las filas de prueba quedan en la tabla real.                                                              | Borrarlas con `execute_sql`, con confirmación. Cubierto por un criterio.                                                     |

## Lo que **no** entra en este spec

- Cambios en otros juegos del catálogo, incluida la entrada simulada CAÍDA.
- Wall kicks avanzados (SRS completo), hold de pieza, ghost piece y multijugador.
- Controles táctiles, ratón y sonido.
- Autenticación, antitrampas y moderación.
- Datos reales en `GameCard`, la home y la biblioteca.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
