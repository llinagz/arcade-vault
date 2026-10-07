# 05 · Asteroids: primer juego real

**Estado:** Aprobado
**Depende de:** 01
**Fecha:** 2026-10-06

**Objetivo:** Portar el juego Asteroids de `references/started-games/02-asteroids` a un motor TypeScript sobre canvas y publicarlo como una entrada nueva del catálogo, `ASTEROIDS`, jugable en `/juegos/asteroids/jugar` y conectado al HUD, la pausa y el guardado de puntuación de la plataforma.

## Alcance

**Dentro:**

- Nuevo contrato de motores en `app/_games/types.ts`: `GameCallbacks`, `GameEngine` y `GameFactory`.
- Nuevo registro `app/_games/registry.ts`: mapa `id de juego -> GameFactory`. Solo contiene `asteroids`.
- Nuevo motor `app/_games/asteroids.ts`: port a TypeScript de `game.js` (nave, asteroides de 3 tamaños con división, balas, partículas, 3 vidas con invencibilidad, niveles y power-up de disparo triple). Un solo fichero, comparable 1:1 con el original.
- Nuevo client component `app/_components/game-canvas.tsx`: monta el motor en un `<canvas>` de 800×600 dentro de `.crt-screen` y lo destruye al desmontar.
- Nueva entrada `ASTEROIDS` en `GAMES` (`app/_lib/data.ts`), en la **posición 0** del array, con `id: "asteroids"`.
- Nueva portada CSS `.cover-asteroids` en `app/globals.css`, solo con gradientes y pseudoelementos (fondo negro, nave vectorial blanca y contornos de asteroides, inspirada en `favicon.svg` del juego).
- Cambios en `app/juegos/[id]/jugar/page.tsx`: si el registro tiene motor para el `id`, se monta `GameCanvas`, y puntuación, vidas y nivel del HUD salen del motor. Si no lo tiene, la página conserva la simulación actual sin cambios.
- Los botones PAUSA, FIN y JUGAR DE NUEVO de la plataforma controlan el motor. Las teclas `P` y `Esc` alternan la pausa, y la pestaña oculta pausa la partida.
- El modal "FIN DEL JUEGO" existente guarda la puntuación con `addScore({ game: "asteroids", score, name })` de `app/_lib/use-scores.ts`, sin cambios.
- Aviso "REQUIERE TECLADO" bajo la pantalla CRT en dispositivos táctiles (`@media (pointer: coarse)`), solo con CSS.
- Actualización de `CLAUDE.md` (secciones "Estado del proyecto" y "Arquitectura") con `app/_games/`, el registro y el patrón de motores.

**Fuera:**

- Estrella fugaz (la menciona el README del juego, pero no existe en `game.js`) y OVNIs: funcionalidad nueva, no un port.
- Controles táctiles (botones en pantalla): afecta a layout y eventos, va en su propio spec.
- Sonido y música: el juego original no los tiene.
- Tocar el juego `rocas` (ROCAS): conserva su entrada, su texto y la simulación actual.
- Motores reales para los otros 7 juegos del catálogo: siguen con la simulación actual.
- Leer las puntuaciones guardadas en `localStorage` desde el detalle o el salón (siguen mostrando `seededScores`) y migrarlas a base de datos.
- Modificar o borrar `references/started-games/02-asteroids`: queda como referencia intacta.
- Suite de tests (el proyecto no tiene ninguna configurada).
- Redimensionar la resolución lógica del canvas: es fija, 800×600, y se escala por CSS.

## Modelo de datos

Entrada nueva del catálogo, con el tipo `Game` ya existente (sin cambios en `app/_lib/types.ts`):

```ts
// app/_lib/data.ts — primera posición de GAMES
{
  id: "asteroids",
  title: "ASTEROIDS",
  short: "Pilota tu nave y pulveriza asteroides en un espacio sin bordes.",
  long: "Una nave triangular en un campo de asteroides donde lo que sale por un lado entra por el otro. Dispara para partir las rocas grandes en medianas y pequeñas, recoge el disparo triple y sobrevive con tres vidas. Cada nivel trae más asteroides.",
  cat: "SHOOTER",
  cover: "cover-asteroids",
  color: "cyan",
  best: 52300,
  plays: "3.1K",
}
```

Contrato de motores (firmas, no implementación):

```ts
// app/_games/types.ts
export type GameCallbacks = {
  onScore: (score: number) => void;
  onLives: (lives: number) => void;
  onLevel: (level: number) => void;
  onGameOver: (finalScore: number) => void;
};

export type GameEngine = {
  pause(): void;
  resume(): void;
  restart(): void; // nueva partida: score 0, vidas 3, nivel 1
  end(): void; // fin forzado (botón FIN): dispara onGameOver una sola vez
  destroy(): void; // cancela el bucle y retira los listeners
};

export type GameFactory = (
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
) => GameEngine;

// app/_games/registry.ts
export const ENGINES: Record<string, GameFactory> = {
  asteroids: createAsteroids,
};
```

Convenciones del motor:

- Coordenadas con origen arriba a la izquierda; espacio toroidal (`wrap`) de 800×600.
- Velocidades en px/s; `dt` en segundos, acotado a 0,05 s como en el original.
- Todo el estado (`ship`, `bullets`, `asteroids`, `particles`, `powerups`, `score`, `lives`, `level`, `state`) vive dentro de la factoría, no en variables de módulo.
- Los callbacks se invocan solo cuando el valor cambia, y una vez al crear y al reiniciar para inicializar el HUD (`onScore(0)`, `onLives(3)`, `onLevel(1)`).
- Constantes conservadas del original: `RADII = [0,16,30,50]`, `SPEEDS = [0,85,55,32]`, `POINTS = [0,100,50,20]`, giro 3,5 rad/s, empuje 260 px/s², cadencia 0,2 s, bala 520 px/s con vida de 1,1 s.
- El rozamiento de la nave se normaliza con `dt`: `DRAG ** (dt * 60)` con `DRAG = 0.987`. Es idéntico al original a 60 Hz y evita que cambie en pantallas de otra frecuencia.
- El canvas no dibuja HUD, `GAME OVER` ni "espacio para reiniciar". Solo conserva el aviso `DISPARO TRIPLE Ns` (cian, esquina superior izquierda).

## Plan de implementación

1. **Contratos y registro.** Crear `app/_games/types.ts` y `app/_games/registry.ts` con `ENGINES` vacío. La app no cambia.
2. **Entidades del motor.** Crear `app/_games/asteroids.ts` con las utilidades (`wrap`, `dist`, `rand`, `randInt`), las constantes y las clases `Bullet`, `Asteroid`, `Ship`, `Particle` y `PowerUp`, tipadas y recibiendo el contexto 2D y las teclas por parámetro en lugar de globales. Compila y pasa lint; aún no se usa.
3. **Motor completo.** En el mismo fichero, exportar `createAsteroids(canvas, callbacks)`: estado encapsulado, `update`/`draw` sin HUD, bucle con `requestAnimationFrame`, teclado (flechas y Espacio con `preventDefault` en `keydown` y `keyup`, ignorando eventos de `<input>` y limpiando teclas pulsadas al pausar) y los métodos `pause`/`resume`/`restart`/`end`/`destroy`. Registrarlo en `ENGINES`.
4. **Componente de canvas.** Crear `app/_components/game-canvas.tsx`: crea el motor en un `useEffect` (con `destroy` en la limpieza, compatible con StrictMode), recibe `factory`, `callbacks` y `paused`, y expone `end()` y `restart()` mediante `ref`. Añadir `.game-canvas` a `globals.css` (`position: absolute; inset: 0; width: 100%; height: 100%`).
5. **Entrada de catálogo y portada.** Añadir `ASTEROIDS` en primera posición de `GAMES` y `.cover-asteroids` en `globals.css`. La entrada ya aparece en home, biblioteca, detalle y salón; su `/jugar` todavía usa la simulación.
6. **Integración en `/jugar`.** Modificar `app/juegos/[id]/jugar/page.tsx`: consultar `ENGINES[game.id]`; si existe, renderizar `GameCanvas` en lugar de `.game-arena` y conectar score, vidas, nivel, `onGameOver`, PAUSA, FIN y JUGAR DE NUEVO; añadir los listeners de `P`/`Esc` y `visibilitychange` (ignorando `<input>` y partida terminada) y quitar el foco del botón PAUSA tras pulsarlo. Sin motor, el comportamiento actual no cambia.
7. **Aviso de teclado.** Añadir a la página y a `globals.css` el aviso `REQUIERE TECLADO`, oculto por defecto y visible bajo `@media (pointer: coarse)`.
8. **Documentación del proyecto.** Actualizar `CLAUDE.md`: describir `app/_games/` (contrato, registro, motor de Asteroids), el patrón "un fichero por juego" y que el resto de juegos sigue simulado.

## Criterios de aceptación

- [ ] `GAMES[0]` es `ASTEROIDS` con `id: "asteroids"` y aparece en `/biblioteca`, en el filtro SHOOTER, en la home (primer lugar de "JUEGOS DISPONIBLES AHORA") y en `/juegos/asteroids`.
- [ ] La pestaña activa por defecto de `/salon` es ASTEROIDS.
- [ ] La tarjeta de ASTEROIDS muestra la portada `.cover-asteroids`, distinta de la de ROCAS.
- [ ] `/juegos/asteroids/jugar` muestra un `<canvas>` de 800×600 dentro de `.crt-screen` y no contiene `.game-arena`.
- [ ] `/juegos/rocas/jugar` y `/juegos/caida/jugar` conservan `.game-arena` y la puntuación aleatoria de siempre.
- [ ] La partida empieza con 4 asteroides grandes, 3 vidas y nivel 1; el HUD muestra `0`, `♥ ♥ ♥` y `01`.
- [ ] `←`/`→` giran la nave, `↑` la propulsa y `Espacio` dispara, y la página no se desplaza al pulsarlas.
- [ ] Destruir un asteroide grande, mediano y pequeño suma 20, 50 y 100 puntos, y el HUD se actualiza.
- [ ] Un asteroide grande se divide en 2 medianos, uno mediano en 2 pequeños y uno pequeño no se divide.
- [ ] Tras chocar con un asteroide, el HUD baja una vida; a los 2 s la nave reaparece parpadeando y es invulnerable 3 s.
- [ ] Al perder la tercera vida aparece el modal "FIN DEL JUEGO" con la misma puntuación que el HUD y el canvas no dibuja el texto `GAME OVER`.
- [ ] Al destruir todos los asteroides, el nivel del HUD sube en 1 y aparecen `3 + nivel` asteroides grandes nuevos.
- [ ] El disparo triple aparece como máximo una vez por partida; al recogerlo, cada pulsación dispara 3 balas durante 10 s y el canvas muestra `DISPARO TRIPLE` con la cuenta atrás.
- [ ] El botón PAUSA, `P` y `Esc` detienen y reanudan la partida (asteroides inmóviles al pausar) y alternan el texto PAUSA/REANUDAR.
- [ ] Cambiar a otra pestaña del navegador y volver deja la partida en pausa.
- [ ] Pulsar PAUSA con el ratón, reanudar y pulsar `Espacio` dispara y no vuelve a pausar.
- [ ] El botón FIN abre el modal con la puntuación actual y congela el juego.
- [ ] En el modal, escribir iniciales (incluido un espacio) en el campo de texto no dispara ni hace desplazar la página.
- [ ] GUARDAR PUNTUACIÓN añade a `localStorage["av_scores"]` una entrada `{ game: "asteroids", score, name, at }`.
- [ ] JUGAR DE NUEVO reinicia a puntuación 0, 3 vidas y nivel 1, con 4 asteroides nuevos.
- [ ] Con `next dev` (StrictMode) un solo `Espacio` crea una única bala y la nave no se acelera al doble.
- [ ] Al salir de `/jugar`, el bucle se cancela y los listeners se retiran: en `/juegos/asteroids` las flechas vuelven a desplazar la página.
- [ ] En un dispositivo con `pointer: coarse` se ve el aviso `REQUIERE TECLADO`, y en uno con ratón no.
- [ ] La consola del navegador no muestra errores al cargar `/juegos/asteroids/jugar` ni durante una partida completa.
- [ ] `git status` no muestra cambios bajo `references/` y `package.json` no cambia.
- [ ] `CLAUDE.md` menciona `app/_games/`, el registro `ENGINES` y la entrada `asteroids`.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **Entrada nueva `asteroids`, no reutilizar `rocas`.** Motivo: ROCAS es un juego distinto del catálogo; Asteroids merece identidad propia. Descartado: sustituir el motor simulado de `rocas` (mezclaría dos juegos bajo un mismo `id`).
- **Posición 0 en `GAMES`.** Motivo: es el primer juego real y debe verse en la home. Contrapartida: desplaza a ROCAS (puesto 6 → 7) fuera de la vista previa de la home y cambia la pestaña por defecto del salón. Descartado: al final del array (no se vería en la home).
- **Motor TypeScript sobre `<canvas>` con callbacks.** Motivo: permite conectar HUD, pausa y guardado de la plataforma y deja un patrón reutilizable para los siguientes juegos. Descartados: `<iframe>` a HTML estático (HUD y pausa solo conectables con `postMessage`) y reescritura con estado de React (renders constantes a 60 fps sin beneficio).
- **Un fichero por juego (`app/_games/asteroids.ts`).** Motivo: el port se compara 1:1 con `game.js`. Descartado: carpeta con un fichero por entidad (más modular, pero más ficheros y peor comparable para un solo juego).
- **Estado encapsulado en la factoría, no en variables de módulo.** Motivo: `game.js` usa globales; con montajes repetidos, StrictMode y reinicios provocarían partidas mezcladas.
- **HUD y fin de partida de la plataforma.** Motivo: coherencia con los demás juegos y reutilización del modal de guardado. Se eliminan del canvas el HUD, el `GAME OVER` y el reinicio con Espacio; se conserva el aviso `DISPARO TRIPLE`, que no tiene equivalente en el HUD. Descartado: duplicar el HUD o ocultar el de la plataforma.
- **Estética fiel al original** (vectores blancos sobre negro, llama naranja, power-up cian). Motivo: es un port; el marco CRT y las scanlines ya dan el aire retro. Descartado: recolor neón (cambia el aspecto del juego).
- **Solo el gameplay que existe en `game.js`**, incluido el disparo triple. Motivo: el README promete estrella fugaz que no está implementada, y el `CLAUDE.md` del juego niega los power-ups que sí existen. Manda el código. Descartado: añadir estrella fugaz u OVNI.
- **Rozamiento normalizado con `dt`.** Motivo: el original multiplica la velocidad por 0,987 en cada frame, así que en una pantalla de 144 Hz la nave frenaría mucho más. A 60 Hz el resultado es idéntico. Es la única desviación deliberada del original; si se prefiere fidelidad estricta, se revierte en una línea.
- **Nivel, vidas y puntuación del HUD vienen del motor** en los juegos con motor. La fórmula `score / 2500` de la página actual solo se aplica a los simulados.
- **Pausa con botón, `P`/`Esc` y `visibilitychange`.** Motivo: una nave que sigue muriendo con la pestaña oculta es una mala experiencia. Descartado: solo botón.
- **Aviso de teclado solo con CSS** (`pointer: coarse`). Motivo: evita `matchMedia` en un componente que se renderiza en servidor y no genera diferencias de hidratación. Descartado: controles táctiles (spec propio).
- **Juegos sin motor siguen simulados.** Motivo: es un cambio de comportamiento sobre 7 juegos que este spec no necesita. Descartado: pantalla "PRÓXIMAMENTE".
- **Cifras inventadas en `best` y `plays`** (52300 y 3.1K). Motivo: coherencia visual con el catálogo mock. Hay que sustituirlas por datos reales cuando exista base de datos. Descartado: `0`/`"0"`.
- **`color: "cyan"`** para la entrada. Motivo: la portada es monocroma y cian es el acento de la plataforma.
- **Puntuaciones en `localStorage` vía `addScore`**, igual que en el spec 04. Motivo: la migración a base de datos va en su propio spec.

## Riesgos identificados

| Riesgo                                                                                               | Mitigación                                                                                                                              |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Tras pulsar PAUSA con el ratón el botón conserva el foco y `Espacio` lo activa en lugar de disparar. | `preventDefault` de `Espacio` en `keydown` y `keyup` mientras se juega, y `blur()` del botón tras pulsarlo. Cubierto por un criterio.   |
| Capturar flechas y `Espacio` a nivel de `window` rompe el campo de iniciales del modal.              | El motor ignora eventos cuyo `target` sea `<input>`/`<textarea>` y no captura teclas en pausa ni tras el fin. Cubierto por un criterio. |
| StrictMode monta, desmonta y vuelve a montar los efectos y puede dejar dos bucles activos.           | `destroy()` idempotente y completo (cancela `requestAnimationFrame`, retira todos los listeners). Cubierto por criterios.               |
| Teclas que se quedan pulsadas si el `keyup` ocurre durante una pausa o con la pestaña oculta.        | Limpiar `keys` y `justPressed` al pausar y al reanudar.                                                                                 |
| El motor accede a `canvas.getContext('2d')`, que devuelve `null` si falla.                           | `GameCanvas` crea el motor solo en `useEffect` (cliente) y el motor lanza un error claro si el contexto es `null`.                      |
| ROCAS sale de la vista previa de la home al pasar al puesto 7.                                       | Cambio aceptado y documentado en las decisiones; se revisa cuando la home deje de usar `slice(0, 6)`.                                   |
| Las cifras inventadas de `best` y `plays` pueden confundirse con datos reales.                       | Quedan registradas como decisión; se sustituyen en el spec de base de datos.                                                            |
| El juego solo funciona con teclado, así que en móvil es injugable.                                   | Aviso `REQUIERE TECLADO`; los controles táctiles quedan para un spec propio.                                                            |

## Lo que **no** entra en este spec

- Estrella fugaz, OVNIs o cualquier otro tipo de enemigo o power-up que `game.js` no tenga.
- Controles táctiles.
- Sonido y música.
- Cambios en el juego `rocas` o motores reales para los otros 7 juegos.
- Leer o mostrar en el detalle y el salón las puntuaciones guardadas en `localStorage`, y migrar puntuaciones a base de datos.
- Modificar `references/started-games/02-asteroids`.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
