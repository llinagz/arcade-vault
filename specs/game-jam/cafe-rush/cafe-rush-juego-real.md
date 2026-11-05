# Game jam "juego sobre café" · Ángulo ARCADE de reflejos puros · CAFÉ RUSH: juego jugable con leaderboard real

**Estado:** Borrador
**Depende de:** 05, 06
**Fecha:** 2026-11-03

**Objetivo:** Crear el juego CAFÉ RUSH (sin referencia de código: no existe ninguna carpeta en `references/started-games/` para este concepto) como motor TypeScript sobre canvas y publicarlo como la entrada `CAFÉ RUSH` del catálogo, jugable en `/juegos/cafe-rush/jugar`, con sus puntuaciones guardadas en Supabase y su leaderboard real en `/juegos/cafe-rush` y `/salon`.

## Alcance

**Dentro:**

- Migración `supabase/migrations/<versión>_add_cafe_rush_game.sql` que inserta `('cafe-rush', 'CAFÉ RUSH', true)` en `games`. Se aplica con la herramienta MCP `apply_migration`.
- Nuevo motor `app/_games/cafe-rush.ts`, que exporta `createCafeRush(canvas, callbacks)`. Implementa las reglas descritas en el modelo de datos: 4 estaciones de mostrador, pedidos con temporizador de paciencia, combo por racha y vidas estándar de la plataforma.
- Registro del motor en `ENGINES` (`app/_games/registry.ts`), como último paso del plan.
- Nueva entrada `CAFÉ RUSH` en `GAMES` (`app/_lib/data.ts`), en la posición 2 (justo después de `ARKANOID`).
- Nueva portada CSS `.cover-cafe-rush` en `app/globals.css`, solo con gradientes y pseudoelementos: fondo oscuro de cafetería nocturna, cuatro tazas de vapor estilizadas sobre un mostrador, con un resplandor amarillo de neón y un anillo de cuenta atrás parcialmente consumido sobre una de ellas.
- Actualización de `CLAUDE.md` ("Estado del proyecto" y "Arquitectura").

**Fuera:**

- Reutilizar o modificar cualquier entrada existente del catálogo, salvo el cambio de posición que provoca la inserción. No hay ninguna entrada simulada de temática cafetería que deba evitarse o retirarse.
- Clasificar, combinar o emparejar tipos de bebida: el icono de la taza es cosmético y no afecta a qué tecla hay que pulsar. La única señal que importa es **en qué estación** aparece el pedido, nunca de qué tipo es; eso es intencional para no invadir el ángulo de puzzle/lógica de esta misma ronda de game jam.
- Proyectiles, patrones de disparo o enemigos con trayectoria: no hay nada que disparar ni esquivar balas; eso es el ángulo del shooter de esta misma ronda.
- Múltiples estaciones por fila (versiones horizontales/verticales tipo rítmico con notas que se desplazan): los pedidos aparecen y se resuelven en el sitio, sin desplazamiento en pantalla, para mantener el motor simple y el foco en el tiempo de reacción puro.
- Controles táctiles, ratón y sonido.
- Autenticación, `user_id`, antitrampas y moderación de nombres: el guardado sigue siendo anónimo, como en el spec 06.
- Datos reales en `GameCard`, la home y la biblioteca.
- Modificar `references/started-games/`.
- Suite de tests (el proyecto no tiene ninguna configurada).

## Modelo de datos

Entrada nueva del catálogo, con el tipo `Game` existente:

```ts
// app/_lib/data.ts — posición 2 de GAMES (justo tras ARKANOID)
{
  id: "cafe-rush",
  title: "CAFÉ RUSH",
  short: "Sirve los pedidos de la barra antes de que la paciencia del cliente llegue a cero.",
  long: "Cuatro estaciones de mostrador, un turno interminable. En cada una aparece un pedido con un anillo de paciencia que se agota en segundos: pulsa la tecla de esa estación antes de que el cliente se vaya. Sirve rachas seguidas para multiplicar tu puntuación, pero un pedido perdido o una tecla equivocada te cuesta una vida. Cada pocos pedidos servidos la cafetería aprieta el ritmo.",
  cat: "ARCADE",
  cover: "cover-cafe-rush",
  color: "yellow",
  best: 0,
  plays: "0",
}
```

Fila nueva de `games`, en una migración nueva. Nunca se edita la de los specs anteriores:

```sql
insert into public.games (id, title, playable) values ('cafe-rush', 'CAFÉ RUSH', true);
```

No hay cambios de contrato ni de registro: `cafe-rush` encaja en los supuestos fijos de la plataforma sin ampliarla (ver "Decisiones tomadas y descartadas").

Convenciones del motor:

- Lienzo lógico de 800×600, sin ampliar. Un mostrador horizontal ocupa la mitad inferior del lienzo (aprox. `y = 420` a `y = 560`), dividido en 4 estaciones iguales repartidas a lo ancho (centros en `x = 100, 300, 500, 700`), cada una dibujada como una taza con asa y un platillo. Cuando una estación tiene un pedido activo, sobre la taza se dibuja un anillo de cuenta atrás (arco que se vacía en sentido horario) cuyo color pasa de amarillo a rojo en el último 25% de su tiempo.
- Estado encapsulado en la factoría (estaciones, pedidos activos, temporizadores, puntuación, vidas, nivel, racha, totales servidos, estado de pausa/fin); callbacks solo cuando el valor cambia, y una vez al crear y al reiniciar: `onScore(0)`, `onLives(3)`, `onLevel(1)`.
- Bucle con `requestAnimationFrame`, `dt` en segundos acotado a 0,05 s. Cada estación con pedido activo resta `dt` a su propio temporizador de paciencia; un acumulador independiente controla el intervalo de generación de pedidos nuevos.
- Controles: las 4 flechas, una por estación, en el orden convencional de los juegos de ritmo (de izquierda a derecha en pantalla): `ArrowLeft` → estación 1, `ArrowDown` → estación 2, `ArrowUp` → estación 3, `ArrowRight` → estación 4. Una acción por pulsación (`justPressed`, ignora la autorrepetición del sistema operativo). Teclas capturadas con `preventDefault`: `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ArrowDown`. `P` y `Esc` quedan para la pausa de la plataforma.
- Reglas de generación: al empezar la partida se genera un pedido inmediato en una estación aleatoria. A partir de ahí, cada `spawnInterval = max(0.5, 1.6 - (nivel - 1) * 0.08)` segundos se intenta generar un pedido nuevo en una estación libre elegida al azar, solo si el número de pedidos activos simultáneos es menor que `maxConcurrente = min(4, 1 + floor((nivel - 1) / 3))` (nivel 1-3 → máximo 1 pedido a la vez; nivel 4-6 → máximo 2; nivel 7-9 → máximo 3; nivel 10 o superior → máximo 4, las 4 estaciones a la vez). Un pedido nuevo nunca se genera en una estación que ya tiene uno activo.
- Paciencia de cada pedido: `timeout = max(0.9, 2.5 - (nivel - 1) * 0.12)` segundos desde que se genera, fijado en el momento de generarlo (no cambia a mitad de pedido aunque suba el nivel mientras está activo).
- Pulsar la tecla de una estación **con un pedido activo** antes de que su temporizador llegue a 0 lo sirve: el pedido desaparece, `rachaActual` se incrementa en 1, se suman `10 * multiplicador` puntos al marcador, donde `multiplicador = min(5, 1 + floor(rachaActual_antes_de_incrementar / 5))` (racha 0-4 → ×1 = 10 pts, 5-9 → ×2 = 20 pts, 10-14 → ×3 = 30 pts, 15-19 → ×4 = 40 pts, 20 o más → ×5 = 50 pts, tope). `totalServidos` se incrementa en 1.
- Pulsar la tecla de una estación **sin pedido activo** (mostrador vacío en ese lado) es un fallo: se resta 1 vida, `rachaActual` vuelve a 0, no cambia la puntuación.
- Si el temporizador de un pedido llega a 0 sin haberse servido, el pedido desaparece (el cliente se va), se resta 1 vida y `rachaActual` vuelve a 0.
- Niveles: `nivel = floor(totalServidos / 12) + 1`. Subir de nivel acelera `spawnInterval`, reduce `timeout` y, a partir de los umbrales de `maxConcurrente`, permite más pedidos simultáneos (ver reglas de generación). No hay tope de nivel.
- Vidas: 3 al empezar y al reiniciar, como en toda la plataforma. Al llegar a 0 vidas, fin de partida: se dispara `onGameOver` una sola vez con la puntuación acumulada, sin importar si el motivo fue un pedido vencido o una tecla equivocada.
- El canvas no dibuja HUD de puntuación, vidas ni nivel, ni `GAME OVER`. Dibuja el mostrador, las 4 tazas, el anillo de paciencia de cada pedido activo y un contador de racha propio del motor en una esquina (`RACHA 07`), que no tiene equivalente en el HUD de la plataforma.

## Plan de implementación

1. **Fila en `games`.** Escribir `supabase/migrations/<versión>_add_cafe_rush_game.sql`.
   - **Pedir confirmación explícita al usuario** antes de aplicarlo con `apply_migration`, porque escribe en el proyecto remoto.
   - Renombrar el fichero con la versión que devuelve `list_migrations`.
   - Comprobar con `list_tables` y `get_advisors` (seguridad).
   - La app no cambia: `cafe-rush` todavía no está en `GAMES`.
2. **Entidades del motor.** Crear `app/_games/cafe-rush.ts` con las constantes (posiciones de las 4 estaciones, fórmulas de `spawnInterval`, `timeout` y `maxConcurrente`, puntos base y tabla de multiplicador por racha), el tipo de estado de una estación (vacía / con pedido activo y su temporizador) y las utilidades de generación y resolución de pedidos, tipadas y sin globales. Compila y pasa lint; aún no se usa.
3. **Motor completo.** En el mismo fichero, exportar `createCafeRush(canvas, callbacks)`:
   - `update` (generación de pedidos, descuento de temporizadores, resolución de teclas pulsadas, puntuación, racha, vidas, nivel, fin de partida) y `draw` (mostrador, tazas, anillos de paciencia, contador de racha) sin HUD.
   - Bucle rAF con `dt` acotado.
   - Teclado con las reglas de captura de `app/_games/asteroids.ts` (ignorar `<input>`/`<textarea>`/`contentEditable`, no capturar en pausa ni tras el fin, limpiar `justPressed` al pausar/reanudar/reiniciar).
   - `pause`, `resume`, `restart` (vuelve a 0 puntos, 3 vidas, nivel 1, racha 0, mostrador vacío), `end` y `destroy`, todos idempotentes donde corresponde.
   - Aún no está registrado.
4. **Catálogo y portada.** Añadir `CAFÉ RUSH` a `GAMES` en la posición 2 y `.cover-cafe-rush` a `globals.css`.
   - `/juegos/cafe-rush` ya muestra el leaderboard real vacío (`SÉ EL PRIMERO EN LA TABLA`).
   - `/juegos/cafe-rush/jugar` responde `notFound()` hasta este punto, porque `cafe-rush` no existe todavía en `GAMES`.
5. **Registro.** Añadir `cafe-rush: { factory: createCafeRush }` a `ENGINES` (sin `showLives`, porque usa el valor por defecto `true`). `/juegos/cafe-rush/jugar` monta el motor y el modal guarda con `saveScore()`.
6. **Documentación del proyecto.** Actualizar `CLAUDE.md`:
   - Juegos con motor (pasarían a ser 4: `asteroids`, `tetris`, `arkanoid`, `cafe-rush`) y juegos simulados, con los recuentos corregidos.
   - El motor `cafe-rush` y su fila `playable`.

## Criterios de aceptación

- [ ] `list_tables` muestra `games` con la fila `cafe-rush` y `playable = true`, y `supabase/migrations/` contiene el SQL aplicado con la versión de `list_migrations`.
- [ ] `get_advisors` (seguridad) no reporta avisos nuevos.
- [ ] `CAFÉ RUSH` aparece en `/biblioteca`, en el filtro `ARCADE` y en `/juegos/cafe-rush` con la portada `.cover-cafe-rush`, distinta de las demás.
- [ ] `CAFÉ RUSH` ocupa la posición 2 de `GAMES` (justo tras ARKANOID) y aparece en la vista previa de la home (`slice(0, 6)` sobre los juegos jugables); como solo hay 4 juegos jugables tras esta migración, ningún otro juego sale de esa vista previa.
- [ ] La pestaña por defecto de `/salon` sigue siendo ASTEROIDS (no cambia al insertar CAFÉ RUSH en la posición 2).
- [ ] `/juegos/cafe-rush/jugar` muestra un `<canvas>` dentro de `.crt-screen` y no contiene `.game-arena`.
- [ ] Al empezar, el HUD muestra `0`, `♥ ♥ ♥` y `01`, y el mostrador aparece con un pedido ya activo en una de las 4 estaciones (generado de inmediato al crear la partida).
- [ ] `ArrowLeft`, `ArrowDown`, `ArrowUp` y `ArrowRight` actúan sobre las estaciones 1 a 4 (de izquierda a derecha en pantalla) y ninguna desplaza la página.
- [ ] Servir un pedido con racha 0 (la primera pulsación correcta de la partida) suma exactamente 10 puntos al HUD y el anillo de paciencia de esa estación desaparece.
- [ ] Tras 5 pedidos servidos seguidos sin ningún fallo (racha en 5), el sexto pedido servido suma exactamente 20 puntos; tras 20 servidos seguidos sin fallo, el siguiente suma exactamente 50 puntos (el tope del multiplicador ×5).
- [ ] Dejar que el anillo de paciencia de un pedido llegue a 0 sin pulsar su tecla resta exactamente 1 vida al HUD, el pedido desaparece de esa estación y el siguiente pedido servido vuelve a sumar 10 puntos (la racha se reinició a 0).
- [ ] Pulsar la tecla de una estación sin ningún pedido activo en ella resta exactamente 1 vida al HUD y reinicia la racha a 0, sin cambiar la puntuación.
- [ ] Al llegar a 0 vidas (por un pedido vencido o por una tecla equivocada) aparece el modal "FIN DEL JUEGO" con la misma puntuación que el HUD.
- [ ] Tras servir 12 pedidos en total durante la partida, el HUD de nivel pasa de `01` a `02`; los pedidos generados a partir de ahí agotan su paciencia algo más rápido (de 2,5 s a 2,38 s) y aparecen con algo más de frecuencia (de 1,6 s a 1,52 s entre generaciones).
- [ ] En nivel 1 a 3 nunca hay más de un anillo de paciencia activo a la vez; al alcanzar el nivel 4 (tras 36 pedidos servidos en total) puede haber dos pedidos activos en dos estaciones distintas al mismo tiempo.
- [ ] El botón PAUSA, `P` y `Esc` detienen y reanudan la partida (los anillos de paciencia y la generación de pedidos quedan inmóviles) y alternan el texto PAUSA/REANUDAR.
- [ ] Cambiar a otra pestaña del navegador y volver deja la partida en pausa.
- [ ] Pulsar PAUSA con el ratón, reanudar y pulsar cualquiera de las 4 flechas actúa sobre el mostrador y no vuelve a pausar.
- [ ] El botón FIN abre el modal "FIN DEL JUEGO" con la puntuación del HUD y congela el juego.
- [ ] Escribir iniciales (incluido un espacio) en el modal no sirve ni falla ningún pedido ni desplaza la página.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'cafe-rush'`, el nombre en mayúsculas y la puntuación del modal.
- [ ] Tras guardar, la puntuación aparece en su posición en `/juegos/cafe-rush` y en la pestaña CAFÉ RUSH de `/salon`. `Mejor global` y `Partidas` coinciden con `max(score)` y `count(*)`.
- [ ] Con `scores` vacío para `cafe-rush`, `/juegos/cafe-rush` y `/salon` muestran el estado vacío sin errores.
- [ ] JUGAR DE NUEVO vuelve al estado inicial: `0`, `♥ ♥ ♥`, `01`, racha a 0 y un único pedido activo recién generado.
- [ ] Con `next dev` (StrictMode) una sola pulsación de flecha produce un solo intento de servir (no sirve ni falla dos veces) y no hay dos bucles activos.
- [ ] Al salir de `/jugar`, el bucle se cancela y los listeners se retiran: en `/juegos/cafe-rush` las flechas vuelven a desplazar la página.
- [ ] `/juegos/asteroids/jugar`, `/juegos/tetris/jugar` y `/juegos/arkanoid/jugar` se comportan igual que antes.
- [ ] `/juegos/bloque-buster/jugar` (juego simulado) conserva `.game-arena`, el HUD completo y el aviso `PARTIDA DE PRUEBA · NO SE GUARDA`.
- [ ] Con la publishable key, un `INSERT` en `scores` para un juego con `playable = false` se sigue rechazando.
- [ ] La consola del navegador no muestra errores al cargar `/juegos/cafe-rush/jugar` ni durante una partida completa, incluida al menos una subida de nivel, un pedido vencido, una tecla equivocada y un fin de partida.
- [ ] `git status` no muestra cambios bajo `references/`, y `package.json` no cambia.
- [ ] Las filas de prueba de `scores` se han borrado con `execute_sql`, con confirmación explícita del usuario antes de borrar.
- [ ] `CLAUDE.md` menciona el motor `cafe-rush` y los recuentos de juegos actualizados (4 con motor).
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **Juego nuevo sin referencia de código (`references/started-games/` no tiene ninguna carpeta de este concepto).** Las reglas se definen íntegramente en este spec, igual que ocurrió con Tetris en el spec 07. Valores elegidos para un arcade de reflejos: 4 estaciones fijas, paciencia por pedido entre 2,5 s y 0,9 s según nivel, combo por racha con tope ×5, generación con concurrencia creciente por nivel.
- **El icono de la taza es cosmético, no de clasificación.** Motivo: el ángulo asignado en esta ronda de game jam es reflejos puros, no combinar o clasificar pedidos (eso es el ángulo de puzzle/lógica de otro agente de esta misma ronda). Si el icono de la bebida importara para decidir la tecla, el juego se convertiría en un juego de reconocimiento/clasificación bajo presión, que es un género distinto. Descartado: variar el tipo de bebida por estación y exigir memorizar qué tecla sirve qué bebida.
- **Sin proyectiles ni patrones de enemigos.** Motivo: el ángulo de disparo de patrón vertical es de otro agente de esta misma ronda; CAFÉ RUSH no dispara ni esquiva nada, solo reacciona a tiempo.
- **Entrada nueva `cafe-rush`, sin precedente simulado que reutilizar.** Motivo: no existe ninguna entrada de temática cafetería en el catálogo actual (`GAMES` de `app/_lib/data.ts`), así que no hay riesgo de mezclar dos juegos bajo el mismo `id`, a diferencia de `asteroids`/`rocas` o `tetris`/`caida`.
- **Posición 2 en `GAMES`, justo tras `ARKANOID`.** Motivo: es el cuarto juego real de la plataforma y sigue el mismo patrón de los specs 07 y 08 de insertar el juego real más reciente justo después del anterior. Sin contrapartida visible: tras esta migración solo hay 4 juegos jugables, todos caben en la vista previa de 6 de la home sin desplazar a ninguno. No cambia la pestaña por defecto del salón, que sigue siendo la posición 0 (ASTEROIDS).
- **`color: "yellow"`.** Motivo: transmite energía y cafeína, evita coincidir con el cian de `ARKANOID`/`ASTEROIDS` y con el magenta de `TETRIS`, que son los juegos reales vecinos en el catálogo.
- **`cat: "ARCADE"`.** Motivo: es la categoría que mejor describe un juego de reflejos puros sin lógica de combinación (que sería `PUZZLE`) ni disparo (que sería `SHOOTER`).
- **`best: 0` y `plays: "0"`.** Motivo: las tarjetas no leen la base de datos y una cifra inventada contradice al ranking real, que empieza vacío, igual que se decidió para `TETRIS` y `ARKANOID`.
- **Ninguna ampliación de plataforma.** Motivo: CAFÉ RUSH tiene 3 vidas al empezar, tiene niveles, cabe en el lienzo 800×600 sin romper la proporción 4:3, y usa solo teclado sin chocar con `P`/`Esc`. Encaja en los 4 supuestos fijos de la plataforma sin tocar `app/_games/types.ts`, `app/_games/registry.ts`, `game-canvas.tsx` ni `/jugar`. El contador de racha es "HUD extra" dibujado en el propio canvas (como `DISPARO TRIPLE` en Asteroids o `SIGUIENTE` en Tetris), no un cambio de contrato.
- **4 estaciones fijas en posiciones estáticas, sin pedidos que se desplacen por la pantalla.** Motivo: mantiene el motor simple y el foco en el tiempo de reacción a un estímulo puntual, no en seguir un patrón de movimiento (que acercaría el juego al género rítmico o al shooter). Descartado: pedidos que caen o se deslizan hacia una línea de servicio (más cercano a un juego de ritmo tipo Guitar Hero, con una curva de dificultad distinta a la de un arcade de reflejos clásico).
- **Mapeo de teclas con la convención de juegos de ritmo (`ArrowLeft`, `ArrowDown`, `ArrowUp`, `ArrowRight` de izquierda a derecha en pantalla).** Motivo: es un mapeo reconocible para el jugador y usa las 4 únicas flechas del teclado, sin introducir letras nuevas. Descartado: numerar las estaciones con `Digit1`-`Digit4` (menos intuitivo para un juego de reflejos que se apoya en la posición espacial de las estaciones).
- **Tecla pulsada sobre una estación vacía cuesta una vida, igual que dejar vencer un pedido.** Motivo: sin esta regla, pulsar las 4 flechas en bucle serviría cualquier pedido sin penalización, lo que elimina la precisión que define un arcade de reflejos y lo convertiría en un juego de pura suerte. Descartado: ignorar la pulsación sin penalización (permite machacar teclas sin riesgo) y descartado también ralentizar el combo en vez de restar una vida (penalización demasiado débil para una tecla claramente errónea).
- **Multiplicador de combo con tope ×5 a partir de racha 20.** Motivo: recompensa la precisión sostenida sin que la puntuación se dispare sin límite por partidas muy largas, manteniendo el entero de puntuación cómodamente por debajo del tope de 9 999 999 del `CHECK` de `scores` en sesiones de duración razonable.
- **Niveles por total de pedidos servidos (`floor(totalServidos / 12) + 1`), no por tiempo transcurrido.** Motivo: liga la dificultad al desempeño del jugador, no a un cronómetro fijo, igual que Tetris liga el nivel a las líneas limpiadas y no al tiempo.
- **Concurrencia de pedidos creciente por nivel (de 1 a 4 simultáneos).** Motivo: es la palanca principal de dificultad de un arcade de reflejos con varias estaciones: al principio el jugador atiende una cosa a la vez, y el juego se vuelve progresivamente más caótico sin cambiar las reglas básicas.
- **Un fichero por juego (`app/_games/cafe-rush.ts`) con el estado encapsulado en la factoría.** Motivo: es el patrón de `asteroids.ts`, `tetris.ts` y `arkanoid.ts`, compatible con StrictMode y reinicios.
- **HUD y fin de partida de la plataforma; en el canvas solo quedan los anillos de paciencia y el contador de racha.** Motivo: coherencia con el resto de juegos y reutilización del modal de guardado.
- **Sin sonido.** Motivo: ningún motor de la plataforma tiene audio; sería el elemento más obvio para reforzar la sensación de urgencia, pero queda fuera del alcance de este spec, como en el resto de motores.
- **Migración nueva con `INSERT`.** Motivo: una migración aplicada nunca se edita. El juego solo admite puntuaciones cuando su fila tiene `playable = true`.
- **El registro en `ENGINES` es el último paso.** Motivo: así nunca hay un estado intermedio en el que el modal intente guardar en un juego sin fila `playable`.
- **Guardado anónimo y sin antitrampas,** como en el spec 06.

## Riesgos identificados

| Riesgo                                                                                                                                         | Mitigación                                                                                                                                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ENGINES` (código) y `playable` (BD) divergen.                                                                                                 | La migración va antes del registro, y los criterios comprueban la fila y el guardado.                                                                                                                                                                                     |
| Penalizar la tecla pulsada sobre una estación vacía resulta demasiado punitivo y frustra al jugador.                                           | Es una decisión deliberada para que el juego siga siendo de precisión y no de machacar teclas; documentado en las decisiones y verificable con un criterio exacto. Si tras probarlo se considera excesivo, es un cambio de una condición en `update`, no de arquitectura. |
| La fórmula de concurrencia y de paciencia por nivel resulta injugable (demasiado fácil o imposible) al probarla.                               | Topes documentados en el spec (`maxConcurrente` ≤ 4, `timeout` ≥ 0,9 s, `spawnInterval` ≥ 0,5 s); si se revisa, es un cambio de constantes, no de arquitectura.                                                                                                           |
| Tras pulsar PAUSA con el ratón, el botón conserva el foco.                                                                                     | `/jugar` ya hace `blur()`, y el motor hace `preventDefault` de sus teclas mientras se juega. Cubierto por un criterio.                                                                                                                                                    |
| Las teclas capturadas rompen el campo de iniciales del modal.                                                                                  | El motor ignora `<input>`, `<textarea>` y `contentEditable`, y no captura en pausa ni tras el fin. Cubierto por un criterio.                                                                                                                                              |
| StrictMode deja dos bucles o dos juegos de listeners, sirviendo o fallando un pedido dos veces por pulsación.                                  | `destroy()` idempotente y completo, y `justPressed` limpiado en los puntos correctos. Cubierto por un criterio.                                                                                                                                                           |
| Con 4 temporizadores independientes por estación, un `dt` sin acotar en un frame largo podría vencer varios pedidos de golpe de forma injusta. | `dt` acotado a 0,05 s en cada tick, igual que en `asteroids.ts` y `arkanoid.ts`.                                                                                                                                                                                          |
| La migración se aplica al remoto sin entorno de pruebas.                                                                                       | Revisar el SQL, pedir confirmación, y comprobar con `list_tables` y `get_advisors`.                                                                                                                                                                                       |
| Las filas de prueba quedan en la tabla real.                                                                                                   | Borrarlas con `execute_sql`, con confirmación. Cubierto por un criterio.                                                                                                                                                                                                  |

## Lo que **no** entra en este spec

- Cambios en cualquier otro juego del catálogo, salvo el desplazamiento de posición.
- Clasificación o combinación de tipos de bebida (ángulo de puzzle de esta misma ronda de game jam).
- Proyectiles o patrones de disparo (ángulo de shooter de esta misma ronda de game jam).
- Pedidos que se desplazan por la pantalla (mecánica tipo juego rítmico).
- Controles táctiles, ratón y sonido.
- Autenticación, antitrampas y moderación.
- Datos reales en `GameCard`, la home y la biblioteca.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
