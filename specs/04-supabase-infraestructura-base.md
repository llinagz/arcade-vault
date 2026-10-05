# 04 · Supabase: infraestructura base

**Estado:** Aprobado
**Depende de:** 03
**Fecha:** 2026-10-05

**Objetivo:** Dejar Supabase integrado en la app Next.js como infraestructura base (clientes de navegador y servidor, refresco de sesión en `proxy.ts`, variables de entorno y un endpoint de salud) sin cambiar ninguna funcionalidad existente, para que los specs futuros de autenticación, base de datos y realtime solo construyan encima.

## Alcance

**Dentro:**

- Nuevas dependencias en `package.json`: `@supabase/supabase-js` y `@supabase/ssr`.
- Variables de entorno públicas `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (formato `sb_publishable_...`), documentadas sin valores en `.env.local.example` (que ya existe por el spec 03). Los valores reales van en `.env.local` (ignorado por git) y se obtienen del proyecto remoto `fqiruabqgcznpoibmfxp` con las herramientas MCP `get_project_url` y `get_publishable_keys`.
- Nuevo módulo `app/_lib/supabase/env.ts`: lee las dos variables y lanza un error explícito que nombra la variable ausente.
- Nuevo cliente de navegador `app/_lib/supabase/client.ts`: exporta `createClient()` basado en `createBrowserClient` de `@supabase/ssr`.
- Nuevo cliente de servidor `app/_lib/supabase/server.ts`: exporta `createClient()` asíncrono basado en `createServerClient` y `cookies()` de `next/headers`, para Server Components, Route Handlers y Server Actions.
- Nuevo helper `app/_lib/supabase/session.ts`: exporta `updateSession(request)`, que crea un cliente de servidor sobre la petición, refresca el token llamando a `supabase.auth.getClaims()` y devuelve la respuesta con las cookies actualizadas.
- Nuevo `proxy.ts` en la raíz del proyecto (convención de Next.js 16, sustituye a `middleware.ts`): invoca `updateSession` en cada petición, con un `matcher` que excluye `_next/static`, `_next/image`, `favicon.ico` y ficheros de imagen.
- Nuevo Route Handler `app/api/health/supabase/route.ts`: `GET` que usa el cliente de servidor y consulta el endpoint de salud de Auth del proyecto (`<URL>/auth/v1/health`) con la publishable key; responde `200 { status: "ok" }` si llega y `500 { status: "error" }` si no.
- Actualización de `CLAUDE.md` (secciones "Estado del proyecto" y "Arquitectura") para reflejar que existe infraestructura Supabase, dónde vive y qué variables requiere.

**Fuera:**

- Autenticación: login/registro con Supabase Auth, sustitución de `session-provider.tsx`, protección de rutas y redirecciones desde `proxy.ts`. Va en un spec propio.
- Base de datos: tablas, migraciones, políticas RLS, migración de `use-scores.ts` desde `localStorage`, y tipos TypeScript generados (`database.types.ts`). Va en un spec propio.
- Realtime: suscripciones a canales o a cambios de tablas. Va en un spec propio.
- Stack local de Supabase (Supabase CLI, Docker, carpeta `supabase/`, `config.toml`): se trabaja solo contra el proyecto remoto.
- `SUPABASE_SERVICE_ROLE_KEY` y cualquier cliente administrativo que se salte RLS.
- Cualquier cambio a `app/_components/session-provider.tsx`, `app/_lib/use-scores.ts` o a las pantallas existentes: siguen usando `localStorage` exactamente igual.
- Decidir si se comitea el `.mcp.json` actualmente sin versionar.

## Modelo de datos

Este spec no introduce estructuras de dominio ni esquema en la base de datos. Solo añade configuración y los puntos de acceso al cliente:

```ts
// Variables de entorno nuevas (.env.local.example)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

// Contrato de los módulos nuevos (firmas, no implementación)
// app/_lib/supabase/env.ts      -> getSupabaseEnv(): { url: string; publishableKey: string }
// app/_lib/supabase/client.ts   -> createClient(): SupabaseClient            (navegador)
// app/_lib/supabase/server.ts   -> createClient(): Promise<SupabaseClient>   (servidor)
// app/_lib/supabase/session.ts  -> updateSession(request: NextRequest): Promise<NextResponse>
```

Convenciones:

- Las variables se referencian como `process.env.NEXT_PUBLIC_...` de forma estática para que Next.js las inyecte en el bundle del navegador.
- Los clientes no se cachean en módulo: cada llamada crea uno nuevo (requisito de `@supabase/ssr` en servidor, donde las cookies son por petición).

## Plan de implementación

1. **Dependencias y entorno.** Ejecutar `npm install @supabase/supabase-js @supabase/ssr`. Añadir las dos variables vacías a `.env.local.example`. Obtener URL y publishable key con las herramientas MCP `get_project_url` y `get_publishable_keys` y escribirlas en `.env.local`. La app sigue funcionando igual: nada las usa todavía.
2. **Módulo de entorno.** Crear `app/_lib/supabase/env.ts` con `getSupabaseEnv()`, que devuelve `{ url, publishableKey }` o lanza un error con el nombre de la variable que falta.
3. **Cliente de navegador.** Crear `app/_lib/supabase/client.ts` con `createClient()` sobre `createBrowserClient` y `getSupabaseEnv()`.
4. **Cliente de servidor.** Crear `app/_lib/supabase/server.ts` con `createClient()` asíncrono sobre `createServerClient`, leyendo y escribiendo cookies con `cookies()` de `next/headers` (el `setAll` tolera el fallo al escribir desde un Server Component, porque el refresco lo hace el proxy).
5. **Refresco de sesión.** Crear `app/_lib/supabase/session.ts` con `updateSession(request)` y la raíz `proxy.ts` que lo invoca, con el `matcher` indicado en el alcance. El proxy no redirige ni bloquea ninguna ruta.
6. **Endpoint de salud.** Crear `app/api/health/supabase/route.ts` con el `GET` descrito en el alcance. La respuesta no incluye claves ni mensajes internos de error.
7. **Documentación del proyecto.** Actualizar `CLAUDE.md`: indicar que existe `app/_lib/supabase/` y `proxy.ts`, listar las dos variables de entorno y aclarar que sesión y puntuaciones siguen en `localStorage` hasta los specs de auth y base de datos.

## Criterios de aceptación

- [ ] `package.json` lista `@supabase/supabase-js` y `@supabase/ssr` como dependencias.
- [ ] `.env.local.example` documenta `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` sin valores, y `git status` no muestra `.env.local` como fichero a comitear.
- [ ] Con las variables configuradas, `GET /api/health/supabase` responde `200` con `{ "status": "ok" }`.
- [ ] Con una publishable key inválida en `.env.local`, `GET /api/health/supabase` responde `500` con `{ "status": "error" }` y el cuerpo no contiene la clave.
- [ ] Con `NEXT_PUBLIC_SUPABASE_URL` ausente, el error producido nombra esa variable.
- [ ] `/`, `/biblioteca`, `/juegos/[id]`, `/juegos/[id]/jugar`, `/salon`, `/login` y `/about` responden `200` y se comportan como antes, incluido iniciar sesión y guardar puntuaciones en `localStorage`.
- [ ] El `matcher` de `proxy.ts` excluye `_next/static`, `_next/image`, `favicon.ico` y ficheros de imagen.
- [ ] `proxy.ts` y `updateSession` no contienen ninguna redirección ni respuesta de bloqueo.
- [ ] Ningún fichero del repositorio referencia `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] `CLAUDE.md` menciona `app/_lib/supabase/`, `proxy.ts` y las dos variables de entorno.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **Cliente de navegador, cliente de servidor y proxy, los tres ahora.** Motivo: el spec de auth necesita los tres sí o sí, y dejarlos hechos evita que ese spec tenga que retocar la infraestructura. Descartado: dejar el `proxy.ts` para el spec de auth (reabre la infra) y solo cliente de navegador (no sirve para SSR ni para sesión con cookies).
- **`@supabase/ssr` además de `@supabase/supabase-js`.** Motivo: gestiona la sesión en cookies, necesario para que servidor y navegador compartan usuario en el App Router.
- **`proxy.ts`, no `middleware.ts`.** Motivo: en Next.js 16 la convención `middleware` está deprecada y renombrada a `proxy` (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`).
- **Publishable key, no anon key legacy.** Motivo: es el formato que Supabase está adoptando y funciona igual en cliente. Descartado: anon key (JWT clásico).
- **Sin service role key.** Motivo: no hay ningún caso de uso todavía y una fuga se saltaría RLS. Si un spec futuro necesita tareas administrativas, la añadirá solo en servidor.
- **Solo proyecto remoto, sin Supabase CLI ni Docker.** Motivo: la infra base no crea esquema, así que no hay migraciones que versionar. El spec de base de datos decidirá cómo se versionan. Descartado: stack local (añade Docker y una carpeta nueva sin beneficio inmediato) y carpeta `supabase/migrations/` vacía (estructura sin contenido).
- **Fallo explícito si faltan variables de entorno**, también en el proxy. Motivo: una configuración incompleta se detecta al instante en lugar de producir fallos silenciosos más adelante. Contrapartida: quien clone el repo sin `.env.local` verá errores en todas las rutas (ver riesgos).
- **Endpoint de salud como verificación**, en lugar de solo lint y build. Motivo: sin tablas ni auth no hay otra forma de comprobar que URL y clave son válidas y que el cliente de servidor se construye. Debe revisarse antes de exponer la app a usuarios reales por si no conviene dejarlo público.
- **Sin tipos TypeScript generados (`database.types.ts`).** Motivo: el esquema está vacío y el fichero no aportaría nada; se genera en el spec de base de datos.
- **Sin tocar `session-provider.tsx` ni `use-scores.ts`.** Motivo: este spec es solo infraestructura. La coexistencia con `localStorage` termina cuando se implementen auth y base de datos.

## Riesgos identificados

| Riesgo                                                                                                                           | Mitigación                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Quien clone el repo sin `.env.local` verá errores en todas las rutas, porque el proxy exige las variables.                       | `.env.local.example` documenta ambas variables y `CLAUDE.md` lo indica; el error nombra la variable ausente.                              |
| El proxy se ejecuta en casi todas las peticiones y añade latencia por la llamada de refresco de sesión.                          | El `matcher` excluye estáticos e imágenes. Se reevalúa en el spec de auth si se nota.                                                     |
| `getClaims()` o el endpoint `/auth/v1/health` pueden comportarse distinto según la versión instalada de `@supabase/supabase-js`. | Al implementar, contrastar con la documentación de la versión instalada (herramienta MCP `search_docs`) y ajustar sin ampliar el alcance. |
| El endpoint `/api/health/supabase` es público y confirma que existe un proyecto Supabase detrás.                                 | No devuelve claves ni detalles de error. Revisar antes del despliegue público.                                                            |
| La publishable key queda en el bundle del navegador.                                                                             | Es su diseño: es pública. La seguridad de los datos recae en RLS, que se define en el spec de base de datos.                              |

## Lo que **no** entra en este spec

- Autenticación (login, registro, protección de rutas).
- Tablas, migraciones, RLS y tipos generados de la base de datos.
- Realtime.
- Supabase CLI, Docker y stack local.
- Service role key.
- Migrar sesión o puntuaciones fuera de `localStorage`.

Cada uno de estos puntos, si se aborda, va en su propio spec.
