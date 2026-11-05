# ESPRESSO BLAST · juego jugable con leaderboard real

**Estado:** Borrador
**Depende de:** 05, 06
**Fecha:** 2026-11-03

> Propuesta de la ronda de game jam con tema **"juego sobre café"**. Ángulo asignado: shooter de patrón de disparo vertical (estilo Galaga/invasores) con disparo como mecánica central. No confundir con `invasores` (entrada simulada del catálogo, sin motor real): ese juego es formación clásica sin disparo enemigo ni ataques en picado; `espresso-blast` añade dos mecánicas que `invasores` no tiene (proyectiles enemigos y enemigos que rompen formación para atacar en picado) y usa un tema propio (café) en vez de alienígenas genéricos.

**Objetivo:** Crear el juego ESPRESSO BLAST (diseño propio, sin referencia de código: no existe ninguna carpeta `references/started-games/` para un shooter de café) como motor TypeScript sobre canvas y publicarlo como la entrada `ESPRESSO BLAST` del catálogo, jugable en `/juegos/espresso-blast/jugar`, con sus puntuaciones guardadas en Supabase y su leaderboard real en `/juegos/espresso-blast` y `/salon`.

## Alcance

**Dentro:**

- Migración `supabase/migrations/<versión>_add_espresso_blast_game.sql` que inserta `('espresso-blast', 'ESPRESSO BLAST', true)` en `games`. Se aplica con la herramienta MCP `apply_migration`.
- Nuevo motor `app/_games/espresso-blast.ts`, que exporta `createEspressoBlast(canvas, callbacks)`. Implementa las reglas descritas en el modelo de datos: carrito-cañón horizontal, disparo de granos, formación de 40 enemigos de tres tipos, ataques en picado con proyectiles enemigos, power-up de disparo doble y progreso por oleadas.
- Registro del motor en `ENGINES` (`app/_games/registry.ts`), como última entrada del plan.
- Nueva entrada `ESPRESSO BLAST` en `GAMES` (`app/_lib/data.ts`), en la posición 2 (justo después de `ARKANOID`, el último juego real insertado hasta ahora).
- Nueva portada CSS `.cover-espresso-blast` en `app/globals.css`, solo con gradientes y pseudoelementos: fondo negro con vapor magenta ascendiendo, una silueta de máquina de espresso/portafiltro en la base a modo de cañón y una formación de pequeños círculos (granos/tazas) descendiendo en rejilla desde arriba.
- Actualización de `CLAUDE.md` ("Estado del proyecto" y "Arquitectura").

**Fuera:**

- Reutilizar o modificar la entrada simulada `invasores` (formación clásica sin disparo enemigo) o cualquier otro juego del catálogo, salvo el cambio de posición que provoca la inserción.
- Jefes de fin de oleada (`boss`): solo los tres tipos de enemigo descritos, sin enemigo especial de cierre de oleada.
- Más de un power-up (`DISPARO DOBLE`): nada de escudos, vidas extra, bombas de pantalla completa ni otros power-ups.
- Patrones de formación distintos por oleada (zigzag, espiral, etc.): todas las oleadas usan la misma rejilla 8×5, solo cambia la velocidad y la frecuencia de picado.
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
  id: "espresso-blast",
  title: "ESPRESSO BLAST",
  short: "Dispara granos tostados y defiende la cafetería de oleadas invasoras.",
  long: "Tras el mostrador de una máquina de espresso, mueve el carrito-cañón y dispara granos de café tostado contra oleadas de tazas rebeldes, vaporistas y cápsulas blindadas que avanzan en formación. Algunas rompen filas para lanzarse en picado y disparar vapor hirviendo: esquívalas o perderás una vida. Despeja cada oleada para pasar a la siguiente, más rápida y agresiva.",
  cat: "SHOOTER",
  cover: "cover-espresso-blast",
  color: "magenta",
  best: 0,
  plays: "0",
}
```

Fila nueva de `games`, en una migración nueva. Nunca se edita la de los specs anteriores:

```sql
insert into public.games (id, title, playable) values ('espresso-blast', 'ESPRESSO BLAST', true);
```

Entidades del motor (constantes internas de `espresso-blast.ts`):

```ts
type EnemyKind = "taza" | "vaporista" | "capsula";

type EnemyStats = {
  hp: number; // impactos para destruirlo
  points: number; // puntos al destruirlo
  canDive: boolean; // puede romper formación para atacar en picado
};

const ENEMY_STATS: Record<EnemyKind, EnemyStats> = {
  taza: { hp: 1, points: 10, canDive: false },
  vaporista: { hp: 2, points: 25, canDive: true },
  capsula: { hp: 3, points: 50, canDive: true },
};
```

Convenciones del motor:

- Lienzo lógico de 800×600 (sin ampliar). El carrito-cañón del jugador se mueve en el eje horizontal, a una altura fija `y = 560`, con ancho 50 px y alto 20 px; límites de movimiento: `x` entre 25 y 775 (centro del carrito nunca sale del lienzo).
- Estado encapsulado en la factoría (carrito, balas del jugador, formación de enemigos, enemigos en picado, proyectiles enemigos, power-up activo en pantalla, puntuación, vidas, oleada); callbacks solo cuando el valor cambia, y una vez al crear y al reiniciar: `onScore(0)`, `onLives(3)`, `onLevel(1)` (`onLevel` representa el número de oleada).
- Bucle con `requestAnimationFrame` y `dt` en segundos, acotado a 0,05 s, igual que `asteroids.ts`.
- Controles: `←`/`→` mueven el carrito a 300 px/s, leídas como tecla mantenida. `Espacio` mantenida dispara granos hacia arriba con cadencia controlada: un disparo cada 220 ms mientras se mantiene pulsada (no por `justPressed`, para permitir fuego sostenido). Teclas capturadas con `preventDefault`: `ArrowLeft`, `ArrowRight`, `Space`. `P` y `Esc` quedan para la pausa de la plataforma.
- Formación inicial (oleada 1): rejilla de 8 columnas × 5 filas = 40 enemigos. Fila 0 (superior, `y = 80`): 8 `capsula`. Filas 1–2 (`y = 136` y `y = 192`): 16 `vaporista`. Filas 3–4 (`y = 248` y `y = 304`): 16 `taza`. Columnas centradas en `x = 100, 180, 260, 340, 420, 500, 580, 660`, con ancho de enemigo 48 px.
- Movimiento de formación: se desplaza en horizontal a una velocidad `vx = 40 * (1 + (1 - vivos/40) * 2)` px/s (acelera a medida que mueren enemigos, hasta 3× al quedar el último). Al llegar cualquier enemigo vivo a `x ≤ 40` o `x ≥ 760`, la formación invierte de dirección y desciende 20 px de una vez.
- Fin de partida por formación: si tras un descenso algún enemigo vivo tiene `y ≥ 500`, se dispara `onGameOver` de inmediato con la puntuación actual, sin importar las vidas restantes.
- Ataques en picado: cada `DIVE_INTERVAL` segundos (3,0 s en la oleada 1, reducido 0,2 s por oleada hasta un mínimo de 1,2 s), se elige al azar un enemigo vivo con `canDive: true` (`vaporista` o `capsula`) que no esté ya en picado; ese enemigo sale de la rejilla y sigue una trayectoria curva hacia la posición horizontal del carrito en el instante del picado, disparando exactamente un proyectil de vapor a mitad de la trayectoria. Al salir del lienzo por abajo, el enemigo reaparece de inmediato en su celda original de la formación (si seguía vivo) y retoma el movimiento de formación.
- Proyectiles: las balas de grano del jugador miden 4 px de radio, viajan a 480 px/s hacia arriba y se eliminan al salir del lienzo (`y < 0`) o al impactar. Los proyectiles de vapor enemigos viajan en línea recta hacia abajo a 220 px/s y se eliminan al salir del lienzo (`y > 600`) o al impactar.
- Impactos: una bala de grano contra un enemigo le resta 1 punto de vida (`hp`); al llegar a 0, el enemigo se destruye y suma los puntos de `ENEMY_STATS`. Un enemigo con `hp` restante (p. ej. una `vaporista` tras el primer impacto) no suma puntos todavía y cambia de aspecto para reflejar el daño. Solo se resuelve un impacto por bala y por frame.
- Power-up `GRANO DORADO`: al destruir una `capsula` (por formación o en picado), un 30% de probabilidad hace que suelte el power-up, que cae a 80 px/s desde la posición de la cápsula destruida. Si el carrito lo recoge (colisión AABB), activa `DISPARO DOBLE` durante 8 s: mientras dura, cada disparo lanza dos balas en paralelo, separadas 16 px, con la misma cadencia de 220 ms. Si expira el tiempo o la partida termina, se desactiva. Si el power-up sale del lienzo por abajo sin recogerse, desaparece.
- Vidas: el carrito pierde una vida al ser alcanzado por un proyectil de vapor o al colisionar con un enemigo en picado (colisión AABB con el carrito). Si quedan vidas, el carrito queda invencible y parpadeando 2 s (sin colisiones durante ese tiempo) y se recentra en `x = 400`; si era la última vida, se dispara `onGameOver` con la puntuación actual.
- Oleadas: al destruir los 40 enemigos de la formación actual (incluidos los que estuvieran en picado en ese instante), se suman 200 puntos de bonificación, la oleada sube en 1 (`onLevel`) y se genera una formación nueva idéntica en disposición (8×5, misma distribución de tipos) en la posición inicial, con `DIVE_INTERVAL` reducido y la fórmula de `vx` reiniciada sobre los 40 enemigos nuevos. No hay tope de oleada.
- El canvas no dibuja HUD de puntuación, vidas ni oleada, ni `GAME OVER`. Solo dibuja el carrito, los enemigos (con su daño visual), las balas, los proyectiles de vapor, el power-up en pantalla y un indicador propio `DISPARO DOBLE <segundos restantes>` mientras está activo, igual en espíritu al aviso `DISPARO TRIPLE` de `asteroids.ts`.

## Plan de implementación

1. **Fila en `games`.** Escribir `supabase/migrations/<versión>_add_espresso_blast_game.sql`.
   - **Pedir confirmación explícita al usuario** antes de aplicarlo con `apply_migration`, porque escribe en el proyecto remoto.
   - Renombrar el fichero con la versión que devuelve `list_migrations`.
   - Comprobar con `list_tables` y `get_advisors` (seguridad).
   - La app no cambia: `espresso-blast` todavía no está en `GAMES`.
2. **Entidades del motor.** Crear `app/_games/espresso-blast.ts` con las constantes (`ENEMY_STATS`, dimensiones, velocidades, fórmulas de formación y de picado), las clases/funciones de carrito, enemigo, bala de jugador, proyectil de vapor y power-up, tipadas y sin globales. Compila y pasa lint; aún no se usa.
3. **Motor completo.** En el mismo fichero, exportar `createEspressoBlast(canvas, callbacks)`:
   - `update` (movimiento del carrito, disparo con cadencia, movimiento y descenso de la formación, selección y trayectoria de picados, proyectiles enemigos, colisiones bala-enemigo, colisiones enemigo/proyectil-carrito, power-up, puntuación, vidas, oleadas) y `draw` (carrito, enemigos con daño visual, balas, proyectiles, power-up, indicador `DISPARO DOBLE`), sin HUD.
   - Bucle rAF con `dt` acotado.
   - Teclado con las reglas de captura de `app/_games/asteroids.ts` (`←`/`→` y `Espacio` como teclas mantenidas, cadencia de disparo controlada por temporizador interno, no por `justPressed`).
   - `pause`, `resume`, `restart` (vuelve a 0 puntos, 3 vidas, oleada 1, formación nueva, sin power-up activo), `end` y `destroy`, todos idempotentes donde corresponde.
   - Aún no está registrado.
4. **Catálogo y portada.** Añadir `ESPRESSO BLAST` a `GAMES` en la posición 2 y `.cover-espresso-blast` a `globals.css`.
   - `/juegos/espresso-blast` ya muestra el leaderboard real vacío (`SÉ EL PRIMERO EN LA TABLA`).
   - `/juegos/espresso-blast/jugar` sigue con la simulación y su aviso `PARTIDA DE PRUEBA · NO SE GUARDA`.
5. **Registro.** Añadir `"espresso-blast": { factory: createEspressoBlast }` a `ENGINES` (vidas y nivel visibles, igual que Asteroids y Arkanoid; no hace falta `showLives: false`). `/juegos/espresso-blast/jugar` monta el motor y el modal guarda con `saveScore()`.
6. **Documentación del proyecto.** Actualizar `CLAUDE.md`:
   - Juegos con motor (pasarían a ser 4: `asteroids`, `tetris`, `arkanoid`, `espresso-blast`) y juegos simulados (7), con los recuentos corregidos.
   - El motor `espresso-blast` y su fila `playable`.

## Criterios de aceptación

- [ ] `list_tables` muestra `games` con la fila `espresso-blast` y `playable = true`, y `supabase/migrations/` contiene el SQL aplicado con la versión de `list_migrations`.
- [ ] `get_advisors` (seguridad) no reporta avisos nuevos.
- [ ] `ESPRESSO BLAST` aparece en `/biblioteca`, en el filtro `SHOOTER` y en `/juegos/espresso-blast` con la portada `.cover-espresso-blast`, distinta de `.cover-asteroids`, `.cover-invaders` y `.cover-rocas`.
- [ ] `ESPRESSO BLAST` ocupa la posición 2 de `GAMES` (justo tras ARKANOID) y aparece en la vista previa de la home (`slice(0, 6)`); SERPENTINA sale de esa vista previa.
- [ ] La pestaña por defecto de `/salon` sigue siendo ASTEROIDS (no cambia al insertar ESPRESSO BLAST en la posición 2).
- [ ] `/juegos/espresso-blast/jugar` muestra un `<canvas>` dentro de `.crt-screen` y no contiene `.game-arena`.
- [ ] Al empezar, el HUD muestra `0`, `♥ ♥ ♥` y `01`, con el carrito centrado y una formación visible de 40 enemigos: 8 cápsulas en la fila superior, 16 vaporistas en las dos filas siguientes y 16 tazas en las dos filas inferiores de la formación.
- [ ] `←`/`→` mueven el carrito sin desplazar la página y sin que su centro salga del rango `x: 25–775`.
- [ ] Mantener `Espacio` dispara granos hacia arriba de forma continua, a razón de aproximadamente 4–5 disparos por segundo (uno cada 220 ms), sin desplazar la página.
- [ ] Un disparo contra una `taza` la destruye de un solo impacto y suma exactamente 10 puntos al HUD.
- [ ] Un disparo contra una `vaporista` no la destruye ni suma puntos; un segundo disparo sí la destruye y suma exactamente 25 puntos.
- [ ] Una `capsula` requiere exactamente 3 impactos para destruirse y suma 50 puntos al tercero.
- [ ] La formación se desplaza en horizontal, invierte de dirección y desciende 20 px cada vez que un enemigo vivo llega a `x ≤ 40` o `x ≥ 760`; su velocidad horizontal aumenta visiblemente a medida que quedan menos enemigos vivos.
- [ ] Si la formación desciende hasta que algún enemigo vivo alcanza `y ≥ 500`, aparece de inmediato el modal "FIN DEL JUEGO" con la puntuación del HUD, incluso con vidas restantes.
- [ ] En la oleada 1, aproximadamente cada 3 segundos un enemigo `vaporista` o `capsula` (nunca una `taza`) rompe la formación, traza una trayectoria curva hacia la posición horizontal del carrito y dispara un proyectil de vapor a mitad de su recorrido; al salir del lienzo por abajo, reaparece en su celda original si seguía vivo.
- [ ] Un proyectil de vapor o la colisión con un enemigo en picado restan exactamente una vida al HUD (si no era la última) y dejan al carrito parpadeando e invencible 2 segundos, recentrado en `x = 400`, sin terminar la partida.
- [ ] Al perder la última vida por un proyectil de vapor o por colisión con un enemigo en picado, aparece el modal "FIN DEL JUEGO" con la misma puntuación que el HUD.
- [ ] Destruir una `capsula` muestra ocasionalmente (no siempre) un power-up `GRANO DORADO` cayendo desde su posición; recogerlo con el carrito activa el indicador propio `DISPARO DOBLE` en el canvas y hace que cada disparo lance dos balas en paralelo durante 8 segundos, tras los cuales vuelve a un único disparo por pulsación.
- [ ] Destruir los 40 enemigos de una formación suma 200 puntos de bonificación, el HUD de nivel pasa de `01` a `02` y aparece una formación nueva de 40 enemigos en la posición inicial, con los ataques en picado más frecuentes que en la oleada anterior.
- [ ] El botón PAUSA, `P` y `Esc` detienen y reanudan la partida (formación, balas y proyectiles quedan inmóviles) y alternan el texto PAUSA/REANUDAR.
- [ ] Cambiar a otra pestaña del navegador y volver deja la partida en pausa.
- [ ] Pulsar PAUSA con el ratón, reanudar y pulsar `←`/`→` o mantener `Espacio` actúa en el juego y no vuelve a pausar.
- [ ] El botón FIN abre el modal "FIN DEL JUEGO" con la puntuación del HUD y congela el juego.
- [ ] Escribir iniciales (incluido un espacio) en el modal no mueve el carrito ni dispara ni desplaza la página.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'espresso-blast'`, el nombre en mayúsculas y la puntuación del modal.
- [ ] Tras guardar, la puntuación aparece en su posición en `/juegos/espresso-blast` y en la pestaña ESPRESSO BLAST de `/salon`. `Mejor global` y `Partidas` coinciden con `max(score)` y `count(*)`.
- [ ] Con `scores` vacío para `espresso-blast`, `/juegos/espresso-blast` y `/salon` muestran el estado vacío sin errores.
- [ ] JUGAR DE NUEVO vuelve al estado inicial: `0`, `♥ ♥ ♥`, `01`, formación nueva de 40 enemigos y sin power-up activo.
- [ ] Con `next dev` (StrictMode) una sola pulsación de flecha mueve el carrito a velocidad normal y no hay dos bucles activos ni doble cadencia de disparo.
- [ ] Al salir de `/jugar`, el bucle se cancela y los listeners se retiran: en `/juegos/espresso-blast` las flechas y la barra espaciadora vuelven a desplazar la página.
- [ ] `/juegos/asteroids/jugar`, `/juegos/tetris/jugar` y `/juegos/arkanoid/jugar` se comportan igual que antes.
- [ ] `/juegos/invasores/jugar` (juego simulado) conserva `.game-arena`, el HUD completo (vidas y nivel) y el aviso `PARTIDA DE PRUEBA · NO SE GUARDA`.
- [ ] Con la publishable key, un `INSERT` en `scores` para un juego con `playable = false` se sigue rechazando.
- [ ] La consola del navegador no muestra errores al cargar `/juegos/espresso-blast/jugar` ni durante una partida completa, incluida al menos una subida de oleada y la recogida de un power-up.
- [ ] `git status` no muestra cambios bajo `references/`, y `package.json` no cambia.
- [ ] Las filas de prueba de `scores` se han borrado con `execute_sql`, con confirmación explícita del usuario antes de borrar.
- [ ] `CLAUDE.md` menciona el motor `espresso-blast`, su fila `playable` y los recuentos de juegos actualizados (4 con motor, 7 simulados).
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **Entrada nueva `espresso-blast`, no reutilizar `invasores`.** Motivo: `invasores` es la entrada simulada del catálogo (formación clásica, sin disparo enemigo ni picados) y conserva su texto y su simulación en `/jugar`; ESPRESSO BLAST es un juego real con identidad propia (tema café, proyectiles enemigos, ataques en picado, power-up), como ya ocurrió con `asteroids` frente a `rocas` y `arkanoid` frente a `bloque-buster`. Descartado: dar motor a `invasores` (mezclaría dos juegos bajo un mismo `id` y perdería el ángulo de "café" encargado para esta ronda).
- **Sin motor de referencia en `references/`.** No existe ninguna carpeta de referencia para un shooter de café; todas las reglas (velocidades, puntos, cadencias, probabilidad de power-up) se definen en este spec como valores de diseño propio, elegidos por analogía con las constantes ya probadas de `asteroids.ts` (disparo con cooldown, `dt` acotado, power-up temporal) y con el género Galaga/Invaders (formación con aceleración al quedar pocos enemigos, descenso por rebote en los bordes).
- **Posición 2 en `GAMES` (justo tras ARKANOID, el último juego real insertado).** Motivo: mantiene la convención de los specs 07 y 08 de dar visibilidad inmediata al juego real más nuevo en la vista previa de la home. Contrapartida: SERPENTINA sale de `slice(0, 6)`. No cambia la pestaña por defecto del salón, que sigue siendo la posición 0 (ASTEROIDS). Como esta ronda de game jam propone tres juegos nuevos a la vez, la posición final exacta de cada uno puede renegociarse al implementar; esta decisión documenta la posición propuesta por este spec en solitario.
- **`cat: "SHOOTER"`.** Motivo: es el ángulo asignado a esta propuesta (disparo vertical de oleadas), coherente con `asteroids`, `rocas` e `invasores`.
- **`color: "magenta"`.** Motivo: ninguno de los otros tres juegos `SHOOTER` del catálogo (`asteroids` cian, `invasores` verde, `rocas` amarillo) usa magenta; mantiene la tarjeta distinguible dentro de su propia categoría. Descartado: amarillo o verde, que coinciden con `rocas` e `invasores`/`serpentina`.
- **`best: 0` y `plays: "0"`.** Motivo: las tarjetas no leen la base de datos y una cifra inventada contradice al ranking real, que empieza vacío, igual que en los specs 07 y 08.
- **Formación 8×5 fija en todas las oleadas, solo cambia velocidad y cadencia de picado.** Motivo: acota el alcance a algo verificable e implementable en un fichero, evitando el diseño de patrones de formación adicionales (zigzag, oleadas en V, etc.) que no aportan al objetivo de esta ronda (tener un shooter de oleadas jugable).
- **Tres tipos de enemigo con vidas y puntos crecientes (`taza` 1 hp/10 pts, `vaporista` 2 hp/25 pts, `capsula` 3 hp/50 pts), sin enemigo jefe.** Motivo: da variedad táctica (priorizar objetivos) sin la complejidad de un combate de jefe con fases propias.
- **Proyectiles enemigos solo durante el picado, no disparo pasivo de toda la formación.** Motivo: limita la cantidad de entidades simultáneas y mantiene el juego jugable con un único cañón y tres vidas; es la principal diferencia mecánica frente a `invasores` (que no dispara de vuelta).
- **Un único power-up (`GRANO DORADO` → `DISPARO DOBLE`), sin vidas extra ni escudos.** Motivo: aporta variedad de disparo (paralela a `DISPARO TRIPLE` de `asteroids.ts`) sin ampliar el alcance con más tipos de power-up ni con una vida extra, que interactuaría con el supuesto fijo de "3 vidas al empezar".
- **Fin de partida inmediato si la formación llega a `y ≥ 500`, independiente de las vidas restantes.** Motivo: es la regla clásica del género (si los invasores llegan a la base, se acabó) y da un límite de tiempo implícito a cada oleada sin añadir un temporizador visible. Descartado: restar solo una vida y reiniciar la formación en su sitio, que alargaría la partida de forma menos predecible y complicaría los criterios de aceptación.
- **Sin ampliación de plataforma.** El juego encaja en los supuestos fijos: lienzo 800×600, 3 vidas iniciales, vidas y nivel visibles en el HUD (nivel = número de oleada), solo teclado. No hace falta tocar `ENGINES`/`GameDefinition` más allá de añadir la entrada; Asteroids, Tetris y Arkanoid no cambian.
- **Un fichero por juego (`app/_games/espresso-blast.ts`) con el estado encapsulado en la factoría.** Motivo: es el patrón de `asteroids.ts`, `tetris.ts` y `arkanoid.ts`, compatible con StrictMode y reinicios.
- **HUD y fin de partida de la plataforma.** Motivo: coherencia con el resto de juegos y reutilización del modal de guardado. En el canvas solo queda el indicador propio `DISPARO DOBLE <segundos>`.
- **Migración nueva con `INSERT`.** Motivo: una migración aplicada nunca se edita. El juego solo admite puntuaciones cuando su fila tiene `playable = true`.
- **El registro en `ENGINES` es el último paso.** Motivo: así nunca hay un estado intermedio en el que el modal intente guardar en un juego sin fila `playable`.
- **Guardado anónimo y sin antitrampas,** como en el spec 06.

## Riesgos identificados

| Riesgo                                                                                                                                         | Mitigación                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ENGINES` (código) y `playable` (BD) divergen.                                                                                                 | La migración va antes del registro, y los criterios comprueban la fila y el guardado.                                                                                  |
| Tres tipos de enemigo + picados + proyectiles + power-up en un solo fichero resulta en demasiadas entidades simultáneas y baja de rendimiento. | `dt` acotado a 0,05 s, un único enemigo en picado a la vez (nunca más de uno simultáneo por `DIVE_INTERVAL`), y colisiones resueltas por frame como en `arkanoid.ts`.  |
| La fórmula de aceleración de la formación (hasta 3× al quedar el último enemigo) resulta injugable al probarla.                                | Es una constante documentada en el spec; ajustarla es un cambio de una línea, no de arquitectura, igual que el tope de gravedad de Tetris.                             |
| El ataque en picado puede coincidir con el enemigo ya destruido por una bala justo antes de iniciar el picado.                                 | La selección de enemigo para picar comprueba que siga vivo en el instante de disparar el temporizador; si no, se posterga al siguiente intervalo.                      |
| El power-up `GRANO DORADO` nunca aparece en una partida corta (depende de matar una `capsula` y de un 30% de probabilidad).                    | Aceptado como parte del diseño; el criterio de aceptación pide "ocasionalmente", no en cada partida, y las cápsulas están presentes desde la oleada 1 (fila superior). |
| Tras pulsar PAUSA con el ratón, el botón conserva el foco.                                                                                     | `/jugar` ya hace `blur()`, y el motor hace `preventDefault` de sus teclas mientras se juega. Cubierto por un criterio.                                                 |
| Las teclas capturadas (incluida `Espacio` mantenida) rompen el campo de iniciales del modal.                                                   | El motor ignora `<input>`, `<textarea>` y `contentEditable`, y no captura en pausa ni tras el fin. Cubierto por un criterio.                                           |
| StrictMode deja dos bucles, doble cadencia de disparo o dos juegos de listeners.                                                               | `destroy()` idempotente y completo, con los temporizadores de disparo y de picado reiniciados en `restart()`. Cubierto por un criterio.                                |
| La posición 2 propuesta choca con la de los otros dos juegos de esta misma ronda de game jam.                                                  | Documentado como decisión abierta a renegociación en "Decisiones tomadas y descartadas"; no bloquea la implementación de este spec en solitario.                       |
| La migración se aplica al remoto sin entorno de pruebas.                                                                                       | Revisar el SQL, pedir confirmación, y comprobar con `list_tables` y `get_advisors`.                                                                                    |
| Las filas de prueba quedan en la tabla real.                                                                                                   | Borrarlas con `execute_sql`, con confirmación. Cubierto por un criterio.                                                                                               |

## Lo que **no** entra en este spec

- Cambios en `invasores` o en cualquier otro juego del catálogo, salvo el desplazamiento de posición.
- Jefes de fin de oleada, patrones de formación distintos al 8×5 fijo, y más de un tipo de power-up.
- Controles táctiles, ratón y sonido.
- Autenticación, antitrampas y moderación.
- Datos reales en `GameCard`, la home y la biblioteca.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
