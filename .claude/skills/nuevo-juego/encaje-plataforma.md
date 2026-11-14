# Encaje de un juego en la plataforma

Referencia para la Fase 2 de `/nuevo-juego`. La fuente de verdad es siempre el código: si algo de aquí no coincide con el repo, manda el repo y hay que actualizar este fichero.

## Puntos de integración

Un juego que encaja en el contrato toca **exactamente** estos ficheros:

| Fichero                                           | Cambio                                                                                                                                                                              |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `supabase/migrations/<versión>_add_<id>_game.sql` | Nuevo. `insert into public.games (id, title, playable) values ('<id>', '<TITLE>', true);`                                                                                           |
| `app/_games/<id>.ts`                              | Nuevo. Exporta `create<Nombre>(canvas, callbacks): GameEngine`. Un solo fichero por juego.                                                                                          |
| `app/_lib/data.ts`                                | Entrada nueva en `GAMES` (`id`, `title`, `short`, `long`, `cat`, `cover: "cover-<id>"`, `color`, `best`, `plays`).                                                                  |
| `app/globals.css`                                 | Nueva `.cover-<id>`, solo con gradientes y `::before`/`::after`, todo en %. Se pinta en contenedores 4:3, 16:10 y 1:1 (tarjeta, detalle, mini tarjeta). Modelo: `.cover-asteroids`. |
| `app/_games/registry.ts`                          | `import` y una línea en `ENGINES`, con sus `controls` táctiles (obligatorios). **Último paso del plan**: con esto `/jugar` monta el motor, el pad táctil y el modal guarda.         |
| `CLAUDE.md`                                       | "Estado del proyecto" (recuento de juegos con motor y simulados) y "Arquitectura" (el motor nuevo y su fila `playable`).                                                            |

**No cambian** si el juego encaja: `app/_components/game-canvas.tsx`, `app/juegos/[id]/jugar/page.tsx`, `app/juegos/[id]/page.tsx`, `app/salon/page.tsx`, `app/_components/hall-of-fame.tsx`, `app/_lib/leaderboard.ts`, `app/_lib/save-score.ts` ni `database.types.ts`. Al poner `playable = true`, `/juegos/<id>` y la pestaña del salón cambian solas de `PRÓXIMAMENTE` al ranking real.

La migración solo añade una fila y no cambia el esquema, así que no hace falta regenerar los tipos. Tras aplicarla: `list_migrations` (de ahí sale la versión del nombre del fichero), `list_tables` y `get_advisors` (seguridad). Una migración aplicada nunca se edita: los cambios van en otra nueva.

## Contrato de motores (`app/_games/types.ts`)

```ts
type GameCallbacks = {
  onScore(score: number): void;
  onLives(lives: number): void;
  onLevel(level: number): void;
  onGameOver(finalScore: number): void;
};
type GameEngine = {
  pause(): void;
  resume(): void;
  restart(): void;
  end(): void;
  destroy(): void;
};
type GameFactory = (
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
) => GameEngine;
```

El registro (`app/_games/registry.ts`) guarda un `GameDefinition` por juego. `controls` es **obligatorio**: sin él el build falla y el juego sería injugable en móvil.

```ts
type TouchSlot = "up" | "down" | "left" | "right" | "a" | "b";
type TouchButton = {
  slot: TouchSlot; // posición en el pad: cruz (up/down/left/right) o acción (a/b)
  code: string; // KeyboardEvent.code que se despacha: "ArrowLeft", "Space"…
  label: string; // texto visible: "←", "DISPARO"
  ariaLabel: string; // nombre accesible
};
type GameDefinition = {
  factory: GameFactory;
  showLives?: boolean; // por defecto true
  controls: TouchButton[];
};
```

Reglas de `controls`: un `slot` como máximo una vez por juego; como máximo 2 acciones (`a`, `b`); `code` nunca es `KeyP` ni `Escape`; el `slot` decide la posición, no el `code` (ROTAR de Tetris es `ArrowUp` pero va en `a`). Cada botón debe corresponder a una tecla que el motor ya lee.

## Convenciones del motor (modelo: `app/_games/asteroids.ts`)

- El estado vive en `let` dentro de la factoría, sin variables de módulo mutables. Las constantes, utilidades y clases de entidades sí van a nivel de módulo, y reciben el contexto y las teclas por parámetro.
- Si `canvas.getContext("2d")` devuelve `null`, lanza un error claro con el nombre del juego.
- Los callbacks se invocan **solo cuando el valor cambia** (guardando `emittedScore`, `emittedLives` y `emittedLevel`). Al crear y al reiniciar se emiten los tres valores para sincronizar el HUD.
- `onGameOver` se dispara una sola vez por partida (guardado con `gameOverFired`).
- Bucle con `requestAnimationFrame`. `dt` en segundos, acotado a 0,05 y 0 en el primer frame. En pausa no hay `update`, pero sí `draw`. Un juego de paso fijo (gravedad de Tetris, avance de Snake) acumula `dt` y avanza en ticks dentro del mismo bucle.
- Teclado en `window`:
  - Lee `e.code` y no filtra por `e.isTrusted`: el pad táctil (`TouchPad`) despacha `KeyboardEvent` sintéticos en `window` con el `code` de cada botón de `controls`.
  - Ignora eventos cuyo `target` sea `INPUT`, `TEXTAREA` o `contentEditable`.
  - No captura nada en pausa ni tras el fin.
  - Hace `preventDefault` solo de sus teclas capturadas (`CAPTURED_KEYS`), en `keydown` y `keyup`.
  - Limpia `keys` y `justPressed` al pausar, al reanudar y al reiniciar.
  - **`P` y `Esc` son de la plataforma** (pausa): el juego no puede usarlas.
  - Hay tres patrones de entrada:
    - **Tecla mantenida**: se lee `keys[code]` en `update` (empuje de Asteroids).
    - **Una acción por pulsación**: `justPressed`, que ignora la repetición del sistema operativo porque solo se marca si la tecla no estaba pulsada (disparo de Asteroids, giro de Tetris, cola de giros de Snake).
    - **Repetición controlada** (DAS/ARR de Tetris): temporizadores en el motor sobre `keys`, nunca la autorrepetición del sistema.

    El spec dice qué patrón usa cada tecla.
- `pause` y `resume` son idempotentes. `resume` pone `lastTime = null` para no dar un salto de `dt`.
- `restart` empieza una partida nueva y despausa. `end` termina la partida (solo si no ha terminado ya) y dispara `onGameOver`.
- `destroy` es idempotente (`if (destroyed) return`): cancela el rAF y retira **todos** los listeners. Todos los métodos públicos comprueban `destroyed`.
- El canvas **no** dibuja HUD de puntuación, vidas ni nivel, ni `GAME OVER` o "pulsa para reiniciar": eso lo hace la plataforma. Solo dibuja los indicadores que no tienen equivalente en el HUD (p. ej. `DISPARO TRIPLE 6s`, la pieza siguiente o las líneas).
- Al portar una referencia: conserva sus constantes y su estética, y documenta cada desviación deliberada. La única de Asteroids fue normalizar el rozamiento con `dt`.
- La puntuación es un entero entre 0 y 9 999 999 (`CHECK` de `scores`). Si el juego puede pasar de ahí, el spec decide un tope.

## Supuestos fijos de la plataforma

Estos valores están fijos hoy. Un juego que no encaje en alguno necesita un **paso de ampliación** en su spec.

| Supuesto                             | Dónde está                                                                                                                                                                                                                                     |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lienzo lógico de 800×600             | `width={800} height={600}` en `app/_components/game-canvas.tsx`. Cada motor duplica `W`/`H`.                                                                                                                                                   |
| Proporción 4:3                       | `aspect-ratio: 4 / 3` de `.crt-screen` en `app/globals.css`.                                                                                                                                                                                   |
| 3 vidas al empezar                   | `useState(3)` en `app/juegos/[id]/jugar/page.tsx`.                                                                                                                                                                                             |
| 3 vidas y nivel 1 al reiniciar       | `restart()` de esa página llama a `canvasRef.current?.restart()` y **después** a `setScore(0)`, `setLives(3)` y `setEngineLevel(1)`, así que pisa lo que emita el motor. El comentario de `restart()` en `app/_games/types.ts` dice "vidas 3". |
| El HUD siempre muestra vidas y nivel | `"♥ ".repeat(lives)` y `String(level).padStart(2, "0")` en la misma página. No hay forma de ocultarlos.                                                                                                                                        |
| Teclado + pad táctil declarado       | `/jugar` monta `TouchPad` con los `controls` del juego (solo visible con `pointer: coarse`), que despacha teclas sintéticas en `window`. No hay soporte de ratón ni de gestos sobre el canvas. El aviso `REQUIERE TECLADO` ya no existe.       |
| Sin audio                            | Ningún motor emite sonido. Ni silencio, ni desbloqueo de autoplay, ni assets.                                                                                                                                                                  |
| Pie de la pantalla fijo              | `CRT-83 · 60 HZ` y `CARGA · 1MB` en `.crt-bottom`. Es decorativo y no hace falta cambiarlo.                                                                                                                                                    |

## Análisis de encaje

Rellena una fila por dimensión **para este juego**. La columna "Acción" es `encaja`, `adaptar en el motor` (sin tocar la plataforma) o `ampliar la plataforma`.

| Dimensión            | Pregunta                                                                                                                   | Acción típica si no encaja                                                                                                                                                                                                                                                                                                                          |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lienzo y proporción  | ¿El juego cabe con sentido en 800×600 (4:3)?                                                                               | Un tablero vertical (Tetris) puede centrarse con paneles laterales: es `adaptar en el motor`, pero pregúntalo. Otro tamaño lógico es `ampliar`.                                                                                                                                                                                                     |
| Vidas                | ¿Tiene vidas? ¿Empieza con 3?                                                                                              | Sin vidas o con otro número es `ampliar`: vidas iniciales declaradas por el juego, u ocultar el indicador de vidas. Nunca `onLives(1)` de relleno.                                                                                                                                                                                                  |
| Nivel                | ¿Tiene niveles?                                                                                                            | Sin niveles es `ampliar`: ocultar el indicador de nivel.                                                                                                                                                                                                                                                                                            |
| Reinicio             | ¿El motor emite sus valores iniciales al reiniciar?                                                                        | Si son distintos de 0, 3 y 1, `restart()` de `/jugar` los pisa: es `ampliar`, quitando de ahí el reseteo forzado para juegos con motor.                                                                                                                                                                                                             |
| Puntuación           | ¿Es un entero entre 0 y 9 999 999?                                                                                         | Si puede pasar del tope, `adaptar` con un tope en el motor. Las puntuaciones con decimales o en tiempo (menos es mejor) no caben en el ranking: separa el spec.                                                                                                                                                                                     |
| Entrada              | ¿Se juega con teclado? ¿Cabe en 4 direcciones + 2 acciones (`controls`)? ¿Usa `P` o `Esc`? ¿Necesita repetición de teclas? | Declara sus `controls` (máx. 4 direcciones + 2 acciones, cada uno con una tecla que el motor ya lee). Ratón, puntero o gestos sobre el canvas son `ampliar`: listeners en el canvas, coordenadas escaladas del tamaño mostrado al lógico, retirados en `destroy()`, y decidir cómo se juega en táctil. Si choca con `P`/`Esc`, remapea en el motor. |
| HUD extra            | ¿Muestra algo más (siguiente pieza, líneas, temporizadores)?                                                               | `adaptar`: se dibuja dentro del canvas, como `DISPARO TRIPLE`.                                                                                                                                                                                                                                                                                      |
| HUD y fin propios    | ¿La referencia dibuja su marcador, `GAME OVER` o "pulsa para reiniciar"?                                                   | `adaptar`: se retira del canvas y se usa el de la plataforma.                                                                                                                                                                                                                                                                                       |
| Estado global        | ¿La referencia usa variables globales o listeners que nunca retira?                                                        | `adaptar`: se encapsula en la factoría.                                                                                                                                                                                                                                                                                                             |
| Bucle                | ¿Usa `dt` variable, ticks fijos o `setInterval`?                                                                           | `adaptar`: un solo rAF, con acumulador si el juego es de paso fijo.                                                                                                                                                                                                                                                                                 |
| Audio y assets       | ¿Tiene sonidos, imágenes o fuentes externas?                                                                               | Audio es `ampliar` (silencio y autoplay), o se deja fuera del alcance. Las imágenes van a `public/` o se dibujan con vectores.                                                                                                                                                                                                                      |
| Docs frente a código | ¿El README o el `CLAUDE.md` del juego prometen cosas que el código no tiene?                                               | Se porta el código y la discrepancia va a decisiones.                                                                                                                                                                                                                                                                                               |

## Cómo ampliar la plataforma sin romper Asteroids

- **Metadatos junto a la factoría, no ramas por id.** Por ejemplo, el registro pasa a `ENGINES: Record<string, GameDefinition>` con `{ factory, controls, width?, height?, initialLives?, showLives?, showLevel?, input? }` (`controls` es obligatorio; hoy el registro solo tiene `factory`, `showLives?` y `controls`), y todos los opcionales llevan por defecto el comportamiento actual (800, 600, 3, `true`, `true`, `"keyboard"`). La entrada de Asteroids no cambia de comportamiento. La forma exacta se decide en la Fase 3 y queda en el modelo de datos del spec.
- Si cambia la firma de `ENGINES`, actualiza **todos** sus usos (`/jugar`) y el texto de `CLAUDE.md` que describe el registro.
- Un juego que oculta las vidas o el nivel no invoca `onLives` ni `onLevel`, y emite al crear y al reiniciar solo los valores que tiene. Si la ampliación cambia las vidas iniciales, `restart()` de `/jugar` deja de forzar `setLives(3)` y toma el valor del metadato. Además, el comentario de `restart()` en `app/_games/types.ts` deja de decir "vidas 3".
- Cada ampliación es un paso propio del plan, **antes** de la migración y del motor. Deja la app funcionando y lleva su criterio: "`/juegos/asteroids/jugar` se comporta igual que antes (HUD inicial `0`, `♥ ♥ ♥` y `01`; JUGAR DE NUEVO vuelve a esos valores)".
- Si hay que tocar el esquema de la BD, eso es un spec de plataforma aparte.
