# 01 · MVP de pantallas visuales de Arcade Vault

**Estado:** Implementado
**Depende de:** —
**Fecha:** 2026-08-25

**Objetivo:** Portar a Next.js (App Router, TypeScript) las cinco pantallas visuales definidas en `references/templates/` (Biblioteca, Detalle, Reproductor, Salón de la Fama, Login) como una experiencia navegable con sesión y puntuaciones simuladas en cliente, sin implementar ninguna lógica de juego real.

## Alcance

**Dentro:**
- Cinco pantallas: Biblioteca (`/`), Detalle de juego (`/juegos/[id]`), Reproductor (`/juegos/[id]/jugar`), Salón de la Fama (`/salon`) y Login (`/login`).
- Navegación (`Nav`) con estado activo, menú móvil, contador de créditos decorativo y botón de sesión.
- Sesión de usuario simulada en cliente (localStorage `av_user`), sin backend ni validación real de credenciales.
- Persistencia de puntuaciones guardadas en cliente (localStorage `av_scores`), sin lectura posterior en esta fase (igual que el template original).
- Migración de los datos mock (`GAMES`, `CATS`, `seededScores`) a TypeScript tipado.
- Reproductor con HUD y "juego" puramente decorativo: puntuación que sube sola por temporizador, sin mecánica real de ningún juego.
- Reutilización del CSS ya migrado en `app/globals.css`; para cualquier ajuste adicional no cubierto por ese CSS, usar utilidades de Tailwind v4 en vez de CSS nuevo a mano.

**Fuera:**
- Cualquier lógica de juego real (colisiones, físicas, input de juego jugable). El "juego" del reproductor sigue siendo una animación decorativa, igual que en el template.
- Backend, base de datos de usuarios o API de autenticación real. El login acepta cualquier usuario/contraseña; conectar esto a una base de datos real queda fuera de este spec.
- Lectura o ranking real de `av_scores` guardadas por el usuario (el Salón de la Fama y el Detalle siguen mostrando únicamente el ranking simulado `seededScores`).
- Internacionalización / soporte multi-idioma (todo el contenido queda en español, como en el template).
- Botones sociales de login (Google/GitHub): se muestran decorativos, sin integración real.

## Modelo de datos

Todo tipado en TypeScript, ubicado en `app/_lib/`:

```ts
type Categoria = "TODOS" | "ARCADE" | "PUZZLE" | "SHOOTER" | "VERSUS";

type Game = {
  id: string;
  title: string;
  short: string;
  long: string;
  cat: Exclude<Categoria, "TODOS">;
  cover: string; // clase CSS de portada, ej. "cover-bricks"
  color: "cyan" | "magenta" | "yellow" | "green";
  best: number;
  plays: string; // ej. "12.4K"
};

type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // "DD/MM/AAAA"
};

type SessionUser = {
  name: string;
};

type ScoreEntry = {
  game: string; // Game.id
  score: number;
  name: string;
  at: number; // Date.now()
};
```

- `GAMES: Game[]`, `CATS: Categoria[]`, `PLAYERS: string[]` y `seededScores(seed, count)` se migran literalmente desde `data.jsx`, tipados.
- `localStorage["av_user"]`: `SessionUser | null`.
- `localStorage["av_scores"]`: `ScoreEntry[]` (solo append; no se lee en esta fase).

## Plan de implementación

1. **Datos y tipos.** Crear `app/_lib/types.ts` y `app/_lib/data.ts` con `Game`, `ScoreRow`, `SessionUser`, `ScoreEntry`, `GAMES`, `CATS`, `PLAYERS` y `seededScores`, migrados de `data.jsx`.
2. **Sesión de usuario.** Crear `app/_components/session-provider.tsx` (client component, contexto de React) que lee/escribe `localStorage["av_user"]` y expone `user`, `login(user: SessionUser | null)`, `logout()`. Envolver `{children}` en `app/layout.tsx` con este provider.
3. **Puntuaciones.** Crear `app/_lib/use-scores.ts` con `addScore(entry: Omit<ScoreEntry, "at">)` que hace `push` a `localStorage["av_scores"]` con `at: Date.now()`, replicando `handleSaveScore` del template.
4. **Navegación.** Crear `app/_components/nav.tsx` (client component) usando `usePathname` y `Link` de `next/navigation`/`next/link`: enlaces Biblioteca/Salón, resaltado activo (Biblioteca también activa en `/juegos/*`), contador de créditos, botón de sesión (nombre + cerrar sesión, o "Iniciar Sesión" → `/login`), menú móvil con backdrop. Integrar en `app/layout.tsx` sustituyendo el layout actual, y añadir el footer institucional (`© 2026 ARCADE VAULT · ... · v2.6.0`) debajo de `{children}`.
5. **Biblioteca (`app/page.tsx`).** Hero con título parpadeante, buscador + chips de categoría (estado cliente), grid de `GameCard` (`app/_components/game-card.tsx`, con efecto tilt al mover el ratón) enlazando a `/juegos/[id]`. Sustituye el `page.tsx` boilerplate de `create-next-app`.
6. **Detalle (`app/juegos/[id]/page.tsx`).** Portada, tags, descripción larga, stat-strip (partidas/mejor global/dificultad), leaderboard con `seededScores`, botones "Jugar ahora" (→ `/juegos/[id]/jugar`) y "Volver al vault" (→ `/`). `notFound()` si el `id` no existe en `GAMES`.
7. **Reproductor (`app/juegos/[id]/jugar/page.tsx`, client component).** HUD (jugador, puntuación, vidas, nivel), pantalla CRT decorativa con la arena animada por CSS, temporizador que incrementa la puntuación de forma aleatoria (mock, sin lógica de juego), pausa/reanudar, fin de partida con modal para introducir nombre y guardar puntuación (usa `useScores` + sesión activa o "INVITADO"), reinicio, salir a Detalle.
8. **Salón de la Fama (`app/salon/page.tsx`).** Tabs por juego (`GAMES`), podio top-3, tabla completa con `seededScores`, fila "tu mejor marca" cuando hay sesión iniciada.
9. **Login (`app/login/page.tsx`).** Tabs "Iniciar sesión"/"Crear cuenta", formulario mock (acepta cualquier usuario/contraseña, sin validación), botón "Jugar como invitado" (`login(null)`), botones sociales decorativos sin funcionalidad. Al enviar, llama a `login()` del contexto y redirige a `/`.
10. **Repaso de estilos.** Verificar que todas las clases usadas por los componentes migrados ya existen en `app/globals.css` (la migración de estilos y fuentes ya está hecha); cualquier ajuste puntual nuevo se resuelve con utilidades Tailwind v4, no con CSS adicional a mano.
11. **Limpieza.** Retirar cualquier asset del boilerplate de `create-next-app` (`next.svg`, `vercel.svg`, etc.) que quede sin uso tras el cambio.

## Criterios de aceptación

- [ ] `/` muestra la Biblioteca con buscador, chips de categoría que filtran en vivo y grid de tarjetas enlazando a `/juegos/[id]`.
- [ ] `/juegos/[id]` muestra portada, información y tabla de mejores puntuaciones (mock) para cada uno de los 8 juegos de `GAMES`; un `id` inexistente devuelve 404.
- [ ] `/juegos/[id]/jugar` muestra el HUD y la pantalla CRT animada, permite pausar/reanudar, finalizar partida y guardar la puntuación con nombre editable; la puntuación guardada persiste en `localStorage` tras recargar la página.
- [ ] `/salon` muestra pestañas por juego, podio top-3 y tabla completa; si hay sesión iniciada aparece la fila "tu mejor marca".
- [ ] `/login` permite iniciar sesión o crear cuenta con cualquier usuario/contraseña, o entrar como invitado; tras entrar, el nav muestra el nombre de usuario y un botón para cerrar sesión.
- [ ] La sesión (`av_user`) persiste en `localStorage` tras recargar la página o volver a abrir el navegador.
- [ ] El nav resalta el enlace activo (Biblioteca también activa en `/juegos/*`) y el menú móvil (hamburguesa) funciona en viewport estrecho.
- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] No se ha implementado ninguna lógica de juego real: el "juego" del reproductor es puramente decorativo/simulado, como en el template original.

## Decisiones tomadas y descartadas

- **Rutas reales de Next.js App Router** (`/`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/salon`, `/login`) en vez del hash-router casero del template. Motivo: navegación nativa del navegador (back/forward), mejor SEO. Descartado: mantener el hash-router de una sola ruta.
- **Reproductor con puntuación simulada** (mock animado), igual que el template: no es un juego real, pero mantiene la sensación de producto terminado. Descartado: pantalla estática sin temporizador ni cambios.
- **Persistencia en `localStorage`** para sesión de usuario y puntuaciones guardadas, sin backend. Descartado: estado solo en memoria (se perdería al recargar).
- **Login/registro sin validación real:** cualquier usuario/contraseña "inicia sesión". Es una decisión temporal — el usuario indicó que eventualmente esto vendrá de una base de datos real; conectar un backend de autenticación queda fuera de alcance de este spec.
- **`av_scores` se guarda pero no se lee** en ninguna pantalla de este MVP, replicando el comportamiento del template original (el Salón y el Detalle solo muestran `seededScores`). Una futura spec podría incorporar el ranking propio real.
- **Estilos:** se reutiliza el CSS ya migrado en `app/globals.css` (variables `--cyan`/`--magenta`/etc. y clases como `.btn`, `.card`, `.av-nav`); cualquier ajuste adicional se resuelve con utilidades Tailwind v4 en vez de añadir CSS nuevo a mano. Fuentes (`Press Start 2P` + `JetBrains Mono`) ya están migradas en `app/layout.tsx`.
- **Todo el código nuevo vive dentro de `app/`** (carpetas privadas con guion bajo: `app/_components/`, `app/_lib/`), sin crear `components/` ni `lib/` en la raíz del repo.
- **TypeScript tipado** (`.tsx`/`.ts`) para todos los componentes y datos migrados, en vez de JSX sin tipos.

## Riesgos identificados

- `localStorage` puede no estar disponible (modo incógnito estricto, SSR inicial): se mitiga envolviendo cada lectura/escritura en `try/catch`, igual que hace el template original.
