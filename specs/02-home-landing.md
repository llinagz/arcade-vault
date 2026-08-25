# 02 · Home / Landing page

**Estado:** Implementado
**Depende de:** 01
**Fecha:** 2026-08-25

**Objetivo:** Portar `references/templates/home-about/home.jsx` como la nueva página raíz (`/`), a modo de landing desde la que se "viaja" al resto de pantallas, moviendo la Biblioteca actual a `/biblioteca`.

## Alcance

**Dentro:**
- Nueva Home en `/` (`app/page.tsx`), migrada de `home.jsx`: hero con siluetas decorativas flotantes, sección "¿Por qué Arcade Vault?", preview de 6 juegos (`GAMES.slice(0, 6)`), stats, "Actividad en Vivo" (últimas puntuaciones + top jugadores del día), precios/FAQ, y CTA final.
- Migración de la Biblioteca actual (contenido íntegro de `app/page.tsx`: buscador, chips de categoría, grid de `GameCard`) a la nueva ruta `app/biblioteca/page.tsx`, sin cambios de comportamiento.
- Actualización de todos los enlaces internos que hoy apuntan a `/` esperando llegar a la Biblioteca (nav, botón "volver al vault" del Detalle, botón de salida del Reproductor, enlace "volver" del Salón, redirección tras login) para que apunten a `/biblioteca`.
- Nav: añadir enlace "Inicio" (`/`, antes de "Biblioteca") y enlace "Acerca de" (`/about`) tanto en el menú de escritorio como en el móvil. `/about` no se implementa en este spec — el enlace apuntará a una ruta inexistente que Next.js resuelve como 404 hasta que exista una spec futura para ella.
- Efecto de aparición al hacer scroll (`IntersectionObserver` sobre `.reveal`) para las secciones de la Home, migrado como hook de cliente.
- Migración a `app/globals.css` de las clases CSS de `references/templates/home-about/styles.css` que usa `home.jsx` y que no existen ya en el CSS migrado (hero, siluetas, feature cards, mini-rail, stats, actividad, precios, CTA final, `.reveal`/`.in`).
- Sección "Actividad en Vivo": los datos de "últimas puntuaciones" y "top jugadores · hoy" se generan con `seededScores(seed, count)` (ya existente en `app/_lib/data.ts`) usando una seed fija, en vez de los strings sueltos y hardcodeados del template.

**Fuera:**
- La página "Acerca de" (`about.jsx`): no se implementa en este spec. El enlace de nav existe pero lleva a una página inexistente (404). Se abordará en una spec futura.
- Cualquier dato real de actividad (partidas jugadas en vivo, ranking real del usuario): la sección "Actividad en Vivo" sigue siendo una simulación determinista (`seededScores`), no telemetría real.
- Cambios a la lógica de juego, autenticación, o al modelo de datos de `Game`/`ScoreRow`/`SessionUser`/`ScoreEntry` definidos en el spec 01.
- Renombrar o reestructurar `/juegos/[id]`, `/juegos/[id]/jugar`, `/salon` o `/login`: siguen igual, solo se actualizan los enlaces que apuntaban a `/`.

## Modelo de datos

No se introduce ningún dato nuevo persistido ni tipo nuevo. La sección "Actividad en Vivo" reutiliza `seededScores` (`app/_lib/data.ts`, ya tipada como `ScoreRow[]`) con una seed fija elegida en el componente, solo para render, sin escribir en `localStorage`.

## Plan de implementación

1. **Mover la Biblioteca a `/biblioteca`.** Crear `app/biblioteca/page.tsx` con el contenido íntegro y sin cambios del actual `app/page.tsx` (buscador, chips, grid de `GameCard`).
2. **CSS de la Home.** Añadir a `app/globals.css` las clases de `references/templates/home-about/styles.css` usadas por `home.jsx` (bloques `home-*`, `feature-*`, `mini-*`, `stat-*`, `activity-*`, `tick-*`, `top-*`, `price-*`, `pricing-*`, `faq-*`, `.silo`/`.silo.s1`–`.s8`, `.reveal`/`.reveal.in`, `.kicker`, `.section-*`) que aún no existan en el CSS ya migrado.
3. **Componentes de la Home.** En `app/_components/`, crear (client components donde haga falta):
   - `home-hero.tsx` con `FloatingSilhouettes` (SVGs decorativos) y el bloque de hero con CTAs "Explorar juegos" (→ `/biblioteca`) y "Crear cuenta" (→ `/login`).
   - `home-mini-card.tsx` con `MiniCard` para el preview de juegos, enlazando a `/juegos/[id]`.
   - `home-activity.tsx` con las dos columnas de "Actividad en Vivo", alimentadas por `seededScores(seed)` en vez de arrays hardcodeados; el enlace "Ver salón →" apunta a `/salon`.
   - Un hook `useReveal()` (co-ubicado donde tenga sentido, p. ej. en `app/_lib/`) que replica el `IntersectionObserver` sobre `.reveal` del template.
4. **`app/page.tsx`.** Sustituir el contenido actual (Biblioteca) por la nueva Home migrada de `home.jsx`, componiendo las piezas del paso 3 más las secciones "¿Por qué Arcade Vault?", stats, precios/FAQ y CTA final (contenido estático, sin lógica adicional).
5. **Nav.** En `app/_components/nav.tsx`, añadir el enlace "Inicio" (`/`, activo solo en match exacto) antes de "Biblioteca" (ahora `/biblioteca`, activo también en `/juegos/*`) y el enlace "Acerca de" (`/about`) al final, tanto en el nav de escritorio como en el panel móvil.
6. **Actualizar enlaces que apuntaban a `/`.** Cambiar a `/biblioteca`: botón "volver al vault" en `app/juegos/[id]/page.tsx`, botón de salida en `app/juegos/[id]/jugar/page.tsx`, enlace "volver" en `app/salon/page.tsx`, y las dos redirecciones tras iniciar sesión / crear cuenta / entrar como invitado en `app/login/page.tsx`. El logo del nav sigue apuntando a `/` (ahora la Home).
7. **Verificación manual de navegación.** Confirmar que desde la Home se puede "viajar" a Biblioteca, a un Detalle de juego (vía mini-card o preview), al Salón y a Login, y que volver desde esas pantallas lleva a `/biblioteca` (no a la Home).

## Criterios de aceptación

- [ ] `/` muestra la nueva Home (hero, "¿Por qué Arcade Vault?", preview de 6 juegos, stats, "Actividad en Vivo", precios/FAQ, CTA final).
- [ ] `/biblioteca` muestra exactamente el contenido y comportamiento que antes tenía `/` (buscador, chips de categoría, grid de `GameCard`).
- [ ] Desde la Home: "Explorar juegos" y "Ver todos los juegos →" llevan a `/biblioteca`; "Crear cuenta" y el CTA final "Insertar moneda →" llevan a `/login`/`/biblioteca` según corresponda al botón; cada mini-card del preview lleva a `/juegos/[id]` de ese juego; "Ver salón →" lleva a `/salon`.
- [ ] El nav muestra "Inicio", "Biblioteca" y "Acerca de" en ese orden, en escritorio y en el menú móvil; "Inicio" solo se resalta como activo en `/`, "Biblioteca" se resalta en `/biblioteca` y en `/juegos/*`.
- [ ] El enlace "Acerca de" navega a `/about` y muestra la página 404 por defecto de Next.js (no hay página implementada).
- [ ] "Volver al vault" (Detalle), el botón de salida del Reproductor, "volver" del Salón y la redirección tras Login/Registro/Invitado llevan todos a `/biblioteca`.
- [ ] Las secciones marcadas `reveal` en la Home aparecen con la animación de entrada al hacer scroll hasta ellas.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **La Biblioteca se mueve a `/biblioteca`** en vez de convivir con la Home en `/`. Motivo: el usuario quiere que `/` sea la landing desde la que se "viaja" a las demás pantallas, tal como hace `home.jsx` con sus CTAs hacia "biblioteca". Descartado: mostrar Home y Biblioteca en la misma ruta con scroll, o dejar la Biblioteca en `/` y la Home en otra ruta (contradice el pedido explícito de que la Home sea la nueva página principal).
- **`about.jsx` queda fuera de este spec**, según instrucción explícita del usuario. El enlace de nav a `/about` se añade igualmente y queda apuntando a una ruta que hoy da 404; se resolverá en una spec dedicada a Acerca de/Contacto.
- **"Actividad en Vivo" se genera con `seededScores`** en vez de portar los arrays hardcodeados del template. Motivo: mantiene coherencia con el resto de la app (que ya usa `seededScores` para el Detalle y el Salón) y evita duplicar datos de ejemplo con formatos distintos.
- **La sección de precios se porta tal cual**, como contenido estático de marketing (plan único gratuito + FAQ), sin lógica de pago real ni conexión a un backend.
- **El logo del nav sigue apuntando a `/`**, que ahora es la Home en vez de la Biblioteca; es el comportamiento esperado de un logo de landing.

## Riesgos identificados

- Al mover la Biblioteca de `/` a `/biblioteca`, cualquier enlace externo o marcador guardado a `/` cambiará de significado (pasará a mostrar la Home). Es un riesgo aceptado porque el proyecto no tiene usuarios externos todavía (MVP visual).
- El `IntersectionObserver` de `.reveal` debe protegerse de ejecutarse en el servidor (Next.js SSR): el hook debe usarse solo en un client component, igual que ya hacen otras pantallas migradas (Reproductor, Nav).
