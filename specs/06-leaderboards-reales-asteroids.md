# 06 · Leaderboards reales de Asteroids en base de datos

**Estado:** Implementado
**Depende de:** 04, 05
**Fecha:** 2026-10-07

**Objetivo:** Crear en Supabase las tablas `games` y `scores` y conectar a ellas el guardado de puntuaciones de Asteroids y los dos leaderboards existentes (el del detalle de juego y el del salón de la fama), que hoy pintan datos inventados con `seededScores`.

## Alcance

**Dentro:**

- Migración SQL que crea la tabla `games` (los 9 juegos de `GAMES`, con la columna `playable`, `true` solo en `asteroids`) y la tabla `scores`, con índice, restricciones `CHECK` y políticas RLS. Se aplica con la herramienta MCP `apply_migration` y se guarda una copia del SQL en `supabase/migrations/` (sin `config.toml`, sin CLI ni Docker).
- Tipos TypeScript generados con la herramienta MCP `generate_typescript_types` en `app/_lib/supabase/database.types.ts`, y `createClient()` de `client.ts` y `server.ts` tipados con `Database`.
- Nuevo módulo de servidor `app/_lib/leaderboard.ts`: lectura del top de un juego, de sus estadísticas reales y de los juegos con `playable = true`.
- Nuevo módulo de cliente `app/_lib/save-score.ts` con `saveScore()`, que inserta en `scores` con el cliente de navegador. Sustituye a `addScore` de `app/_lib/use-scores.ts`, que se elimina junto con el tipo `ScoreEntry`.
- `/juegos/[id]` (`app/juegos/[id]/page.tsx`): para juegos `playable`, el bloque "MEJORES PUNTUACIONES" muestra el top 10 real y las cifras `Partidas` y `Mejor global` salen de la base de datos. Para el resto, el bloque muestra un estado vacío `PRÓXIMAMENTE`.
- `/salon`: la página pasa a ser un Server Component que carga los datos y delega la interfaz en un nuevo client component `app/_components/hall-of-fame.tsx` (mismas pestañas, podio y tabla, con hasta 12 filas reales). Para juegos no `playable` la pestaña muestra `PRÓXIMAMENTE`. Se elimina el bloque falso "TU MEJOR MARCA".
- `app/juegos/[id]/jugar/page.tsx`: el modal "FIN DEL JUEGO" guarda con `saveScore()` en los juegos con motor, con estados `guardando`, `guardada` y `error` (con reintento) y el botón GUARDAR desactivado si el nombre queda vacío. En los juegos sin motor, el modal muestra el aviso `PARTIDA DE PRUEBA · NO SE GUARDA` y oculta el campo de nombre y el botón de guardar.
- Actualización de `CLAUDE.md` (secciones "Estado del proyecto" y "Arquitectura").

**Fuera:**

- Autenticación y `user_id` en `scores`: el guardado es anónimo con nombre libre. Va con el spec de auth, que añadirá la columna y endurecerá la política de inserción.
- Antitrampas: validación de plausibilidad de la puntuación, rate limiting o inserción mediante Route Handler. Una puntuación enviada a mano a la API se acepta mientras cumpla los `CHECK`.
- Migrar las puntuaciones que ya existan en `localStorage["av_scores"]`: se abandonan.
- Sustituir `GAMES` de `app/_lib/data.ts` por la tabla `games` como fuente del catálogo (portadas, textos, categorías). La UI sigue leyendo `GAMES`; la tabla solo se usa para saber qué juegos son `playable` y como destino de la clave foránea de `scores`.
- Leer datos reales en `GameCard`, la home o la biblioteca: `best` y `plays` de `data.ts` se mantienen ahí, y el ticker y el top de `app/_components/home-activity.tsx` siguen con `seededScores`.
- "Tu mejor marca" del jugador en el salón: vuelve cuando exista identidad real.
- Enlaces cruzados entre pantallas (por ejemplo, del modal de fin de partida al ranking).
- Realtime (el ranking se actualiza al navegar, no en vivo).
- Motores reales para los otros 8 juegos, o cambiar su simulación en `/jugar`.
- Paginación del leaderboard y filtros por fecha (semana, mes).
- Suite de tests (el proyecto no tiene ninguna configurada).

## Modelo de datos

Esquema de la migración (ilustrativo; el SQL completo vive en `supabase/migrations/`):

```sql
create table public.games (
  id text primary key,                       -- = Game.id de data.ts
  title text not null,
  playable boolean not null default false
);

create table public.scores (
  id uuid primary key default gen_random_uuid(),
  game_id text not null references public.games (id),
  name text not null
    check (name = upper(name) and char_length(btrim(name)) between 1 and 10),
  score integer not null check (score between 0 and 9999999),
  created_at timestamptz not null default now()
);

create index scores_game_rank_idx
  on public.scores (game_id, score desc, created_at asc);
```

Filas iniciales de `games`: los 9 `id` y `title` de `GAMES` (`asteroids`, `bloque-buster`, `caida`, `serpentina`, `gloton`, `invasores`, `rocas`, `ranaria`, `duelo-pixel`), con `playable = true` solo en `asteroids`.

Políticas RLS (RLS activado en ambas tablas):

- `games`: `SELECT` para `anon` y `authenticated`. Sin `INSERT`, `UPDATE` ni `DELETE`.
- `scores`: `SELECT` para `anon` y `authenticated`. `INSERT` para `anon` y `authenticated` con `WITH CHECK (exists (select 1 from public.games g where g.id = game_id and g.playable))`. Sin `UPDATE` ni `DELETE`.

Contrato de los módulos nuevos (firmas, no implementación):

```ts
// app/_lib/leaderboard.ts (servidor; devuelve null si Supabase falla)
getPlayableGameIds(): Promise<string[] | null>
getLeaderboard(gameId: string, limit: number): Promise<ScoreRow[] | null>
getGameStats(gameId: string): Promise<{ best: number; plays: number } | null>

// app/_lib/save-score.ts (navegador)
saveScore(input: { gameId: string; name: string; score: number }): Promise<{ ok: boolean }>
```

`ScoreRow` (`app/_lib/types.ts`) se reutiliza sin cambios: `rank` es la posición (1…N), `date` se formatea `DD/MM/AAAA` a partir de `created_at`.

Convenciones:

- Orden del ranking: `score` descendente y, a igualdad, `created_at` ascendente (gana quien llegó antes). Una fila por partida; un mismo nombre puede aparecer varias veces.
- `Partidas` en el detalle es el número de puntuaciones guardadas (`count` de `scores`), no el de partidas iniciadas. `Mejor global` es el `max(score)`, o `0` si no hay filas.
- `name` se guarda en mayúsculas y recortado a 10 caracteres, como ya hace el modal.
- Los `id` de `games` deben coincidir con los de `GAMES` en `data.ts`. `data.ts` sigue siendo la fuente de verdad del catálogo.

## Plan de implementación

1. **Esquema.** Escribir `supabase/migrations/<versión>_games_and_scores.sql` con tablas, índice, `CHECK`, RLS y filas de `games`, y aplicarlo con `apply_migration`. Comprobar con `list_tables` y `get_advisors` (seguridad). La app no cambia.
2. **Tipos.** Generar `app/_lib/supabase/database.types.ts` con `generate_typescript_types` y tipar `createClient()` en `client.ts` y `server.ts` con `Database`. La app no cambia y `npm run build` sigue pasando.
3. **Lectura.** Crear `app/_lib/leaderboard.ts` con `getPlayableGameIds`, `getLeaderboard` y `getGameStats`, todos con `try/catch` que devuelven `null` ante un fallo. Aún no se usa.
4. **Detalle de juego.** Modificar `app/juegos/[id]/page.tsx`: leaderboard real y estadísticas reales para juegos `playable`, estado vacío `SÉ EL PRIMERO EN LA TABLA` si no hay filas, mensaje `RANKING NO DISPONIBLE` si la lectura falla, y `PRÓXIMAMENTE` para el resto. Estilos nuevos mínimos en `app/globals.css` para los estados vacíos.
5. **Salón de la fama.** Crear `app/_components/hall-of-fame.tsx` con la interfaz actual de `app/salon/page.tsx` (pestañas, podio, tabla), recibiendo por props los rankings por juego y los `id` `playable`. Debe soportar menos de 3 filas en el podio y los estados vacío, error y `PRÓXIMAMENTE`. Sustituir `app/salon/page.tsx` por un Server Component que carga los datos y renderiza el componente. Eliminar "TU MEJOR MARCA" y el uso de `useSession` en esa pantalla.
6. **Guardado.** Crear `app/_lib/save-score.ts`. Modificar `app/juegos/[id]/jugar/page.tsx` para usarlo con los estados del modal descritos en el alcance, y el aviso `PARTIDA DE PRUEBA · NO SE GUARDA` en juegos sin motor. Eliminar `app/_lib/use-scores.ts` y `ScoreEntry` de `app/_lib/types.ts`.
7. **Documentación del proyecto.** Actualizar `CLAUDE.md`: tablas `games` y `scores` y su RLS, `supabase/migrations/`, los módulos nuevos, que `use-scores.ts` ya no existe, que solo las puntuaciones de Asteroids se persisten, y corregir el recuento de juegos del catálogo (9 en total, 8 sin motor).

## Criterios de aceptación

- [ ] `list_tables` muestra `games` y `scores` con RLS activado, y `supabase/migrations/` contiene el SQL aplicado.
- [ ] `games` tiene 9 filas con los mismos `id` que `GAMES`, y solo `asteroids` tiene `playable = true`.
- [ ] `get_advisors` (seguridad) no reporta tablas sin RLS ni políticas permisivas sobre `games` o `scores`.
- [ ] Con la publishable key, un `INSERT` en `scores` para `asteroids` con `name` válido y `score` válido se acepta.
- [ ] Con la publishable key, un `INSERT` en `scores` para un juego con `playable = false` se rechaza.
- [ ] Un `INSERT` con `name` vacío, de más de 10 caracteres o en minúsculas, o con `score` negativo o mayor que 9999999, se rechaza.
- [ ] Con la publishable key, `UPDATE` y `DELETE` sobre `scores` y cualquier escritura sobre `games` no modifican ninguna fila.
- [ ] Al terminar una partida de Asteroids y pulsar GUARDAR PUNTUACIÓN, aparece una fila nueva en `scores` con `game_id = 'asteroids'`, el nombre en mayúsculas y la misma puntuación que mostraba el modal.
- [ ] Con el nombre vacío, el botón GUARDAR PUNTUACIÓN está desactivado.
- [ ] Si el guardado falla (por ejemplo, sin red), el modal muestra un mensaje de error, conserva el botón y permite reintentar sin perder la puntuación.
- [ ] El modal de `/juegos/rocas/jugar` y de `/juegos/caida/jugar` muestra `PARTIDA DE PRUEBA · NO SE GUARDA`, sin campo de nombre ni botón GUARDAR, y conserva JUGAR DE NUEVO y VOLVER AL VAULT.
- [ ] Tras guardar una puntuación, `/juegos/asteroids` la muestra en el leaderboard en la posición que le corresponde, y `/salon` (pestaña ASTEROIDS) también.
- [ ] Con dos filas de igual puntuación, aparece primero la más antigua.
- [ ] `/juegos/asteroids` muestra como máximo 10 filas, y `/salon` como máximo 12.
- [ ] En `/juegos/asteroids`, `Mejor global` y `Partidas` coinciden con `max(score)` y `count(*)` de `scores` para `asteroids`.
- [ ] Con `scores` vacío para `asteroids`, `/juegos/asteroids` y `/salon` muestran el estado vacío sin errores, y el podio del salón admite 0, 1 y 2 filas.
- [ ] `/juegos/bloque-buster` y la pestaña BLOQUE BUSTER de `/salon` muestran `PRÓXIMAMENTE` en lugar de puntuaciones, y ninguna pantalla usa ya `seededScores` salvo la home.
- [ ] `/salon` ya no muestra "TU MEJOR MARCA".
- [ ] Con una publishable key inválida en `.env.local`, `/juegos/asteroids` y `/salon` responden `200` con el mensaje `RANKING NO DISPONIBLE` en lugar de un error `500`.
- [ ] `app/_lib/use-scores.ts` no existe, y ningún fichero referencia `addScore` ni `ScoreEntry`.
- [ ] `/`, `/biblioteca`, `/about` y `/login` se comportan como antes, y `GET /api/health/supabase` sigue respondiendo `200`.
- [ ] Ningún fichero del repositorio referencia `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] Las filas de prueba creadas al verificar se han eliminado de `scores` con `execute_sql`.
- [ ] `CLAUDE.md` menciona `games`, `scores`, `supabase/migrations/` y `app/_lib/leaderboard.ts`.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **"Enlazadas" significa conectadas a datos reales.** Motivo: es lo que justifica crear las tablas; los enlaces de navegación ya existen en el `Nav`. Descartado: añadir enlaces cruzados entre pantallas (otro spec si hace falta).
- **Guardado anónimo con nombre libre, sin `user_id`.** Motivo: la autenticación real va en otro spec y no se quiere bloquear este por él. Contrapartida: cualquiera puede insertar y suplantar iniciales. Descartados: esperar a auth (deja los leaderboards vacíos sin forma de llenarlos) y `signInAnonymously()` (añade una pieza de auth que no está en ningún spec).
- **Tabla `games` con los 9 juegos y la columna `playable`.** Motivo: la clave foránea y la política RLS pueden garantizar que solo se guarden puntuaciones de juegos con motor, y activar un juego nuevo es un `UPDATE` más un motor. Descartados: solo `asteroids` (hay que tocar el esquema por cada juego nuevo) y la base de datos como fuente única del catálogo (obliga a mover portadas CSS, textos y categorías: spec propio).
- **`playable` en la BD y `ENGINES` en el código son dos fuentes distintas.** Motivo: la BD decide qué leaderboards son reales y el registro decide qué juegos tienen motor. Contrapartida: pueden divergir al añadir un juego (ver riesgos).
- **Los juegos sin motor muestran `PRÓXIMAMENTE` en sus rankings.** Motivo: mezclar datos falsos y reales en la misma pantalla confunde y nadie puede puntuar en ellos. Descartados: mantener `seededScores` y sembrar los ejemplos en la BD (datos falsos en producción).
- **Se reemplaza `addScore` por completo.** Motivo: los juegos simulados no tienen ranking que alimentar, y mantener dos caminos de guardado duplica código. Sus modales dejan de ofrecer guardar. Descartado: escribir también en `localStorage` (estado paralelo sin lectores).
- **Sin migrar las puntuaciones de `localStorage`.** Motivo: eran de partidas simuladas o de pruebas, sin valor real, y el ranking es anónimo.
- **Una fila por partida, top 10 en el detalle y 12 en el salón.** Motivo: sin identidad real no se puede agrupar por jugador de forma fiable. Descartado: mejor puntuación por nombre (dos personas con las mismas iniciales se pisan).
- **Desempate por fecha ascendente.** Motivo: premia a quien llegó primero a la marca, y el orden es determinista.
- **Estadísticas reales solo en el detalle.** Motivo: acota el spec; `GameCard`, la home y la biblioteca no consultan la BD. Contrapartida: las cifras inventadas de `best` y `plays` de `ASTEROIDS` en `data.ts` siguen visibles en tarjetas y pueden contradecir al detalle. Se asume y se corrige en un spec posterior.
- **Se elimina "TU MEJOR MARCA" del salón.** Motivo: rango y puntuación eran inventados a partir de la sesión de `localStorage`. Descartado: calcularlo por nombre (suplantable y frágil si se cambian las iniciales en el modal).
- **Restricciones en la tabla (`CHECK` y RLS), sin antitrampas.** Motivo: es lo mínimo para que la base de datos no acepte basura evidente sin ampliar el alcance. Tope de puntuación de 9.999.999 elegido como cota holgada respecto a lo que alcanza el motor. Descartado: rate limiting y Route Handler con validación de plausibilidad.
- **Lectura en Server Components con el cliente de servidor; escritura desde el navegador con el cliente de navegador.** Motivo: no hay JavaScript extra para leer, los datos llegan renderizados y la inserción anónima es una sola llamada protegida por RLS. Las páginas leen cookies, así que se renderizan por petición y reflejan una puntuación nueva al navegar.
- **Tipos generados y clientes tipados.** Motivo: el spec 04 lo aplazó a este spec, y evita consultas con columnas mal escritas.
- **Migración con `apply_migration` más una copia del SQL en `supabase/migrations/`.** Motivo: queda versionada en git sin instalar CLI ni Docker, como acordó el spec 04. Descartado: dejar el historial solo en el proyecto remoto (sin copia en el repositorio, no se puede reconstruir).
- **`Partidas` cuenta puntuaciones guardadas.** Motivo: es lo único que la BD sabe; las partidas abandonadas sin guardar no se registran.

## Riesgos identificados

| Riesgo                                                                                              | Mitigación                                                                                                                                           |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cualquiera puede insertar puntuaciones falsas o ofensivas con la publishable key (pública).         | Aceptado en este spec. Los `CHECK` limitan formato y tope, y no hay `UPDATE` ni `DELETE`. Moderar y antitrampas van en un spec propio.               |
| `playable` en la BD y `ENGINES` en el código divergen al añadir un juego.                           | El plan de `CLAUDE.md` indica que activar un juego implica ambas cosas. Se revisa si se automatiza.                                                  |
| Supabase no responde y las páginas del ranking fallan.                                              | Los helpers devuelven `null` y las páginas muestran `RANKING NO DISPONIBLE`. Cubierto por un criterio.                                               |
| Las páginas leen la BD en cada petición (`/salon` deja de ser estática).                            | Aceptable con el volumen actual; el índice `scores_game_rank_idx` cubre la consulta del top. Se reevalúa con caché si el tráfico crece.              |
| Migración aplicada directamente al remoto: no hay rollback ni entorno de pruebas.                   | Revisar el SQL antes de aplicarlo y comprobar con `list_tables` y `get_advisors`. Los cambios posteriores van en migraciones nuevas, nunca editadas. |
| La copia del SQL en el repositorio y el esquema remoto se desincronizan.                            | La versión del fichero sale de `list_migrations` tras aplicarla, y la verificación contrasta ambos.                                                  |
| La verificación manual deja filas de prueba en la tabla real, que no se pueden borrar desde la app. | Borrarlas con `execute_sql` al terminar. Cubierto por un criterio.                                                                                   |
| La fecha formateada puede variar entre servidor y navegador por la zona horaria.                    | Formatear siempre en servidor con `es-ES` y zona fija, sin repetir el formateo en el cliente.                                                        |
| Un nombre vacío tras recortar espacios llega a la BD y falla el `CHECK`.                            | El botón GUARDAR se desactiva con el nombre vacío; el `CHECK` es la red de seguridad. Cubierto por criterios.                                        |

## Lo que **no** entra en este spec

- Autenticación, `user_id` y "tu mejor marca".
- Antitrampas, rate limiting y moderación de nombres.
- Migrar las puntuaciones de `localStorage`.
- Pasar el catálogo completo (`GAMES`) a la base de datos.
- Datos reales en `GameCard`, la home y la biblioteca.
- Enlaces cruzados entre pantallas y realtime.
- Motores reales para los otros 8 juegos.
- Paginación y filtros por fecha.
- Tests automatizados.

Cada uno de estos puntos, si se aborda, va en su propio spec.
