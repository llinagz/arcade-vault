# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es Arcade Vault

Plataforma para jugar online y competir por la mayor cantidad de puntos.

## Estado del proyecto

Sobre el andamiaje de `create-next-app` (Next.js 16.3.2, React 19.2, Tailwind CSS v4, ESLint 9, TypeScript) ya existen las pantallas del MVP visual: catálogo (`app/page.tsx`), detalle de juego, juego jugable, salón de la fama y login. Todo el estado (sesión de usuario, puntuaciones) vive en `localStorage` vía `app/_lib/use-scores.ts` y `app/_components/session-provider.tsx` — no hay base de datos todavía.

Existe la infraestructura base de Supabase (clientes, refresco de sesión en `proxy.ts` y un endpoint de salud), pero todavía nada la usa: sesión y puntuaciones siguen en `localStorage` hasta los specs de autenticación y base de datos.

`asteroids` es el primer juego con motor real (canvas en `app/_games/asteroids.ts`, jugable en `/juegos/asteroids/jugar`). Los otros 7 juegos del catálogo, incluido `rocas`, siguen con la simulación de puntuación aleatoria de la página `/jugar`.

## Spec Driven Design

Este proyecto sigue un flujo de Spec Driven Design basado en `/spec` y `/spec-impl`, siguiendo las buenas prácticas de https://github.com/Klerith/fernando-skills.

Las skills de ese repositorio se instalan con:

```bash
npx skills@latest add Klerith/fernando-skills
```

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
- Rutas: `/` (catálogo), `/juegos/[id]` (detalle + leaderboard), `/juegos/[id]/jugar` (juego jugable), `/salon` (salón de la fama), `/login`.
- `app/_lib/data.ts` centraliza el catálogo de juegos (`GAMES`), categorías (`CATS`) y el generador determinista de puntuaciones de ejemplo (`seededScores`). `app/_lib/types.ts` define los tipos de dominio (`Game`, `ScoreRow`, `SessionUser`, `ScoreEntry`).
- Motores de juego (`app/_games/`): cada juego con motor real es **un fichero** `app/_games/<id>.ts` que exporta una factoría `GameFactory` (`(canvas, callbacks) => GameEngine`). `types.ts` define el contrato: `GameCallbacks` (`onScore`, `onLives`, `onLevel`, `onGameOver`, que el motor invoca solo cuando el valor cambia) y `GameEngine` (`pause`, `resume`, `restart`, `end`, `destroy`). `registry.ts` exporta `ENGINES`, el mapa `id de juego -> GameFactory`; hoy solo contiene `asteroids` (`app/_games/asteroids.ts`, port de `references/started-games/02-asteroids/game.js`: canvas lógico de 800×600, espacio toroidal, estado encapsulado en la factoría y sin HUD ni `GAME OVER` en el canvas, salvo el aviso `DISPARO TRIPLE`). `app/_components/game-canvas.tsx` (`GameCanvas`) monta el motor en un `<canvas>` dentro de `.crt-screen` y lo destruye al desmontar; expone `end()` y `restart()` por `ref`. `app/juegos/[id]/jugar/page.tsx` consulta `ENGINES[game.id]`: si hay motor, usa `GameCanvas` y toma puntuación, vidas y nivel del HUD del motor, con pausa por botón, `P`/`Esc` y pestaña oculta, y el modal de fin de partida guarda con `addScore`; si no lo hay, conserva la simulación (`.game-arena`). Para añadir un juego real: crear su fichero en `app/_games/`, registrarlo en `ENGINES` y añadirlo a `GAMES`.
- Persistencia: la sesión de usuario y las puntuaciones se guardan en `localStorage` (`app/_components/session-provider.tsx` expone `useSession()`; `app/_lib/use-scores.ts` expone `addScore()`). Supabase está integrado como infraestructura pero sin uso todavía (ver siguiente punto).
- Supabase (proyecto remoto, sin stack local ni Supabase CLI): `app/_lib/supabase/` contiene `env.ts` (`getSupabaseEnv()`, lanza un error que nombra la variable ausente), `client.ts` (`createClient()` de navegador), `server.ts` (`createClient()` asíncrono para Server Components, Route Handlers y Server Actions) y `session.ts` (`updateSession()`, refresca el token con `getClaims()`). Los clientes no se cachean: cada llamada crea uno nuevo. `proxy.ts` (raíz; convención de Next.js 16 que sustituye a `middleware.ts`) invoca `updateSession` en cada petición salvo estáticos e imágenes, y no redirige ni bloquea ninguna ruta. `GET /api/health/supabase` (`app/api/health/supabase/route.ts`) responde `200 { status: "ok" }` o `500 { status: "error" }` según llegue al endpoint de salud de Auth.
- Variables de entorno de Supabase (en `.env.local`, ignorado por git; plantilla en `.env.local.example`): `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (formato `sb_publishable_...`). Son obligatorias: sin ellas el proxy falla en todas las rutas. No se usa ninguna service role key (ni cliente administrativo que se salte RLS).
- Componentes compartidos en `app/_components/` (`nav.tsx`, `game-card.tsx`, `game-canvas.tsx`, `session-provider.tsx`).
- Estilos con Tailwind v4 vía `@import "tailwindcss"` en `app/globals.css`; variables de tema (`--color-background`, `--font-sans`, etc.) definidas con el bloque `@theme inline` de Tailwind v4, no en `tailwind.config`.
- Fuentes con `next/font/google` (Geist, Geist Mono), expuestas como variables CSS y consumidas desde `@theme inline`.
- Alias de imports: `@/*` apunta a la raíz del proyecto (`tsconfig.json`).
- Formateo automático: un hook `PostToolUse` (`.claude/settings.json` + `.claude/hooks/format-file.mjs`) pasa cada fichero creado/editado por Prettier y, si es JS/TS, por `eslint --fix`. Para formatear todo el repo a mano: `npm run format` (o `npm run format:check` sin escribir).
