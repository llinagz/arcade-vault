# GJ · PEDIDO PERFECTO: juego jugable con leaderboard real

**Estado:** Borrador
**Depende de:** 05, 06
**Fecha:** 2026-11-03

**Objetivo:** Crear el juego PEDIDO PERFECTO (puzzle de combinar ingredientes de café por secuencia, sin referencia de código) como motor TypeScript sobre canvas y publicarlo como la entrada `PEDIDO PERFECTO` del catálogo, jugable en `/juegos/pedido-perfecto/jugar`, con sus puntuaciones guardadas en Supabase y su leaderboard real en `/juegos/pedido-perfecto` y `/salon`.

## Alcance

**Dentro:**

- Migración `supabase/migrations/<versión>_add_pedido_perfecto_game.sql` que inserta `('pedido-perfecto', 'PEDIDO PERFECTO', true)` en `games`. Se aplica con la herramienta MCP `apply_migration`.
- Nuevo motor `app/_games/pedido-perfecto.ts`, que exporta `createPedidoPerfecto(canvas, callbacks)`. Implementa las reglas descritas en el modelo de datos: tablero de 5 carriles por los que caen ingredientes, una taza que el jugador desliza entre carriles, un ticket de pedido (secuencia de 3 ingredientes) que se sirve atrapándolos en orden, y un contador de fallos que termina la partida al llegar a 3.
- Registro del motor en `ENGINES` (`app/_games/registry.ts`), como última entrada del plan. Usa `showLives: false`, el mismo campo del contrato `GameDefinition` que ya introdujo el spec 07 para Tetris: no es una ampliación nueva de la plataforma, solo otro uso del campo existente.
- Nueva entrada `PEDIDO PERFECTO` en `GAMES` (`app/_lib/data.ts`), en la posición 1 (justo después de `ASTEROIDS`).
- Nueva portada CSS `.cover-pedido-perfecto` en `app/globals.css`, solo con gradientes y pseudoelementos: fondo cálido marrón-crema evocando un mostrador de cafetería, una taza de perfil con espirales de vapor y una nota de ticket asomando a un lado, en tonos amarillo/ámbar.
- Actualización de `CLAUDE.md` ("Estado del proyecto" y "Arquitectura").

**Fuera:**

- Reutilizar o modificar cualquier entrada existente del catálogo, salvo el cambio de posición que provoca la inserción en el puesto 1.
- Los otros dos juegos de esta misma ronda de game jam (`cafe-rush`, de reflejos puros, y `espresso-blast`, de disparo vertical): no comparten motor, fichero ni id con este spec, aunque los tres compartan el tema "café".
- Rotación, combinación espacial o formas tipo tetromino: los ingredientes son celdas sueltas de 1×1, no piezas poligonales.
- Arrastre con ratón o controles táctiles para mover la taza.
- Múltiples tazas o pedidos simultáneos en pantalla a la vez (solo hay un ticket activo y uno en cola).
- Sonido.
- Autenticación, `user_id`, antitrampas y moderación de nombres: el guardado sigue siendo anónimo, como en el spec 06.
- Datos reales en `GameCard`, la home y la biblioteca.
- Modificar `references/`.
- Suite de tests (el proyecto no tiene ninguna configurada).

## Modelo de datos

Entrada nueva del catálogo, con el tipo `Game` existente:

```ts
// app/_lib/data.ts — posición 1 de GAMES (justo tras ASTEROIDS)
{
  id: "pedido-perfecto",
  title: "PEDIDO PERFECTO",
  short: "Sirve el pedido exacto antes de fallar tres veces.",
  long: "Tras el mostrador de una cafetería, los ingredientes caen por sus carriles y tú deslizas la taza que los atrapa. Cada ticket pide tres ingredientes en un orden preciso: atrápalos en esa secuencia para servir el pedido y pasar al siguiente de la cola. Si la taza atrapa el ingrediente equivocado se derrama y sube el contador de fallos; al tercero, se acaba el turno.",
  cat: "PUZZLE",
  cover: "cover-pedido-perfecto",
  color: "yellow",
  best: 0,
  plays: "0",
}
```

Fila nueva de `games`, en una migración nueva. Nunca se edita la de los specs anteriores:

```sql
insert into public.games (id, title, playable) values ('pedido-perfecto', 'PEDIDO PERFECTO', true);
```

Convenciones del motor:

- Lienzo lógico de 800×600 (sin ampliar). El tablero de 5 carriles se dibuja a la izquierda, centrado verticalmente: celdas de 48 px, 5 columnas (240 px de ancho) y 9 filas de caída (432 px) más una franja de captura de 48 px justo debajo donde vive la taza, total 480 px de alto, con un margen de 60 px arriba y abajo dentro del canvas de 600 px (igual patrón de centrado que `tetris.ts`). A la derecha, un panel con tres bloques: `PEDIDO` (el ticket activo, 3 iconos de ingrediente con los ya atrapados resaltados), `SIGUIENTE` (el ticket en cola, 3 iconos atenuados) y `FALLOS X/3`.
- 5 tipos de ingrediente, cada uno con un color/forma fijo dibujado con Canvas 2D (sin imágenes): `ESPRESSO` (círculo marrón oscuro), `LECHE` (círculo blanco/crema), `CARAMELO` (círculo ámbar), `CANELA` (círculo naranja rojizo) y `HIELO` (círculo cian). El mismo color/forma se usa en el carril, en el panel `PEDIDO` y en el panel `SIGUIENTE`, para que el jugador pueda anticipar sin ambigüedad.
- Estado encapsulado en la factoría (carriles con sus ingredientes en caída, columna de la taza, pedido activo y su progreso, pedido en cola, fallos, puntuación, nivel, pedidos servidos, estado de pausa/fin); callbacks solo cuando el valor cambia, y una vez al crear y al reiniciar: `onScore(0)` y `onLevel(1)`. No se invoca `onLives` nunca (`showLives: false`).
- Bucle con `requestAnimationFrame` y `dt` acotado a 0,05 s. Dos acumuladores de paso fijo:
  - **Generación**: cada 1000 ms se intenta generar un ingrediente nuevo en una columna aleatoria entre las que no tengan ya un ingrediente cayendo; si las 5 columnas están ocupadas, ese tick no genera nada.
  - **Gravedad**: cada ingrediente cayendo baja una fila cuando el acumulador de gravedad supera el intervalo del nivel actual (ms): `max(200, 600 - (nivel - 1) * 50)` (nivel 1 → 600 ms por fila, nivel 9 y superiores → 200 ms, tope mínimo). Todos los ingredientes en caída comparten el mismo acumulador y bajan a la vez.
- Controles: `←`/`→` desplazan la taza exactamente una columna por pulsación (`justPressed`, sin repetición: cada pulsación mueve una sola columna, mantener la tecla no repite el movimiento). Teclas capturadas con `preventDefault`: `ArrowLeft`, `ArrowRight`. `P` y `Esc` quedan para la pausa de la plataforma.
- Captura de un ingrediente: cuando un ingrediente en caída avanza de la última fila del tablero (fila 8) a la franja de captura, se evalúa una sola vez contra la columna de la taza en ese instante y desaparece:
  - Si la taza está en esa columna y el ingrediente coincide con el siguiente paso pendiente del pedido activo, el progreso del pedido avanza una posición y se suman `20 × nivel` puntos.
  - Si la taza está en esa columna pero el ingrediente no coincide con el siguiente paso pendiente (incluido el caso de que el pedido ya estuviera completo a la espera de refresco), el progreso del pedido activo vuelve a 0, los fallos suben en 1 y no se suma ningún punto.
  - Si la taza no está en esa columna, el ingrediente se descarta sin afecto alguno: no suma puntos, no cuenta como fallo y no toca el progreso del pedido.
- Al completar los 3 pasos del pedido activo en el orden exacto, se suman `100 × nivel` puntos adicionales (bonificación de pedido servido), el pedido activo pasa a ser el que estaba en `SIGUIENTE`, se genera un nuevo pedido aleatorio para `SIGUIENTE` (3 ingredientes, cada uno elegido independientemente al azar entre los 5 tipos, con repetición permitida) y se incrementa el contador de pedidos servidos.
- Niveles: sube en 1 cada 5 pedidos servidos en toda la partida (nivel = `floor(pedidosServidos / 5) + 1`), lo que acelera la gravedad según la fórmula anterior. No hay tope de nivel.
- Fin de partida: cuando los fallos llegan a 3, se dispara `onGameOver` una sola vez con la puntuación actual. No hay límite de tiempo ni de ingredientes.
- El canvas no dibuja HUD de puntuación ni nivel, ni `GAME OVER`. Solo dibuja el tablero de carriles, la taza, los paneles `PEDIDO` y `SIGUIENTE`, y el contador `FALLOS X/3`.

## Plan de implementación

1. **Fila en `games`.** Escribir `supabase/migrations/<versión>_add_pedido_perfecto_game.sql`.
   - **Pedir confirmación explícita al usuario** antes de aplicarlo con `apply_migration`, porque escribe en el proyecto remoto.
   - Renombrar el fichero con la versión que devuelve `list_migrations`.
   - Comprobar con `list_tables` y `get_advisors` (seguridad).
   - La app no cambia: `pedido-perfecto` todavía no está en `GAMES`.
2. **Entidades del motor.** Crear `app/_games/pedido-perfecto.ts` con las constantes (dimensiones del tablero, los 5 tipos de ingrediente con su color, la fórmula de gravedad, los puntos por captura y por pedido servido), el generador de pedidos aleatorios y las utilidades de evaluación de captura, tipadas y sin globales. Compila y pasa lint; aún no se usa.
3. **Motor completo.** En el mismo fichero, exportar `createPedidoPerfecto(canvas, callbacks)`:
   - `update` (generación de ingredientes, gravedad por acumulador, movimiento de la taza, evaluación de captura, progreso del pedido, fallos, puntuación y nivel) y `draw` (carriles, ingredientes en caída, taza, paneles `PEDIDO`/`SIGUIENTE` y `FALLOS X/3`) sin HUD.
   - Bucle rAF.
   - Teclado con las reglas de captura de `app/_games/asteroids.ts` (ignorar `<input>`/`<textarea>`/`contentEditable`, no capturar en pausa ni tras el fin, limpiar teclas al pausar/reanudar/reiniciar, `justPressed` para `←`/`→`).
   - `pause`, `resume`, `restart` (vuelve a 0 puntos, nivel 1, 0 fallos, tablero vacío, taza centrada, pedidos nuevos), `end` y `destroy`, todos idempotentes donde corresponde.
   - Aún no está registrado.
4. **Catálogo y portada.** Añadir `PEDIDO PERFECTO` a `GAMES` en la posición 1 y `.cover-pedido-perfecto` a `globals.css`.
   - `/juegos/pedido-perfecto` ya muestra el leaderboard real vacío (`SÉ EL PRIMERO EN LA TABLA`).
   - `/jugar` sigue con la simulación y su aviso `PARTIDA DE PRUEBA · NO SE GUARDA`.
5. **Registro.** Añadir `"pedido-perfecto": { factory: createPedidoPerfecto, showLives: false }` a `ENGINES`. `/juegos/pedido-perfecto/jugar` monta el motor, oculta el indicador de vidas y el modal guarda con `saveScore()`.
6. **Documentación del proyecto.** Actualizar `CLAUDE.md`:
   - Juegos con motor y juegos simulados, con los recuentos corregidos.
   - El motor `pedido-perfecto` y su fila `playable`.

## Criterios de aceptación

- [ ] `list_tables` muestra `games` con la fila `pedido-perfecto` y `playable = true`, y `supabase/migrations/` contiene el SQL aplicado con la versión de `list_migrations`.
- [ ] `get_advisors` (seguridad) no reporta avisos nuevos.
- [ ] `PEDIDO PERFECTO` aparece en `/biblioteca`, en el filtro `PUZZLE` y en `/juegos/pedido-perfecto` con la portada `.cover-pedido-perfecto`, distinta de `.cover-tetris` y `.cover-tetro`.
- [ ] `PEDIDO PERFECTO` ocupa la posición 1 de `GAMES` (justo tras ASTEROIDS) y aparece en la vista previa de la home (`slice(0, 6)`); SERPENTINA sale de esa vista previa.
- [ ] La pestaña por defecto de `/salon` sigue siendo ASTEROIDS (no cambia al insertar PEDIDO PERFECTO en la posición 1).
- [ ] `/juegos/pedido-perfecto/jugar` muestra un `<canvas>` dentro de `.crt-screen` y no contiene `.game-arena`.
- [ ] Al empezar, el HUD muestra `0`, el indicador de vidas no aparece (ni corazones ni hueco reservado) y nivel `01`; el canvas muestra un ticket `PEDIDO` con 3 ingredientes, un ticket `SIGUIENTE` con otros 3, la taza centrada y `FALLOS 0/3`.
- [ ] `←`/`→` desplazan la taza exactamente una columna por pulsación cada vez (mantener la tecla pulsada no repite el movimiento); ninguna desplaza la página.
- [ ] Cuando la taza está bajo un ingrediente que llega a la franja de captura y coincide con el siguiente paso del pedido activo, el HUD suma exactamente `20 × nivel` puntos (20 en nivel 1) y el panel `PEDIDO` resalta ese paso como atrapado.
- [ ] Cuando la taza está bajo un ingrediente que no coincide con el siguiente paso pendiente, no se suman puntos, el progreso del pedido activo vuelve a 0 (los pasos resaltados se apagan) y `FALLOS` sube en 1.
- [ ] Dejar pasar un ingrediente por una columna donde la taza no está no suma puntos, no toca el progreso del pedido y no incrementa `FALLOS`.
- [ ] Atrapar los 3 ingredientes del pedido activo en otro orden que el del ticket (aunque sean los mismos 3 ingredientes) cuenta como fallo en el paso que rompe la secuencia, no como pedido servido.
- [ ] Completar el pedido activo en el orden exacto suma `100 × nivel` puntos adicionales a los ya sumados por cada captura (160 puntos en total en nivel 1 por un pedido de 3 pasos), el ticket `SIGUIENTE` pasa a ser el `PEDIDO` activo y aparece un nuevo ticket aleatorio en `SIGUIENTE`.
- [ ] Tras servir 5 pedidos acumulados en la partida, el HUD de nivel pasa de `01` a `02`, y los ingredientes empiezan a caer más rápido (intervalo de gravedad de 600 ms a 550 ms por fila).
- [ ] Si los fallos llegan a 3 (`FALLOS 3/3`), aparece el modal "FIN DEL JUEGO" con la misma puntuación que el HUD, sin que el canvas dibuje ningún texto de fin.
- [ ] El botón PAUSA, `P` y `Esc` detienen y reanudan la partida (los ingredientes dejan de caer y la taza queda inmóvil) y alternan el texto PAUSA/REANUDAR.
- [ ] Cambiar a otra pestaña del navegador y volver deja la partida en pausa.
- [ ] Pulsar PAUSA con el ratón, reanudar y pulsar `←`/`→` mueve la taza y no vuelve a pausar.
- [ ] El botón FIN abre el modal "FIN DEL JUEGO" con la puntuación del HUD y congela el juego.
- [ ] Escribir iniciales (incluido un espacio) en el modal no mueve la taza ni desplaza la página.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'pedido-perfecto'`, el nombre en mayúsculas y la puntuación del modal.
- [ ] Tras guardar, la puntuación aparece en su posición en `/juegos/pedido-perfecto` y en la pestaña PEDIDO PERFECTO de `/salon`. `Mejor global` y `Partidas` coinciden con `max(score)` y `count(*)`.
- [ ] Con `scores` vacío para `pedido-perfecto`, `/juegos/pedido-perfecto` y `/salon` muestran el estado vacío sin errores.
- [ ] JUGAR DE NUEVO vuelve al estado inicial: puntuación `0`, nivel `01`, `FALLOS 0/3`, taza centrada, tablero vacío y sin indicador de vidas.
- [ ] Con `next dev` (StrictMode) una sola pulsación de `←`/`→` mueve la taza una sola columna y no hay dos bucles activos.
- [ ] Al salir de `/jugar`, el bucle se cancela y los listeners se retiran: en `/juegos/pedido-perfecto` las flechas vuelven a desplazar la página.
- [ ] `/juegos/asteroids/jugar`, `/juegos/tetris/jugar` y `/juegos/arkanoid/jugar` se comportan igual que antes.
- [ ] `/juegos/duelo-pixel/jugar` (juego simulado) conserva `.game-arena`, el HUD completo (vidas y nivel) y el aviso `PARTIDA DE PRUEBA · NO SE GUARDA`.
- [ ] Con la publishable key, un `INSERT` en `scores` para un juego con `playable = false` se sigue rechazando.
- [ ] La consola del navegador no muestra errores al cargar `/juegos/pedido-perfecto/jugar` ni durante una partida completa, incluido al menos un pedido servido y al menos un fallo.
- [ ] `git status` no muestra cambios bajo `references/`, y `package.json` no cambia.
- [ ] Las filas de prueba de `scores` se han borrado con `execute_sql`, con confirmación explícita del usuario antes de borrar.
- [ ] `CLAUDE.md` menciona el motor `pedido-perfecto` y los recuentos de juegos actualizados.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **Ángulo puzzle de la ronda de game jam: combinar y clasificar con calma, no reflejo puro.** El jugador planifica el movimiento de la taza mirando el ticket activo y los ingredientes que ya se ven caer; dejar pasar un ingrediente sin la taza debajo no penaliza, así que no hay urgencia de reaccionar a cada tile, solo de posicionarse a tiempo para el siguiente paso de la secuencia. Descartado: un modo donde cualquier ingrediente no atrapado cuenta como fallo (convertiría el juego en un ejercicio de reflejos, el ángulo asignado a otro agente de esta misma ronda).
- **Movimiento de la taza discreto (`justPressed`, una columna por pulsación), no continuo ni con DAS/ARR.** Motivo: refuerza la sensación de "posicionarse y esperar" propia de un puzzle, frente al movimiento mantenido de la paleta de Arkanoid o la repetición de Tetris, pensados para otros géneros.
- **`showLives: false` reutilizando el campo ya existente de `GameDefinition`, sin ampliar la plataforma.** El spec 07 ya introdujo ese campo para Tetris; este juego tampoco tiene vidas (el límite de partida son los fallos, no las vidas), así que basta con declarar `showLives: false` en `ENGINES`, sin tocar `types.ts`, `registry.ts` ni `/jugar`. Descartado: inventar un nuevo campo de plataforma para "contador de fallos" en vez de dibujarlo dentro del canvas, como ya hace Tetris con `SIGUIENTE`.
- **Fallos en vez de vidas.** Motivo: encaja mejor con el tema (una taza derramada, no una vida perdida) y evita duplicar el concepto de vidas de Asteroids/Arkanoid en un juego sin combate. El contador se dibuja en el canvas (`FALLOS X/3`), igual que Tetris dibuja `SIGUIENTE` sin usar el HUD de la plataforma para ello.
- **5 tipos de ingrediente, pedidos de 3 pasos con repetición permitida.** Motivo: variedad suficiente para que la secuencia no sea trivial de memorizar, sin disparar la dificultad de distinguir entre decenas de iconos parecidos en un canvas pequeño.
- **Ingredientes sueltos de 1×1 celda, sin piezas poligonales ni rotación.** Motivo: diferenciarlo deliberadamente de Tetris/CAÍDA, las otras dos entradas `PUZZLE` del catálogo: aquí la dificultad está en la secuencia y el posicionamiento, no en encajar formas.
- **Puntuación por captura (`20 × nivel`) más bonificación por pedido completo (`100 × nivel`).** Motivo: recompensa el progreso parcial (motiva seguir aunque no se complete un pedido) y además premia terminarlo, con números simples de verificar jugando, siguiendo el patrón de puntuación escalada por nivel de Tetris.
- **Nivel cada 5 pedidos servidos, con tope mínimo de intervalo de 200 ms.** Motivo: ritmo de progresión más corto que el de Tetris (10 líneas) porque un pedido son solo 3 capturas; el tope mínimo evita que el juego se vuelva injugable a niveles altos, igual que el tope de 100 ms de Tetris.
- **`color: "yellow"`.** Motivo: diferenciarlo de `tetris` y `caida` (ambos `magenta`), y evocar el tono cálido ámbar/caramelo del tema, igual que `gloton` y `rocas` ya usan `yellow` para otros motivos visuales.
- **`cat: "PUZZLE"`.** Motivo: es el ángulo asignado a esta propuesta dentro de la ronda de game jam; los otros dos agentes cubren `ARCADE` (reflejos) y `SHOOTER` (disparo vertical) con el mismo tema de café.
- **Posición 1 en `GAMES`, justo tras ASTEROIDS.** Motivo: visibilidad en la vista previa de la home, mismo criterio que TETRIS y ARKANOID al incorporarse. Contrapartida: SERPENTINA sale de `slice(0, 6)`. No cambia la pestaña por defecto del salón (sigue siendo ASTEROIDS, posición 0). Esta posición es provisional: si se implementan varias propuestas de esta ronda de game jam a la vez, el orden final entre ellas se decide al coordinar los specs, no en este documento.
- **`best: 0` y `plays: "0"`.** Motivo: las tarjetas no leen la base de datos y una cifra inventada contradice al ranking real, que empieza vacío.
- **Sin referencia de código** (`references/started-games/` no tiene ninguna carpeta de este juego): las reglas se definen íntegramente en este spec, como ya ocurrió con Tetris.
- **Un fichero por juego (`app/_games/pedido-perfecto.ts`) con el estado encapsulado en la factoría.** Motivo: es el patrón de `asteroids.ts`, `tetris.ts` y `arkanoid.ts`, compatible con StrictMode y reinicios.
- **HUD y fin de partida de la plataforma; solo `PEDIDO`, `SIGUIENTE` y `FALLOS` se dibujan en el canvas.** Motivo: coherencia con el resto de juegos y reutilización del modal de guardado.
- **Migración nueva con `INSERT`.** Motivo: una migración aplicada nunca se edita. El juego solo admite puntuaciones cuando su fila tiene `playable = true`.
- **El registro en `ENGINES` es el último paso.** Motivo: así nunca hay un estado intermedio en el que el modal intente guardar en un juego sin fila `playable`.
- **Guardado anónimo y sin antitrampas,** como en el spec 06.

## Riesgos identificados

| Riesgo                                                                                                               | Mitigación                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ENGINES` (código) y `playable` (BD) divergen.                                                                       | La migración va antes del registro, y los criterios comprueban la fila y el guardado.                                                                                                                                                                                                                                                        |
| Sin penalizar los ingredientes no atrapados, el jugador podría quedarse en una columna fija sin ningún riesgo.       | El tablero genera ingredientes en columnas aleatorias con reposición continua; quedarse quieto deja pasar los pasos del pedido activo sin avanzar, así que no completar nunca un pedido también detiene la puntuación. No requiere mitigación adicional de diseño, solo verificación jugando (cubierto por criterios de captura y de fallo). |
| La fórmula de gravedad o el ritmo de generación resultan injugables (demasiado lento o demasiado denso) al probarlo. | Tope mínimo de 200 ms documentado en el spec y generación limitada a 1 ingrediente/segundo; si se revisa, es un cambio de una o dos constantes, no de arquitectura.                                                                                                                                                                          |
| Confusión temática con los otros dos juegos de la misma ronda de game jam (mismo tema "café").                       | `id`, ficheros y motor completamente independientes (`pedido-perfecto` frente a `cafe-rush`/`espresso-blast`); la mecánica (secuencia de captura discreta) no se parece a reflejos de camarero ni a disparo vertical.                                                                                                                        |
| Tras pulsar PAUSA con el ratón, el botón conserva el foco.                                                           | `/jugar` ya hace `blur()`, y el motor hace `preventDefault` de `←`/`→` mientras se juega. Cubierto por un criterio.                                                                                                                                                                                                                          |
| Las teclas capturadas rompen el campo de iniciales del modal.                                                        | El motor ignora `<input>`, `<textarea>` y `contentEditable`, y no captura en pausa ni tras el fin. Cubierto por un criterio.                                                                                                                                                                                                                 |
| StrictMode deja dos bucles o dos juegos de listeners.                                                                | `destroy()` idempotente y completo. Cubierto por un criterio.                                                                                                                                                                                                                                                                                |
| La migración se aplica al remoto sin entorno de pruebas.                                                             | Revisar el SQL, pedir confirmación, y comprobar con `list_tables` y `get_advisors`.                                                                                                                                                                                                                                                          |
| Las filas de prueba quedan en la tabla real.                                                                         | Borrarlas con `execute_sql`, con confirmación. Cubierto por un criterio.                                                                                                                                                                                                                                                                     |
| SERPENTINA sale de la vista previa de 6 juegos de la home al insertar PEDIDO PERFECTO en el puesto 1.                | Cambio aceptado y documentado en las decisiones; mismo precedente que GLOTÓN en el spec 08.                                                                                                                                                                                                                                                  |

## Lo que **no** entra en este spec

- Cambios en otros juegos del catálogo, salvo el desplazamiento de posición.
- Los otros dos juegos de esta ronda de game jam (`cafe-rush`, `espresso-blast`).
- Rotación, formas poligonales, arrastre con ratón o controles táctiles.
- Sonido.
- Autenticación, antitrampas y moderación.
- Datos reales en `GameCard`, la home y la biblioteca.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
