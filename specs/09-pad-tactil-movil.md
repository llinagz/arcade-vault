# 09 · Pad táctil para jugar en móvil

**Estado:** Implementado
**Depende de:** 05, 07, 08
**Fecha:** 2026-11-14

**Objetivo:** Que cualquier juego con motor real se pueda jugar en un móvil táctil en vertical, con el canvas arriba y un pad táctil debajo cuyos botones declara cada juego y que el motor recibe como teclas.

## Alcance

**Dentro:**

- Nuevo tipo `TouchButton` y campo **obligatorio** `controls: TouchButton[]` en `GameDefinition` (`app/_games/types.ts`).
- Declaración de `controls` para `asteroids`, `tetris` y `arkanoid` en `ENGINES` (`app/_games/registry.ts`).
- Nuevo Client Component `app/_components/touch-pad.tsx` (`TouchPad`): pinta los botones declarados y despacha `KeyboardEvent` sintéticos (`keydown`/`keyup` con el `code` del botón) en `window`. Los motores no cambian.
- Interacción: multitouch simultáneo, deslizar el dedo entre botones (suelta uno y pulsa otro sin levantar el dedo) y bloqueo de zoom, scroll, selección de texto y menú contextual sobre el pad.
- Visibilidad solo con `@media (pointer: coarse)`. En escritorio con ratón no se ve nada nuevo.
- Disposición estilo consola: direcciones en cruz a la izquierda, hasta 2 botones de acción redondos con etiqueta a la derecha.
- HUD compacto en `/juegos/[id]/jugar` con `pointer: coarse`: stats en una fila, botones PAUSA/FIN/SALIR pequeños, `.crt-bottom` oculto y márgenes reducidos. El selector de skins se mueve debajo del pad.
- Eliminación del aviso `REQUIERE TECLADO` (`.keyboard-notice`, JSX y CSS).
- Diseño visual del pad con `/frontend-design` (norma de `CLAUDE.md`).
- Actualización de `CLAUDE.md`, `.claude/skills/nuevo-juego/encaje-plataforma.md` y `.claude/agents/game-planner.md` (el supuesto "solo teclado" pasa a "teclado + pad táctil declarado").

**Fuera:**

- Orientación horizontal con layout propio (el pad a los lados del canvas). En horizontal se ve el mismo layout vertical, con scroll si no cabe.
- Vibración háptica (`navigator.vibrate`).
- Gestos sobre el canvas (tocar, arrastrar, swipe) y control por ratón.
- Interruptor manual para mostrar u ocultar el pad en escritorio.
- Remapeo de botones por el usuario o pad configurable.
- Cambios en los motores (`asteroids.ts`, `tetris.ts`, `arkanoid.ts`) o en `GameCanvas`.
- Pad para los juegos simulados (sin motor): no tienen controles.
- Pantalla completa, bloqueo de orientación y PWA.
- Cambios en el modal de fin de partida (el teclado virtual del sistema basta para las iniciales).
- Suite de tests (el proyecto no tiene ninguna configurada).

## Modelo de datos

```ts
// app/_games/types.ts
export type TouchSlot = "up" | "down" | "left" | "right" | "a" | "b";

export type TouchButton = {
  slot: TouchSlot; // posición en el pad: cruz (up/down/left/right) o acción (a/b)
  code: string; // KeyboardEvent.code que se despacha: "ArrowLeft", "Space"…
  label: string; // texto visible: "←", "DISPARO"
  ariaLabel: string; // nombre accesible: "Izquierda", "Disparar"
};

export type GameDefinition = {
  factory: GameFactory;
  showLives?: boolean; // por defecto true
  controls: TouchButton[]; // obligatorio: pad táctil del juego
};
```

Controles declarados en `ENGINES`:

| Juego       | Cruz                                                                 | Acción `a`        | Acción `b`      |
| ----------- | -------------------------------------------------------------------- | ----------------- | --------------- |
| `asteroids` | `left` ArrowLeft, `right` ArrowRight, `up` ArrowUp (empuje)          | `Space` · DISPARO | —               |
| `tetris`    | `left` ArrowLeft, `right` ArrowRight, `down` ArrowDown (caída suave) | `ArrowUp` · ROTAR | `Space` · CAÍDA |
| `arkanoid`  | `left` ArrowLeft, `right` ArrowRight                                 | —                 | —               |

Reglas del contrato:

- Un `slot` aparece como máximo una vez por juego. Un juego tiene como máximo 2 acciones (`a`, `b`).
- `code` nunca es `KeyP` ni `Escape` (son de la plataforma, para la pausa).
- El `slot` decide la posición, no el `code`: Tetris pone `ArrowUp` en la acción ROTAR, no en la cruz.
- Los eventos sintéticos llevan `code` y `key` (`" "` para `Space`, igual al `code` para las flechas, y el `code` tal cual en el resto); `bubbles: true`, `cancelable: true`, `repeat: false`. Los motores leen `e.code`, como ya hacen.

Estado interno de `TouchPad` (no se persiste nada):

- `pointerId -> code` actual de cada dedo.
- Contador por `code` de dedos que lo mantienen: `keydown` al pasar de 0 a 1, `keyup` al volver a 0. Dos dedos sobre el mismo botón no generan dos `keydown`.

## Plan de implementación

1. **Contrato.** Añadir `TouchSlot`, `TouchButton` y `controls` obligatorio en `app/_games/types.ts`. Declarar los `controls` de la tabla en `app/_games/registry.ts`. Compila y pasa lint; la app no cambia.
2. **Componente `TouchPad`** (`app/_components/touch-pad.tsx`), sin montar todavía:
   - Recibe `controls` y `disabled`.
   - Un único conjunto de `pointerdown`/`pointermove`/`pointerup`/`pointercancel` en el contenedor, con `setPointerCapture`. El botón bajo cada dedo se resuelve con `document.elementFromPoint` y un atributo `data-code`.
   - Al cambiar de botón en un `pointermove`, suelta el anterior y pulsa el nuevo.
   - `preventDefault` en `pointerdown` y `contextmenu`; los botones nunca reciben foco.
   - Suelta todo lo pulsado (`keyup` de cada `code` mantenido) cuando `disabled` pasa a `true`, al ocultarse la pestaña y al desmontar.
   - Con `disabled`, ignora las pulsaciones nuevas.
3. **Estilos del pad** en `app/globals.css` (diseño con `/frontend-design`): `.touch-pad` oculto por defecto y visible con `@media (pointer: coarse)`. Cruz a la izquierda, acciones redondas a la derecha, botones de al menos 56×56 px, estado pulsado visible. `touch-action: none`, `user-select: none`, `-webkit-user-select: none`, `-webkit-touch-callout: none`.
4. **Montaje en `/jugar`.** En `game-player-client.tsx`, renderizar `<TouchPad controls={def.controls} disabled={paused || over} />` bajo `.crt` solo si hay motor. Eliminar `.keyboard-notice` (JSX y CSS). En escritorio no cambia nada.
5. **HUD compacto.** Con `@media (pointer: coarse)`: stats en una fila, botones del HUD pequeños, `.crt-bottom` oculto, márgenes de `.av-player` reducidos. El selector de skins se renderiza en dos sitios: en el HUD (oculto con `pointer: coarse`) y bajo el pad (visible solo con `pointer: coarse`).
6. **Documentación.** `CLAUDE.md` (Arquitectura: `controls`, `TouchPad`, desaparece `REQUIERE TECLADO`). `encaje-plataforma.md`: fila "Solo teclado" de supuestos fijos, fila "Entrada" del análisis de encaje (declarar `controls`; máx. 4 direcciones + 2 acciones) y el bloque `GameDefinition`/registro. `game-planner.md`: el supuesto "solo teclado" pasa a "teclado + pad táctil".

## Criterios de aceptación

Emulación: Chrome DevTools, iPhone 12 Pro (390×844), con toque activado. Real: un móvil en la misma red con `next dev -H 0.0.0.0`.

- [ ] En escritorio con ratón, `/juegos/asteroids/jugar`, `/juegos/tetris/jugar` y `/juegos/arkanoid/jugar` se ven y se juegan igual que antes, sin pad visible y con el selector de skins en el HUD.
- [ ] En emulación táctil, los 3 juegos muestran el pad bajo el canvas y no muestran `REQUIERE TECLADO`.
- [ ] En 390×844, con la página en la parte superior, el HUD, el canvas completo y el pad entero caben sin scroll vertical.
- [ ] En emulación táctil, el selector de skins aparece bajo el pad y no en el HUD, y cambiar de skin funciona.
- [ ] Arkanoid muestra solo `←` y `→`. Mantener `←` mueve la paleta de forma continua hasta soltar.
- [ ] Asteroids muestra `←`, `→`, `↑` y DISPARO. Mantener `↑` empuja la nave; cada toque de DISPARO dispara una vez.
- [ ] Tetris muestra `←`, `→`, `↓`, ROTAR y CAÍDA. ROTAR gira una vez por toque, CAÍDA hace caída dura, y mantener `←` aplica el DAS/ARR del motor.
- [ ] En un móvil real, en Asteroids se puede mantener `↑` y tocar DISPARO a la vez y ambos funcionan.
- [ ] Deslizar el dedo de `←` a `→` sin levantarlo cambia la dirección de la paleta de Arkanoid; levantarlo la detiene.
- [ ] Sacar el dedo del pad mientras se mantiene un botón y levantarlo fuera no deja la tecla pulsada.
- [ ] Mantener pulsado un botón del pad no abre el menú contextual, no selecciona texto, no hace zoom y no desplaza la página. Dos toques rápidos no hacen zoom.
- [ ] Con la partida en pausa (botón PAUSA), tocar el pad no mueve nada; al reanudar, el pad vuelve a funcionar.
- [ ] Pausar mientras se mantiene `←` y reanudar no deja la paleta moviéndose sola.
- [ ] Con el modal FIN DEL JUEGO abierto, el pad no afecta al juego, y escribir las iniciales con el teclado virtual funciona y guarda la puntuación.
- [ ] Ocultar la pestaña con un botón pulsado y volver deja la partida en pausa y sin teclas pulsadas.
- [ ] Al salir de `/jugar` no queda ningún listener del pad (en `/juegos/arkanoid` las flechas físicas vuelven a desplazar la página).
- [ ] Con `next dev` (StrictMode) un toque de DISPARO dispara una sola bala.
- [ ] Quitar `controls` de una entrada de `ENGINES` hace fallar `npm run build` por tipos.
- [ ] `/juegos/<id>/jugar` de un juego simulado (solo visible si Supabase falla) no muestra el pad.
- [ ] `git status` no muestra cambios en `app/_games/asteroids.ts`, `tetris.ts`, `arkanoid.ts` ni `app/_components/game-canvas.tsx`, y `package.json` no cambia.
- [ ] `globals.css` y `game-player-client.tsx` ya no contienen `keyboard-notice` ni `REQUIERE TECLADO`.
- [ ] `CLAUDE.md`, `encaje-plataforma.md` y `game-planner.md` describen `controls` y ya no dicen "solo teclado".
- [ ] La consola del navegador no muestra errores durante una partida táctil en cada uno de los 3 juegos.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **Teclas sintéticas en `window`.** Motivo: los motores ya leen `keydown`/`keyup` de `window` por `e.code`, así que no cambian, y cualquier juego futuro que siga el patrón de teclado funciona solo. Descartado: un método nuevo en `GameEngine` (`press`/`release`), que obliga a tocar los 3 motores y cada juego futuro.
- **Botones declarados por juego en `GameDefinition.controls`.** Motivo: cada juego muestra solo lo que usa (Arkanoid no necesita acciones). Descartado: un pad fijo genérico con botones inútiles según el juego.
- **`controls` obligatorio.** Motivo: TypeScript impide añadir un juego injugable en móvil por olvido. Descartado: opcional con `REQUIERE TECLADO` como respaldo.
- **`slot` separado de `code`.** Motivo: la posición en el pad no depende de la tecla (ROTAR de Tetris es `ArrowUp` pero va en acción).
- **Visible solo con `pointer: coarse`.** Motivo: es la media query que ya usaba `REQUIERE TECLADO`; en escritorio no aparece nada. Descartado: por ancho de pantalla (un portátil con ventana estrecha vería el pad) y un interruptor manual (fuera de alcance).
- **Solo vertical.** Motivo: es el uso principal y el layout pedido (canvas arriba, pad debajo). Descartado: layout horizontal con el pad a los lados.
- **Un solo listener de puntero en el contenedor con `elementFromPoint`.** Motivo: permite multitouch y deslizar entre botones; con `pointerenter`/`pointerleave` por botón, la captura implícita del navegador en táctil impide el deslizamiento.
- **Contador por `code`.** Motivo: dos dedos sobre el mismo botón no generan `keydown` repetidos, y soltar uno no suelta la tecla del otro.
- **Soltar todo al pausar, al terminar, al ocultar la pestaña y al desmontar.** Motivo: un `keyup` perdido dejaría la tecla pulsada en el motor tras reanudar.
- **Sin vibración.** Motivo: no funciona en iOS Safari y no es necesaria.
- **HUD compacto y skins bajo el pad.** Motivo: canvas y pad deben caber en 390×844 sin scroll. Descartado: mantener el HUD actual (obliga a hacer scroll) y un botón SKIN que rota u ocultar las skins en móvil.
- **El selector de skins se renderiza en dos sitios con CSS.** Motivo: es más simple que reordenar el DOM con `order` a través de contenedores anidados.

## Riesgos identificados

| Riesgo                                                                                              | Mitigación                                                                                                                          |
| --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Un juego futuro lee `e.key` o `e.isTrusted` en vez de `e.code`.                                     | Los eventos llevan `code` y `key`. `encaje-plataforma.md` documenta que los motores leen `e.code` y no filtran por `isTrusted`.     |
| Un `keyup` perdido (dedo que sale del pad, `pointercancel`, pestaña oculta) deja una tecla pulsada. | `setPointerCapture`, manejo de `pointercancel` y liberación total al pausar, terminar, ocultar y desmontar. Cubierto por criterios. |
| iOS Safari hace zoom por doble toque o muestra la lupa al mantener pulsado.                         | `touch-action: none`, `-webkit-touch-callout: none`, `user-select: none` y `preventDefault` en `pointerdown`. Prueba en móvil real. |
| La emulación de DevTools no reproduce el multitouch real.                                           | Criterio específico en un móvil real con `next dev -H 0.0.0.0`.                                                                     |
| HUD + canvas + pad no caben en pantallas más bajas que 844 px.                                      | El objetivo es 390×844; en pantallas más bajas se acepta scroll.                                                                    |
| `pointer: coarse` falla en dispositivos híbridos (portátil táctil con ratón).                       | Aceptado: se comporta según el puntero principal que reporta el navegador.                                                          |

## Lo que **no** entra en este spec

- Layout horizontal propio.
- Vibración háptica.
- Gestos sobre el canvas y control por ratón.
- Interruptor manual del pad o remapeo de botones.
- Cambios en los motores o en `GameCanvas`.
- Pantalla completa, bloqueo de orientación y PWA.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
