# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es Arcade Vault

Plataforma para jugar online y competir por la mayor cantidad de puntos.

## Estado del proyecto

Sobre el andamiaje de `create-next-app` (Next.js 16.3.2, React 19.2, Tailwind CSS v4, ESLint 9, TypeScript) ya existen las pantallas del MVP visual: catálogo (`app/page.tsx`), detalle de juego, juego jugable, salón de la fama y login. La sesión de usuario sigue en `localStorage` (`app/_components/session-provider.tsx`) hasta el spec de autenticación. Las puntuaciones de Asteroids ya se persisten en Supabase (tablas `games` y `scores`), y es lo único que se guarda: el guardado es anónimo, con nombre libre y sin `user_id`.

Existe la infraestructura base de Supabase (clientes tipados, refresco de sesión en `proxy.ts` y un endpoint de salud) y la usan los leaderboards de `/juegos/[id]` y `/salon` y el guardado del modal de fin de partida de los juegos con motor. La home, la biblioteca, las pestañas de `/salon` y `GameCard` leen `getPlayableGameIds()` en el servidor y solo muestran los juegos con `playable = true` en Supabase; el resto de `GAMES` (`best`, `plays`, etc. de `data.ts`) queda oculto en todas las listas. Si Supabase no responde (`getPlayableGameIds()` devuelve `null`) se conserva el catálogo completo de `data.ts` como degradación controlada, igual que el resto de lecturas de ranking.

`asteroids`, `tetris` y `arkanoid` son los juegos con motor real (canvas en `app/_games/asteroids.ts`, `app/_games/tetris.ts` y `app/_games/arkanoid.ts`, jugables en `/juegos/asteroids/jugar`, `/juegos/tetris/jugar` y `/juegos/arkanoid/jugar`). El catálogo tiene 11 juegos: los otros 8, incluido `rocas`, `bloque-buster` (la entrada simulada de Arkanoid, distinta de `arkanoid`) y `caida` (la entrada simulada de Tetris, distinta de `tetris`), no aparecen en ninguna lista (home, biblioteca, pestañas de `/salon`) y sus rutas `/juegos/[id]` y `/juegos/[id]/jugar` devuelven `notFound()` cuando se conoce con certeza que `playable = false`; solo si la consulta a Supabase falla (`playableIds === null`) se sigue mostrando esa ficha con `PRÓXIMAMENTE` y, en `/jugar`, con la simulación de puntuación aleatoria y el aviso `PARTIDA DE PRUEBA · NO SE GUARDA`, para no bloquear el acceso por un fallo transitorio.

## Spec Driven Design

Este proyecto sigue un flujo de Spec Driven Design basado en `/spec` y `/spec-impl`, siguiendo las buenas prácticas de https://github.com/Klerith/fernando-skills.

Las skills de ese repositorio se instalan con:

```bash
npx skills@latest add Klerith/fernando-skills
```

Para añadir un juego jugable con leaderboard real (desde `references/started-games/` o desde una descripción) se usa `/nuevo-juego` (`.claude/skills/nuevo-juego/`): genera su spec en `Borrador` con el patrón de los specs 05 y 06, y luego se implementa con `/spec-impl`.

Antes de invocar `/nuevo-juego` conviene decidir **qué** juego toca a continuación con el subagente `game-planner` (`.claude/agents/game-planner.md`): analiza el catálogo (`GAMES`/`ENGINES`), las referencias sin portar y la tabla de encaje de `encaje-plataforma.md` para recomendar un candidato con justificación y esfuerzo estimado, sin escribir código ni specs. Mantiene su propia memoria versionada en `.claude/agents/game-planner/memoria-sugerencias.md` para no repetir sugerencias ya hechas, descartadas o implementadas.

Para añadir o verificar los 3 skins de paleta de colores (`neon`, `retro`, `clasico`, este último por defecto) de un juego con motor real se usa el subagente `skin-designer` (`.claude/agents/skin-designer.md`): a diferencia de `game-planner`, sí escribe y edita código (el tipo `Skin` de `app/_games/types.ts`, el `PALETTES` de cada motor, el `SkinProvider` y el selector del HUD), y documenta su estado en `references/game-with-themes.md`.

## Skills

Usa siempre /frontend-design para diseñar interfaces de usuario.

## Next.js 16: no asumas conocimiento previo

Este proyecto usa una versión de Next.js con cambios de ruptura respecto a versiones anteriores. **Antes de escribir código**, consulta la guía relevante en `node_modules/next/dist/docs/` (en monorepos puede que `next` no sea visible desde la raíz del repo — resuélvelo relativo a este archivo). Presta especial atención a los avisos de deprecación.

Docs más relevantes para empezar:

- `01-app/01-getting-started/02-project-structure.md`
- `01-app/01-getting-started/03-layouts-and-pages.md`
- `01-app/01-getting-started/05-server-and-client-components.md`
- `01-app/01-getting-started/18-upgrading.md`

Nota de tipos: `app/layout.tsx` usa `LayoutProps<"/">` (tipo de ruta generado automáticamente) en lugar de tipar `children` manualmente — es el patrón esperado en esta versión de Next.js, no un error.

El bloque al final de `AGENTS.md` es regenerado por `next dev` (ver `node_modules/next/dist/server/lib/generate-agent-files.js`); si aparece como cambio sin comitear tras ejecutar `next dev`, coméntalo junto con el resto del trabajo en vez de eliminarlo.

No hay suite de tests configurada todavía.

## Arquitectura

- App Router (`app/`), sin Pages Router.
- Rutas: `/` (catálogo), `/juegos/[id]` (detalle + leaderboard real), `/juegos/[id]/jugar` (juego jugable), `/salon` (salón de la fama, Server Component renderizado por petición con `await connection()`), `/login`.
- `app/_lib/data.ts` centraliza el catálogo de juegos (`GAMES`, fuente de verdad del catálogo), categorías (`CATS`) y el generador determinista de puntuaciones de ejemplo (`seededScores`), que hoy solo usa `app/_components/home-activity.tsx`. `app/_lib/types.ts` define los tipos de dominio (`Game`, `ScoreRow`, `SessionUser`).
- Motores de juego (`app/_games/`): cada juego con motor real es **un fichero** `app/_games/<id>.ts` que exporta una factoría `GameFactory` (`(canvas, callbacks) => GameEngine`). `types.ts` define el contrato: `GameCallbacks` (`onScore`, `onLives`, `onLevel`, `onGameOver`, que el motor invoca solo cuando el valor cambia), `GameEngine` (`pause`, `resume`, `restart`, `end`, `destroy`) y `GameDefinition` (`{ factory: GameFactory; showLives?: boolean }`, `showLives` por defecto `true`). `registry.ts` exporta `ENGINES`, el mapa `id de juego -> GameDefinition`; contiene `asteroids` (`app/_games/asteroids.ts`, port de `references/started-games/02-asteroids/game.js`: canvas lógico de 800×600, espacio toroidal, estado encapsulado en la factoría y sin HUD ni `GAME OVER` en el canvas, salvo el aviso `DISPARO TRIPLE`), `tetris` (`app/_games/tetris.ts`, `showLives: false`: tablero 10×20 centrado con panel `SIGUIENTE`, bolsa de 7 piezas, rotación simple en 4 estados con un intento de desplazamiento lateral, gravedad por nivel con DAS/ARR en el movimiento lateral, caída suave y dura, puntuación guideline y fin de partida sin vidas) y `arkanoid` (`app/_games/arkanoid.ts`, port de `references/started-games/04-arkanoid/game.js` y `levels.js`: paleta y pelota con colisión AABB, 10 pts por bloque, 3 vidas, 5 niveles con sus patrones de bloques y multiplicadores de velocidad ×1.00–×1.46, `dt` acotado a 0,05 s, solo teclado (`←`/`→`) y sin el spritesheet original: bloques, paleta y pelota se dibujan con gradientes de Canvas 2D). `app/_components/game-canvas.tsx` (`GameCanvas`) monta el motor en un `<canvas>` dentro de `.crt-screen` y lo destruye al desmontar; expone `end()` y `restart()` por `ref`. `app/juegos/[id]/jugar/page.tsx` es un Server Component que resuelve el `id`, llama a `getPlayableGameIds()` y responde `notFound()` si el juego no existe en `GAMES` o si consta explícitamente como `playable = false`; si es jugable (o si Supabase falló y no se puede saber), delega en el Client Component `game-player-client.tsx` (`GamePlayerClient`), que consulta `ENGINES[game.id]` como `GameDefinition` y lee `showLives` (`def?.showLives ?? true`) para decidir si muestra el indicador de vidas del HUD y si `restart()` fuerza `setLives(3)`; si hay motor, usa `GameCanvas` y toma puntuación y nivel del HUD del motor (vidas solo si `showLives`), con pausa por botón, `P`/`Esc` y pestaña oculta, y el modal de fin de partida guarda con `saveScore()` (estados `guardando`, `guardada` y `error` con reintento, y GUARDAR desactivado con el nombre vacío); si no hay motor, conserva la simulación (`.game-arena`) y el modal solo muestra `PARTIDA DE PRUEBA · NO SE GUARDA`. Para añadir un juego real hay que hacer **dos cosas**, porque `ENGINES` (código) y `games.playable` (BD) son fuentes distintas y pueden divergir: crear su fichero en `app/_games/`, registrarlo en `ENGINES` y añadirlo a `GAMES`, y poner `playable = true` en su fila de `games` con una migración nueva en `supabase/migrations/`. La skill `/nuevo-juego` recoge este patrón y los supuestos fijos de la plataforma (lienzo 800×600, 3 vidas en `/jugar`, solo teclado) en `.claude/skills/nuevo-juego/encaje-plataforma.md`.
- Persistencia: la sesión de usuario se guarda en `localStorage` (`app/_components/session-provider.tsx` expone `useSession()`). Las puntuaciones se guardan en Supabase con `saveScore()` (`app/_lib/save-score.ts`, cliente de navegador): solo las de juegos con `playable = true`, hoy `asteroids`, `tetris` y `arkanoid`. `app/_lib/use-scores.ts` y el antiguo `localStorage["av_scores"]` ya no existen ni se migran.
- Supabase (proyecto remoto, sin stack local ni Supabase CLI): `app/_lib/supabase/` contiene `env.ts` (`getSupabaseEnv()`, lanza un error que nombra la variable ausente), `client.ts` (`createClient()` de navegador), `server.ts` (`createClient()` asíncrono para Server Components, Route Handlers y Server Actions) y `session.ts` (`updateSession()`, refresca el token con `getClaims()`). `database.types.ts` contiene los tipos generados con la herramienta MCP `generate_typescript_types` (se regeneran tras cada migración) y `createClient()` de `client.ts` y `server.ts` están tipados con `Database`. Los clientes no se cachean: cada llamada crea uno nuevo. `proxy.ts` (raíz; convención de Next.js 16 que sustituye a `middleware.ts`) invoca `updateSession` en cada petición salvo estáticos e imágenes, y no redirige ni bloquea ninguna ruta. `GET /api/health/supabase` (`app/api/health/supabase/route.ts`) responde `200 { status: "ok" }` o `500 { status: "error" }` según llegue al endpoint de salud de Auth.
- Base de datos (esquema `public`): `games` (`id` = `Game.id` de `data.ts`, `title`, `playable`; 11 filas, `playable = true` en `asteroids`, `tetris` y `arkanoid`) y `scores` (`id`, `game_id` con clave foránea a `games`, `name`, `score`, `created_at`; índice `scores_game_rank_idx` sobre `game_id, score desc, created_at asc`). Restricciones `CHECK` en `scores`: `name` en mayúsculas y de 1 a 10 caracteres tras `btrim`, y `score` entre 0 y 9999999. RLS activado en ambas: `games` solo admite `SELECT` para `anon` y `authenticated`; `scores` admite `SELECT` e `INSERT` para ambos roles, y el `INSERT` exige que el juego tenga `playable = true`; no hay `UPDATE` ni `DELETE` en ninguna. Sin autenticación ni antitrampas: cualquiera con la publishable key puede insertar una puntuación que cumpla los `CHECK`.
- Migraciones: el SQL vive en `supabase/migrations/<versión>_<nombre>.sql` y se aplica al proyecto remoto con la herramienta MCP `apply_migration` (sin `config.toml`, CLI ni Docker). La versión del fichero es la que devuelve `list_migrations` tras aplicarla. Una migración aplicada no se edita: los cambios van en migraciones nuevas. Tras aplicar una, se comprueba con `list_tables` y `get_advisors` (seguridad) y se regeneran los tipos.
- Lectura de rankings (servidor): `app/_lib/leaderboard.ts` exporta `getPlayableGameIds()`, `getLeaderboard(gameId, limit)` (orden por `score` descendente y `created_at` ascendente; `date` formateada `DD/MM/AAAA` en servidor con `es-ES` y zona `Europe/Madrid`) y `getGameStats(gameId)` (`best` y `plays`, este último el número de puntuaciones guardadas). Todas devuelven `null` ante cualquier fallo de Supabase y las páginas muestran `RANKING NO DISPONIBLE` en lugar de un `500`. Los usan `/juegos/[id]` (top 10 y estadísticas reales para juegos `playable`) y `/salon` (hasta 12 filas por juego). `getPlayableGameIds()` se usa además para decidir qué juegos aparecen en absoluto: `app/page.tsx` y `app/biblioteca/page.tsx` (Server Components) la llaman para filtrar `GAMES` antes de pasarlo a sus partes cliente (`biblioteca-client.tsx`), y `hall-of-fame.tsx` filtra con ella las pestañas de `/salon`; si la consulta falla (`null`) se muestra el catálogo completo de `data.ts` en vez de vaciar la app.
- Variables de entorno de Supabase (en `.env.local`, ignorado por git; plantilla en `.env.local.example`): `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (formato `sb_publishable_...`). Son obligatorias: sin ellas el proxy falla en todas las rutas. No se usa ninguna service role key (ni cliente administrativo que se salte RLS).
- Componentes compartidos en `app/_components/` (`nav.tsx`, `game-card.tsx`, `game-canvas.tsx`, `session-provider.tsx`, `hall-of-fame.tsx` —interfaz cliente del salón: pestañas, podio de 0 a 3 puestos y tabla— y `leaderboard-notice.tsx` —avisos vacío, `PRÓXIMAMENTE` y error de los rankings—).
- Estilos con Tailwind v4 vía `@import "tailwindcss"` en `app/globals.css`; variables de tema (`--color-background`, `--font-sans`, etc.) definidas con el bloque `@theme inline` de Tailwind v4, no en `tailwind.config`.
- Fuentes con `next/font/google` (Geist, Geist Mono), expuestas como variables CSS y consumidas desde `@theme inline`.
- Alias de imports: `@/*` apunta a la raíz del proyecto (`tsconfig.json`).
- Formateo automático: un hook `PostToolUse` (`.claude/settings.json` + `.claude/hooks/format-file.mjs`) pasa cada fichero creado/editado por Prettier y, si es JS/TS, por `eslint --fix`. Para formatear todo el repo a mano: `npm run format` (o `npm run format:check` sin escribir).
