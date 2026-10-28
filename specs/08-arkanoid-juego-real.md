# 08 · Arkanoid: juego jugable con leaderboard real

**Estado:** Implementado
**Depende de:** 05, 06
**Fecha:** 2026-10-28

**Objetivo:** Portar el juego de `references/started-games/04-arkanoid` a un motor TypeScript sobre canvas y publicarlo como la entrada `ARKANOID` del catálogo, jugable en `/juegos/arkanoid/jugar`, con sus puntuaciones guardadas en Supabase y su leaderboard real en `/juegos/arkanoid` y `/salon`.

## Alcance

**Dentro:**

- Migración `supabase/migrations/<versión>_add_arkanoid_game.sql` que inserta `('arkanoid', 'ARKANOID', true)` en `games`. Se aplica con la herramienta MCP `apply_migration`.
- Nuevo motor `app/_games/arkanoid.ts`, que exporta `createArkanoid(canvas, callbacks)`. Es un port de `game.js` y `levels.js` de la referencia: misma paleta, pelota, colisiones, puntuación (10 pts por bloque), 3 vidas y los 5 niveles con sus patrones de bloques y multiplicadores de velocidad. Se redibuja todo con formas y gradientes de Canvas 2D en vez del spritesheet original.
- Registro del motor en `ENGINES` (`app/_games/registry.ts`).
- Nueva entrada `ARKANOID` en `GAMES` (`app/_lib/data.ts`), en la posición 1 (justo tras `ASTEROIDS`).
- Nueva portada CSS `.cover-arkanoid` en `app/globals.css`, solo con gradientes y pseudoelementos: una grilla de bloques de colores (rojo, amarillo, cian, magenta, rosa y verde) sobre fondo negro, con una paleta blanca y una pelota pequeña en la parte inferior.
- Actualización de `CLAUDE.md` ("Estado del proyecto" y "Arquitectura").

**Fuera:**

- Reutilizar o modificar la entrada simulada `bloque-buster` (el rompe-bloques simulado del catálogo) y cualquier otro juego, salvo el cambio de posición de los juegos que quedan detrás de `ARKANOID`.
- Control por ratón: el original mueve la paleta con el ratón (con flechas como alternativa); la plataforma es solo teclado, así que el motor se queda únicamente con `←`/`→`.
- El selector de nivel por clic del overlay de pausa original (botones 1–5): la pausa es de la plataforma (`P`/`Esc`/botón PAUSA) y el motor no puede ofrecer su propia interacción durante la pausa.
- Sonido: los dos efectos (`ball-bounce.mp3`, `break-sound.mp3`) de la referencia. Ningún motor de la plataforma tiene audio.
- El spritesheet (`assets/spritesheet-breakout.png`) y sus assets: todo se redibuja con vectores, sin copiar imágenes a `public/`.
- Una pantalla de "victoria" propia: al limpiar el nivel 5, el motor dispara `onGameOver` igual que al perder la tercera vida, y se abre el modal "FIN DEL JUEGO" habitual.
- Autenticación, `user_id`, antitrampas y moderación de nombres: el guardado sigue siendo anónimo, como en el spec 06.
- Datos reales en `GameCard`, la home y la biblioteca.
- Modificar `references/started-games/04-arkanoid`.
- Suite de tests (el proyecto no tiene ninguna configurada).

## Modelo de datos

Entrada nueva del catálogo, con el tipo `Game` existente:

```ts
// app/_lib/data.ts — posición 1 de GAMES (tras ASTEROIDS)
{
  id: "arkanoid",
  title: "ARKANOID",
  short: "Rebota la pelota y destruye las filas de bloques antes de perder tus tres vidas.",
  long: "Controla una paleta en la base de la pantalla y rebota una pelota para romper filas de bloques de colores. Cada vez que despejas el tablero pasas al siguiente de los cinco niveles, la pelota se acelera un poco más y los patrones de bloques cambian. Pierdes una vida si la pelota cae por debajo de la paleta; el juego termina a la tercera.",
  cat: "ARCADE",
  cover: "cover-arkanoid",
  color: "magenta",
  best: 0,
  plays: "0",
}
```

Fila nueva de `games`, en una migración nueva. Nunca se edita la de los specs anteriores:

```sql
insert into public.games (id, title, playable) values ('arkanoid', 'ARKANOID', true);
```

Niveles del motor (constante interna de `arkanoid.ts`, port literal de `levels.js`):

```ts
type ArkanoidLevel = {
  speedMultiplier: number; // 1.00, 1.10, 1.21, 1.33, 1.46
  blocks: { col: number; row: number; color: string }[]; // grilla 10 cols x 6 filas
};
```

- Nivel 1: parrilla completa 10×6 (una fila por color: rojo, amarillo, cian, magenta, rosa, verde).
- Nivel 2: pirámide centrada (otra combinación de 6 colores por fila, incluido gris).
- Nivel 3: tablero de ajedrez (amarillo en las 3 filas superiores, magenta en las 3 inferiores).
- Nivel 4: filas con huecos (otra combinación de 6 colores).
- Nivel 5: marco exterior más cruz central (cian en el marco y la mayor parte de la cruz, rosa en el cruce).

Convenciones del motor:

- Lienzo lógico de 800×600, igual que el resto de motores.
- Estado encapsulado en la factoría (paleta, pelota, bloques, puntuación, vidas, nivel, estado de partida); callbacks solo cuando el valor cambia, y una vez al crear y al reiniciar (`onScore(0)`, `onLives(3)`, `onLevel(1)`).
- Bucle con `requestAnimationFrame` y `dt` en segundos, acotado a 0,05 s como en `asteroids.ts` (el original no acota `dt`, lo que en un frame largo dejaría pasar la pelota a través de la paleta o de un bloque).
- Controles: `←`/`→` mueven la paleta a 400 px/s (constante `PADDLE_SPEED` del original), leída como tecla mantenida (igual que el empuje de Asteroids). Sin ratón. `P` y `Esc` quedan para la pausa de la plataforma.
- Reglas:
  - Romper un bloque suma 10 puntos y invierte `vy` de la pelota; se resuelve como máximo un bloque por frame, igual que el original.
  - La pelota rebota en las paredes izquierda, derecha y superior, y en la paleta (incluido el margen de 8 px bajo la paleta del original).
  - Si la pelota cae por debajo de `y = 600`, se pierde una vida y la pelota se reposiciona sobre la paleta; a la tercera vida perdida, fin de partida.
  - Al destruir todos los bloques del nivel actual se pasa al siguiente (hasta el 5); al limpiar el nivel 5, fin de partida con la puntuación acumulada, igual que al perder la última vida.
- Paleta: 81×14 px (valor real de `paddle.w` en `game.js`; el `CLAUDE.md` de la referencia documenta 162×14, que es el tamaño del sprite original, no el de la paleta en juego — manda el código). Pelota 16×16 px.
- Velocidad base de la pelota: `vx = 200 * multiplicador`, `vy = -300 * multiplicador`, igual que `BASE_BALL_VX`/`BASE_BALL_VY` del original.
- El canvas no dibuja HUD, `GAME OVER` ni la pantalla de victoria del original. Los bloques, la paleta y la pelota se dibujan con formas y gradientes de Canvas 2D (sin spritesheet); al romper un bloque se muestra un efecto visual breve (destello o partículas del color del bloque) en vez de la animación de 4 frames del original.

## Plan de implementación

1. **Fila en `games`.** Escribir `supabase/migrations/<versión>_add_arkanoid_game.sql`.
   - **Pedir confirmación explícita al usuario** antes de aplicarlo con `apply_migration`, porque escribe en el proyecto remoto.
   - Renombrar el fichero con la versión que devuelve `list_migrations`.
   - Comprobar con `list_tables` y `get_advisors` (seguridad).
   - La app no cambia: `arkanoid` todavía no está en `GAMES`.
2. **Entidades del motor.** Crear `app/_games/arkanoid.ts` con las constantes (dimensiones de paleta/pelota/bloques, velocidades), los 5 niveles (port de `levels.js`) y las utilidades de colisión AABB, tipadas y sin globales. Compila y pasa lint; aún no se usa.
3. **Motor completo.** En el mismo fichero, exportar `createArkanoid(canvas, callbacks)`:
   - `update` (movimiento de paleta y pelota, rebotes, colisión con bloques, pérdida de vida, cambio de nivel) y `draw` (paleta, pelota, bloques y efecto de rotura, sin HUD).
   - Bucle rAF con `dt` acotado.
   - Teclado con las reglas de captura de `app/_games/asteroids.ts` (`←`/`→` como tecla mantenida).
   - `pause`, `resume`, `restart`, `end` y `destroy`.
   - Aún no está registrado.
4. **Catálogo y portada.** Añadir `ARKANOID` a `GAMES` en la posición 1 y `.cover-arkanoid` a `globals.css`.
   - `/juegos/arkanoid` ya muestra el leaderboard real vacío (`SÉ EL PRIMERO EN LA TABLA`).
   - `/juegos/arkanoid/jugar` sigue con la simulación y su aviso `PARTIDA DE PRUEBA · NO SE GUARDA`.
5. **Registro.** Añadir `arkanoid` a `ENGINES`. `/juegos/arkanoid/jugar` monta el motor y el modal guarda con `saveScore()`.
6. **Documentación del proyecto.** Actualizar `CLAUDE.md`: juegos con motor y juegos simulados con los recuentos corregidos, y el motor `arkanoid` con su fila `playable`.

## Criterios de aceptación

- [ ] `list_tables` muestra `games` con la fila `arkanoid` y `playable = true`, y `supabase/migrations/` contiene el SQL aplicado con la versión de `list_migrations`.
- [ ] `get_advisors` (seguridad) no reporta avisos nuevos.
- [ ] `ARKANOID` aparece en `/biblioteca`, en el filtro `ARCADE`, en la home (segundo lugar de "JUEGOS DISPONIBLES AHORA") y en `/juegos/arkanoid` con la portada `.cover-arkanoid`, distinta de `.cover-bricks` y de las demás.
- [ ] La pestaña por defecto de `/salon` sigue siendo ASTEROIDS; ARKANOID aparece como segunda pestaña.
- [ ] GLOTÓN deja de aparecer en la vista previa de 6 juegos de la home (sale ARKANOID a ocupar el segundo lugar).
- [ ] `/juegos/arkanoid/jugar` muestra un `<canvas>` dentro de `.crt-screen` y no contiene `.game-arena`.
- [ ] Al empezar, el HUD muestra `0`, `♥ ♥ ♥` y `01`, con la paleta centrada, la pelota sobre ella y los 60 bloques del nivel 1 (parrilla 10×6).
- [ ] `←` y `→` mueven la paleta sin desplazar la página; la paleta no sale de los límites del lienzo.
- [ ] Romper un bloque suma exactamente 10 puntos al HUD y el bloque desaparece.
- [ ] La pelota rebota en las paredes izquierda, derecha y superior, y en la paleta, sin atravesarlas.
- [ ] Si la pelota cae por debajo de la paleta, el HUD baja una vida y la pelota se reposiciona sobre la paleta sin terminar la partida (salvo que fuera la última vida).
- [ ] Al perder la tercera vida aparece el modal "FIN DEL JUEGO" con la misma puntuación que el HUD.
- [ ] Al romper los 60 bloques de un nivel, el HUD sube de nivel y aparece el patrón de bloques del siguiente nivel (pirámide, ajedrez, filas con huecos o marco+cruz, según corresponda).
- [ ] Al limpiar el nivel 5, aparece el modal "FIN DEL JUEGO" con la puntuación acumulada, igual que al perder la última vida.
- [ ] El botón PAUSA, `P` y `Esc` detienen y reanudan la partida (la pelota y la paleta quedan inmóviles) y alternan el texto PAUSA/REANUDAR; no aparece ningún selector de nivel clicable.
- [ ] Cambiar a otra pestaña del navegador y volver deja la partida en pausa.
- [ ] Pulsar PAUSA con el ratón, reanudar y pulsar `←`/`→` mueve la paleta y no vuelve a pausar.
- [ ] El botón FIN abre el modal "FIN DEL JUEGO" con la puntuación del HUD y congela el juego.
- [ ] Escribir iniciales (incluido un espacio) en el modal no mueve la paleta ni desplaza la página.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'arkanoid'`, el nombre en mayúsculas y la puntuación del modal.
- [ ] Tras guardar, la puntuación aparece en su posición en `/juegos/arkanoid` y en la pestaña ARKANOID de `/salon`. `Mejor global` y `Partidas` coinciden con `max(score)` y `count(*)`.
- [ ] Con `scores` vacío para `arkanoid`, `/juegos/arkanoid` y `/salon` muestran el estado vacío sin errores.
- [ ] JUGAR DE NUEVO vuelve al estado inicial: `0`, `♥ ♥ ♥`, `01` y el nivel 1 recargado.
- [ ] Con `next dev` (StrictMode) una sola pulsación de flecha mueve la paleta a velocidad normal y no hay dos bucles activos.
- [ ] Al salir de `/jugar`, el bucle se cancela y los listeners se retiran: en `/juegos/arkanoid` las flechas vuelven a desplazar la página.
- [ ] `/juegos/asteroids/jugar` y `/juegos/tetris/jugar` se comportan igual que antes.
- [ ] `/juegos/bloque-buster/jugar` (juego simulado) conserva `.game-arena`, el HUD completo y el aviso `PARTIDA DE PRUEBA · NO SE GUARDA`.
- [ ] Con la publishable key, un `INSERT` en `scores` para un juego con `playable = false` se sigue rechazando.
- [ ] La consola del navegador no muestra errores al cargar `/juegos/arkanoid/jugar` ni durante una partida completa, incluida al menos una subida de nivel.
- [ ] `git status` no muestra cambios bajo `references/`, y `package.json` no cambia.
- [ ] Las filas de prueba de `scores` se han borrado con `execute_sql`, con confirmación explícita del usuario antes de borrar.
- [ ] `CLAUDE.md` menciona el motor `arkanoid` y los recuentos de juegos actualizados.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **Entrada nueva `arkanoid`, no reutilizar `bloque-buster`.** Motivo: `bloque-buster` es la entrada simulada del catálogo y conserva su texto y su simulación en `/jugar`; Arkanoid es un juego real con identidad propia, como ya ocurrió con `asteroids` frente a `rocas`.
- **`id: "arkanoid"`, `title: "ARKANOID"`, manteniendo el nombre de marca.** Motivo: ya hay precedente en este catálogo (`TETRIS`). Descartado: título genérico `ROMPEBLOQUES`, que habría evitado la marca pero rompe la coherencia con `TETRIS`.
- **Posición 1 (justo tras `ASTEROIDS`).** Motivo: es el segundo juego real de la plataforma y gana visibilidad en la home. Contrapartida: GLOTÓN sale de la vista previa de 6 juegos de la home (pasa al puesto 7).
- **`color: "magenta"`.** Motivo: evita coincidir con el cian de `bloque-buster`, el simulado más parecido, y con `asteroids`.
- **`cat: "ARCADE"`.** Motivo: es la misma categoría que `bloque-buster`, el simulado del mismo género.
- **`best: 0` y `plays: "0"`.** Motivo: las tarjetas no leen la BD y una cifra inventada contradice al ranking real, igual que se decidió para `TETRIS`.
- **Un fichero por juego (`app/_games/arkanoid.ts`) con el estado encapsulado en la factoría.** Motivo: es el patrón de `asteroids.ts` y `tetris.ts`, compatible con StrictMode y reinicios.
- **Manda el código de la referencia.** El `CLAUDE.md` de `references/started-games/04-arkanoid` documenta `paddle.w: 162`, pero `game.js` inicializa y usa `paddle.w = 81` en todo momento (162×14 es el tamaño del sprite original, no el de la paleta en juego). Se porta el valor real del código, 81 px.
- **Control solo con `←`/`→`, sin ratón.** Motivo: la plataforma es "solo teclado" (supuesto fijo), y el original ya ofrecía las flechas como alternativa al ratón. Es un ajuste del motor, no una ampliación de la plataforma. Descartado: añadir listeners de ratón al canvas (ampliación de plataforma no justificada por este único juego).
- **Se elimina el selector de nivel por clic del overlay de pausa.** Motivo: la pausa (incluida su interfaz) es de la plataforma; el motor no dibuja ni gestiona su propia pausa. Descartado: mantenerlo como una interacción adicional durante la pausa de la plataforma, que rompería el contrato de `pause`/`resume`.
- **Victoria tras el nivel 5 tratada como fin de partida normal (`onGameOver`).** Motivo: la plataforma solo tiene un modal de fin de partida; no hay equivalente de "pantalla de victoria" en el HUD. Descartado: reiniciar en bucle desde el nivel 1, que cambiaría el final del juego respecto al original.
- **Sin sonido.** Motivo: ningún motor de la plataforma tiene audio; los dos efectos de la referencia (`ball-bounce.mp3`, `break-sound.mp3`) quedan fuera.
- **Gráficos con vectores (gradientes y formas de Canvas 2D), sin el spritesheet original.** Motivo: mantiene el patrón de `asteroids.ts` y `tetris.ts` de un solo fichero sin assets externos. La animación de explosión de 4 frames del spritesheet se sustituye por un efecto visual breve con formas. Descartado: copiar `spritesheet-breakout.png` a `public/` y usarlo, que habría sido más fiel visualmente pero introduce un asset nuevo fuera del patrón.
- **5 niveles portados 1:1** (patrones de bloques y multiplicadores de velocidad ×1.00 a ×1.46 de `levels.js`). Motivo: es un port, no un rediseño.
- **`dt` acotado a 0,05 s**, como en `asteroids.ts`. Motivo: el original no lo acota, y un frame largo (pestaña recién visible, dispositivo lento) dejaría pasar la pelota a través de la paleta o de un bloque sin detectar la colisión. Es la única desviación deliberada del original, igual que el rozamiento normalizado de Asteroids.
- **Migración nueva con `INSERT`.** Motivo: una migración aplicada nunca se edita. El juego solo admite puntuaciones cuando su fila tiene `playable = true`.
- **El registro en `ENGINES` es el último paso.** Motivo: así nunca hay un estado intermedio en el que el modal intente guardar en un juego sin fila `playable`.
- **Guardado anónimo y sin antitrampas,** como en el spec 06.

## Riesgos identificados

| Riesgo                                                                                     | Mitigación                                                                                                                   |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| `ENGINES` (código) y `playable` (BD) divergen.                                             | La migración va antes del registro, y los criterios comprueban la fila y el guardado.                                        |
| Sin acotar `dt`, un frame largo deja pasar la pelota a través de la paleta o un bloque.    | `dt` acotado a 0,05 s, como en `asteroids.ts`. Cubierto por un criterio de rebotes.                                          |
| Tras pulsar PAUSA con el ratón, el botón conserva el foco.                                 | `/jugar` ya hace `blur()`, y el motor hace `preventDefault` de `←`/`→` mientras se juega. Cubierto por un criterio.          |
| Las teclas capturadas rompen el campo de iniciales del modal.                              | El motor ignora `<input>`, `<textarea>` y `contentEditable`, y no captura en pausa ni tras el fin. Cubierto por un criterio. |
| StrictMode deja dos bucles o dos juegos de listeners.                                      | `destroy()` idempotente y completo. Cubierto por un criterio.                                                                |
| Sin ratón, la paleta se siente menos precisa que en el original.                           | Aceptado: es el supuesto fijo "solo teclado" de la plataforma, igual que en Asteroids y Tetris.                              |
| La migración se aplica al remoto sin entorno de pruebas.                                   | Revisar el SQL, pedir confirmación, y comprobar con `list_tables` y `get_advisors`.                                          |
| Las filas de prueba quedan en la tabla real.                                               | Borrarlas con `execute_sql`, con confirmación. Cubierto por un criterio.                                                     |
| GLOTÓN sale de la vista previa de 6 juegos de la home al insertar ARKANOID en el puesto 1. | Cambio aceptado y documentado en las decisiones; mismo precedente que ROCAS en el spec 05.                                   |

## Lo que **no** entra en este spec

- Cambios en `bloque-buster` o en cualquier otro juego del catálogo, salvo el desplazamiento de posición.
- Control por ratón y el selector de nivel por clic del overlay de pausa original.
- Sonido y el spritesheet original.
- Una pantalla de "victoria" distinta del modal de fin de partida habitual.
- Autenticación, antitrampas y moderación.
- Datos reales en `GameCard`, la home y la biblioteca.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
