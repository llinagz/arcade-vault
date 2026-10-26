# Plantilla: spec de un juego jugable con leaderboard real

Esqueleto que rellena `/nuevo-juego` en la Fase 4.

- Sustituye todos los marcadores `<…>`.
- Borra los bloques `[SI …]` que no apliquen. Si aplican, quita la etiqueta y deja el contenido.
- Borra estas instrucciones.
- Añade a "Criterios de aceptación" un criterio comprobable por cada regla concreta del juego: puntos por acción, cuándo se pierde una vida, cuándo sube el nivel y qué cambia.

---

# <NN> · <TITLE>: juego jugable con leaderboard real

**Estado:** Borrador
**Depende de:** 05, 06
**Fecha:** <fecha del session context>

**Objetivo:** <Portar el juego de `references/started-games/<carpeta>` | Crear el juego <descripción breve>> como motor TypeScript sobre canvas y publicarlo como la entrada `<TITLE>` del catálogo, jugable en `/juegos/<id>/jugar`, con sus puntuaciones guardadas en Supabase y su leaderboard real en `/juegos/<id>` y `/salon`.

## Alcance

**Dentro:**

- [SI hay ampliaciones] Ampliación retrocompatible de la plataforma: <cada ampliación, con los ficheros que toca>. Asteroids conserva su comportamiento.
- Migración `supabase/migrations/<versión>_add_<id>_game.sql` que inserta `('<id>', '<TITLE>', true)` en `games`. Se aplica con la herramienta MCP `apply_migration`.
- Nuevo motor `app/_games/<id>.ts`, que exporta `create<Nombre>(canvas, callbacks)`. <Es un port 1:1 de `<ficheros de la referencia>` | Implementa las reglas descritas en el modelo de datos>.
- Registro del motor en `ENGINES` (`app/_games/registry.ts`).
- Nueva entrada `<TITLE>` en `GAMES` (`app/_lib/data.ts`), en la posición <n>.
- Nueva portada CSS `.cover-<id>` en `app/globals.css`, solo con gradientes y pseudoelementos: <idea visual>.
- Actualización de `CLAUDE.md` ("Estado del proyecto" y "Arquitectura").

**Fuera:**

- Reutilizar o modificar la entrada simulada <id parecido, si existe> y cualquier otro juego del catálogo, salvo el cambio de posición.
- <Extras de la referencia o de la idea que se dejan fuera, por ejemplo funciones que el README promete pero el código no tiene>.
- <Lo que no entra de: controles táctiles, ratón y sonido. Quita lo que sí esté en "Dentro">.
- Autenticación, `user_id`, antitrampas y moderación de nombres: el guardado sigue siendo anónimo, como en el spec 06.
- Datos reales en `GameCard`, la home y la biblioteca.
- Modificar `references/started-games/`.
- Suite de tests (el proyecto no tiene ninguna configurada).

## Modelo de datos

Entrada nueva del catálogo, con el tipo `Game` existente:

```ts
// app/_lib/data.ts — posición <n> de GAMES
{
  id: "<id>",
  title: "<TITLE>",
  short: "<frase corta>",
  long: "<descripción larga>",
  cat: "<ARCADE|PUZZLE|SHOOTER|VERSUS>",
  cover: "cover-<id>",
  color: "<cyan|magenta|yellow|green>",
  best: <0>,
  plays: "<0>",
}
```

Fila nueva de `games`, en una migración nueva. Nunca se edita la de los specs anteriores:

```sql
insert into public.games (id, title, playable) values ('<id>', '<TITLE>', true);
```

[SI hay ampliaciones] Cambios en el contrato o en el registro (firmas, con los valores por defecto que mantienen a Asteroids igual):

```ts
<firmas>
```

Convenciones del motor:

- Lienzo lógico de <800×600 | tamaño ampliado>. <Disposición: tablero centrado, paneles…>.
- Estado encapsulado en la factoría; callbacks solo cuando el valor cambia y una vez al crear y al reiniciar con los valores que el juego tiene (`onScore(0)` [SI hay vidas] `, onLives(<n>)` [SI hay niveles] `, onLevel(1)`).
- <Bucle: `dt` acotado a 0,05 s | paso fijo de <ms> con acumulador sobre el rAF>.
- Controles: <teclas → acción y patrón (mantenida, una por pulsación o repetición controlada)>. Teclas capturadas con `preventDefault`: <lista>. `P` y `Esc` quedan para la pausa de la plataforma.
- Reglas: <puntuación por acción>, <vidas o ausencia de vidas>, <niveles: cuándo suben y qué cambia>, <fin de partida>.
- <Constantes conservadas del original | constantes elegidas, con su valor>.
- El canvas no dibuja HUD ni `GAME OVER`. Solo dibuja <indicadores propios del juego>.

## Plan de implementación

[SI hay ampliaciones]

0. **Ampliación de plataforma: <nombre>.** <Cambio en `types.ts`, `registry.ts`, `game-canvas.tsx` o `/jugar`>. Asteroids sigue igual: se comprueba con `/juegos/asteroids/jugar` antes de seguir. (Un paso por ampliación.)

1. **Fila en `games`.** Escribir `supabase/migrations/<versión>_add_<id>_game.sql`.
   - **Pedir confirmación explícita al usuario** antes de aplicarlo con `apply_migration`, porque escribe en el proyecto remoto.
   - Renombrar el fichero con la versión que devuelve `list_migrations`.
   - Comprobar con `list_tables` y `get_advisors` (seguridad).
   - La app no cambia: `<id>` todavía no está en `GAMES`.
2. **Entidades del motor.** Crear `app/_games/<id>.ts` con las constantes, las utilidades y las entidades, tipadas y sin globales. Compila y pasa lint; aún no se usa.
3. **Motor completo.** En el mismo fichero, exportar `create<Nombre>(canvas, callbacks)`:
   - `update` y `draw` sin HUD.
   - Bucle rAF.
   - Teclado con las reglas de captura de `app/_games/asteroids.ts`.
   - `pause`, `resume`, `restart`, `end` y `destroy`.
   - Aún no está registrado.
4. **Catálogo y portada.** Añadir `<TITLE>` a `GAMES` en la posición <n> y `.cover-<id>` a `globals.css`.
   - `/juegos/<id>` ya muestra el leaderboard real vacío (`SÉ EL PRIMERO EN LA TABLA`).
   - `/jugar` sigue con la simulación y su aviso `PARTIDA DE PRUEBA · NO SE GUARDA`.
5. **Registro.** Añadir `<id>` a `ENGINES`. `/juegos/<id>/jugar` monta el motor y el modal guarda con `saveScore()`.
6. **Documentación del proyecto.** Actualizar `CLAUDE.md`:
   - Juegos con motor y juegos simulados, con los recuentos corregidos.
   - El motor `<id>` y su fila `playable`.
   - [SI hay ampliaciones] El contrato ampliado.

## Criterios de aceptación

- [ ] `list_tables` muestra `games` con la fila `<id>` y `playable = true`, y `supabase/migrations/` contiene el SQL aplicado con la versión de `list_migrations`.
- [ ] `get_advisors` (seguridad) no reporta avisos nuevos.
- [ ] `<TITLE>` aparece en `/biblioteca`, en el filtro `<cat>` y en `/juegos/<id>` con la portada `.cover-<id>`, distinta de las demás.
- [ ] `/juegos/<id>/jugar` muestra un `<canvas>` dentro de `.crt-screen` y no contiene `.game-arena`.
- [ ] Al empezar, el HUD muestra `0`, <vidas iniciales o el indicador de vidas oculto> y <`01` o el indicador de nivel oculto>.
- [ ] <Un criterio por control>, y la página no se desplaza al pulsarlos.
- [ ] <Un criterio por regla de puntuación, de vidas, de nivel y de fin de partida.>
- [ ] El botón PAUSA, `P` y `Esc` detienen y reanudan la partida (el juego queda inmóvil) y alternan el texto PAUSA/REANUDAR.
- [ ] Cambiar a otra pestaña del navegador y volver deja la partida en pausa.
- [ ] Pulsar PAUSA con el ratón, reanudar y pulsar <tecla de acción principal> actúa en el juego y no vuelve a pausar.
- [ ] El botón FIN abre el modal "FIN DEL JUEGO" con la puntuación del HUD y congela el juego.
- [ ] Escribir iniciales (incluido un espacio) en el modal no mueve el juego ni desplaza la página.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = '<id>'`, el nombre en mayúsculas y la puntuación del modal.
- [ ] Tras guardar, la puntuación aparece en su posición en `/juegos/<id>` y en la pestaña `<TITLE>` de `/salon`. `Mejor global` y `Partidas` coinciden con `max(score)` y `count(*)`.
- [ ] Con `scores` vacío para `<id>`, `/juegos/<id>` y `/salon` muestran el estado vacío sin errores.
- [ ] JUGAR DE NUEVO vuelve al estado inicial: `0`, <vidas> y <nivel>.
- [ ] Con `next dev` (StrictMode) una sola pulsación produce una sola acción y no hay dos bucles activos.
- [ ] Al salir de `/jugar`, el bucle se cancela y los listeners se retiran: en `/juegos/<id>` las flechas vuelven a desplazar la página.
- [ ] `/juegos/asteroids/jugar` se comporta igual que antes: HUD inicial `0`, `♥ ♥ ♥` y `01`, guardado y JUGAR DE NUEVO.
- [ ] [SI hay ampliaciones] `/juegos/caida/jugar` (juego simulado) conserva `.game-arena`, el HUD completo (vidas y nivel) y el aviso `PARTIDA DE PRUEBA · NO SE GUARDA`.
- [ ] Con la publishable key, un `INSERT` en `scores` para un juego con `playable = false` se sigue rechazando.
- [ ] La consola del navegador no muestra errores al cargar `/juegos/<id>/jugar` ni durante una partida completa.
- [ ] `git status` no muestra cambios bajo `references/`, y `package.json` no cambia.
- [ ] Las filas de prueba de `scores` se han borrado con `execute_sql`, con confirmación explícita del usuario antes de borrar.
- [ ] `CLAUDE.md` menciona el motor `<id>` y los recuentos de juegos actualizados.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **Entrada nueva `<id>`, no reutilizar <id parecido>.** Motivo: cada juego real tiene identidad propia, como `asteroids` frente a `rocas`. Descartado: dar motor a la entrada simulada (mezcla dos juegos bajo un mismo `id`).
- **Posición <n> en `GAMES`.** Motivo: <…>. Contrapartida: <qué juego sale de la vista previa de la home o cambia la pestaña por defecto del salón>.
- **`best: <0>` y `plays: "<0>"`.** Motivo: <las tarjetas no leen la BD y una cifra inventada contradice al ranking real | …>.
- **Un fichero por juego (`app/_games/<id>.ts`) con el estado encapsulado en la factoría.** Motivo: es el patrón de `asteroids.ts`, compatible con StrictMode y reinicios.
- **HUD y fin de partida de la plataforma.** Motivo: coherencia con el resto de juegos y reutilización del modal de guardado. En el canvas solo quedan <indicadores propios>.
- [SI la carpeta de referencia está vacía] **La carpeta `references/started-games/<carpeta>` no tiene código; las reglas se definen en este spec.** Valores elegidos para las reglas estándar del género: <rotación, tablas, tiempos…>.
- [SI referencia] **Manda el código de la referencia.** <Discrepancias entre el README o el CLAUDE.md del juego y el código, y qué se porta.>
- [SI referencia] **Desviaciones deliberadas del original:** <lista, o "ninguna">.
- [SI hay ampliaciones] **<Ampliación>, retrocompatible.** Motivo: <desajuste>. Descartado: <apaño dentro del motor, como emitir vidas falsas>, y condiciones por `id` en las páginas.
- **Migración nueva con `INSERT`.** Motivo: una migración aplicada nunca se edita. El juego solo admite puntuaciones cuando su fila tiene `playable = true`.
- **El registro en `ENGINES` es el último paso.** Motivo: así nunca hay un estado intermedio en el que el modal intente guardar en un juego sin fila `playable`.
- **Guardado anónimo y sin antitrampas,** como en el spec 06.

## Riesgos identificados

| Riesgo                                                                     | Mitigación                                                                                                                   |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `ENGINES` (código) y `playable` (BD) divergen.                             | La migración va antes del registro, y los criterios comprueban la fila y el guardado.                                        |
| Tras pulsar PAUSA con el ratón, el botón conserva el foco.                 | `/jugar` ya hace `blur()`, y el motor hace `preventDefault` de sus teclas mientras se juega. Cubierto por un criterio.       |
| Las teclas capturadas rompen el campo de iniciales del modal.              | El motor ignora `<input>`, `<textarea>` y `contentEditable`, y no captura en pausa ni tras el fin. Cubierto por un criterio. |
| StrictMode deja dos bucles o dos juegos de listeners.                      | `destroy()` idempotente y completo. Cubierto por un criterio.                                                                |
| Quedan teclas pegadas si el `keyup` llega en pausa.                        | Limpiar las teclas al pausar, al reanudar y al reiniciar.                                                                    |
| La migración se aplica al remoto sin entorno de pruebas.                   | Revisar el SQL, pedir confirmación, y comprobar con `list_tables` y `get_advisors`.                                          |
| Las filas de prueba quedan en la tabla real.                               | Borrarlas con `execute_sql`, con confirmación. Cubierto por un criterio.                                                     |
| [SI hay ampliaciones] La ampliación cambia el comportamiento de Asteroids. | Los valores por defecto reproducen el comportamiento actual. Cubierto por un criterio.                                       |

## Lo que **no** entra en este spec

- Cambios en otros juegos del catálogo, incluida la entrada simulada parecida.
- <Extras que se dejan fuera>.
- <Lo mismo que en "Fuera": controles táctiles, ratón y sonido que no entren>.
- Autenticación, antitrampas y moderación.
- Datos reales en `GameCard`, la home y la biblioteca.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
