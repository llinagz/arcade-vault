# 03 · Acerca de + Contacto

**Estado:** Aprobado
**Depende de:** 02
**Fecha:** 2026-08-25

**Objetivo:** Portar `references/templates/home-about/about.jsx` como la página `/about` (Acerca de + formulario de Contacto), con el envío del formulario implementado de verdad vía Resend desde un Route Handler.

## Alcance

**Dentro:**
- Nueva página `app/about/page.tsx`, migrada de `about.jsx` tal cual el template: sección "Acerca de" (kicker, título, misión, fila de 3 highlights con iconos pixel-art), banner divisor animado, y sección "Contacto" (intro con tips + formulario).
- El enlace "Acerca de" del nav (`app/_components/nav.tsx`), que ya apunta a `/about` desde el spec 02, empieza a resolver a esta página en vez de 404. No se modifica `nav.tsx`.
- Migración a `app/globals.css` de las clases CSS de `references/templates/home-about/styles.css` usadas por `about.jsx` y que aún no existen en el CSS migrado: `.about-*`, `.highlight*`, `.hl-*`, `.contact-*`, `.term-*`, `.reveal`/`.reveal.in` (si no están ya migradas de otra spec), y la animación `shake`.
- Efecto de aparición al hacer scroll (`IntersectionObserver` sobre `.reveal`) para el banner divisor y la sección de contacto, reutilizando el hook `useReveal()` ya creado en el spec 02 (`app/_lib/`).
- Validación en cliente del formulario: los 3 campos (nombre, email, mensaje) no vacíos (`trim()`), más una validación de formato de email con una regex simple. Si falla cualquiera, se dispara el efecto `shake` sin enviar nada, igual que en el template pero con la validación de email añadida.
- Envío real del formulario vía Resend: un Route Handler `app/api/contact/route.ts` que recibe `POST` con `{ name, email, msg }`, llama a la API de Resend y responde éxito o error.
- Estado de éxito: al recibir 200 del route handler, se muestra el bloque `terminal-success` del template (con el nombre del remitente).
- Estado de error: si el `fetch` al route handler falla o responde con error, el formulario permanece en modo edición (no pasa a `terminal-success`), conservando lo que el usuario escribió, y muestra un mensaje de error con la misma estética "terminal" del bloque de éxito (línea `[ERROR] No se pudo enviar el mensaje. Inténtalo de nuevo.`).
- Variables de entorno nuevas: `RESEND_API_KEY` y `CONTACT_EMAIL`, leídas solo en el servidor (route handler), documentadas en un nuevo `.env.local.example` (sin valores reales).
- Nueva dependencia: `resend` (paquete npm oficial), añadida a `package.json`.
- Remitente (`from`) del correo: `onboarding@resend.dev` (dominio de pruebas de Resend), fijo en el código del route handler.

**Fuera:**
- Verificación de dominio propio en Resend: se usa el dominio de pruebas `onboarding@resend.dev` mientras el proyecto no tenga un dominio verificado.
- Protección anti-spam (honeypot, captcha, rate limiting): el template no la tiene y el proyecto sigue siendo un MVP sin usuarios públicos.
- Persistencia del mensaje de contacto (no se guarda en `localStorage` ni en ningún sitio; solo se envía por correo).
- Plantillas de email con HTML/MJML: el correo se envía como texto plano simple con los 3 campos, sin diseño de email.
- Cualquier cambio a otras páginas, al nav, o a los estilos fuera de las clases `about-*`/`contact-*`/`term-*`/`highlight*`/`hl-*` necesarias para esta página.
- Autenticación o asociación del mensaje de contacto con el usuario logueado (`useSession()`): el formulario funciona igual para usuario logueado o anónimo, sin prellenar campos.

## Modelo de datos

No se introduce ningún tipo de dominio nuevo en `app/_lib/types.ts` ni persistencia nueva. El único "dato" nuevo es el payload transitorio del formulario (`{ name, email, msg }`), que vive solo en el estado del componente y en el cuerpo de la petición `POST` a `/api/contact` — no se persiste en ningún sitio tras el envío.

## Plan de implementación

1. **Dependencia y entorno.** Añadir `resend` a `package.json` (`npm install resend`). Crear `.env.local.example` con `RESEND_API_KEY=` y `CONTACT_EMAIL=` (sin valores). `.env*` ya está en `.gitignore`.
2. **CSS de Acerca de/Contacto.** Añadir a `app/globals.css` las clases de `styles.css` listadas en el alcance (`.about-*`, `.highlight*`, `.hl-*`, `.contact-*`, `.term-*`, `@keyframes shake`), evitando duplicar cualquiera que el spec 02 ya haya migrado (`.reveal`/`.reveal.in`, `.kicker`).
3. **Route Handler de contacto.** Crear `app/api/contact/route.ts`: exporta `POST`, valida que `name`/`email`/`msg` vengan como strings no vacíos, instancia `Resend` con `process.env.RESEND_API_KEY`, envía el correo con `from: "onboarding@resend.dev"`, `to: process.env.CONTACT_EMAIL`, `subject` con el nombre del remitente, y cuerpo de texto plano con los 3 campos. Devuelve `200` en éxito o `500`/`400` con un mensaje de error en fallo.
4. **Página `app/about/page.tsx`.** Migrar `about.jsx` como client component: mismo JSX/estructura (hero, highlights con `HighlightIcon`, banner divisor, sección contacto), aplicando el `useReveal()` del spec 02 en vez del `IntersectionObserver` inline del template.
5. **Lógica del formulario.** En el `onSubmit` del componente: validar campos no vacíos + regex de email (dispara `shake` si falla, igual que el template); si pasa, hacer `fetch("/api/contact", { method: "POST", body: JSON.stringify(form) })`; en éxito mostrar `terminal-success` (como hoy); en error mostrar el bloque de error dentro del mismo `contact-form`, sin perder `form` ni pasar a `sent`.
6. **Verificación manual end-to-end.** Con `RESEND_API_KEY` real en `.env.local`: enviar el formulario con datos válidos y confirmar que llega el correo a `CONTACT_EMAIL`; probar con campos vacíos y con email mal formado (debe hacer `shake`, no llamar a la API); simular un fallo (p. ej. `RESEND_API_KEY` inválida) y confirmar que se muestra el estado de error sin perder los datos escritos.

## Criterios de aceptación

- [ ] `/about` muestra la sección "Acerca de" (kicker, título, misión, 3 highlights) y la sección "Contacto" (intro + formulario), visualmente igual que `about.jsx`.
- [ ] El enlace "Acerca de" del nav lleva a `/about` y ya no da 404.
- [ ] El banner divisor y la sección de contacto tienen la animación `reveal` al hacer scroll.
- [ ] Enviar el formulario con nombre, email y mensaje vacíos (o email con formato inválido) dispara el efecto `shake` y no hace ninguna petición de red.
- [ ] Enviar el formulario con datos válidos y `RESEND_API_KEY`/`CONTACT_EMAIL` configurados envía un correo real a `CONTACT_EMAIL` vía Resend y muestra el bloque `terminal-success` con el nombre en mayúsculas.
- [ ] Si el envío falla (API key inválida o error de Resend), el formulario muestra un estado de error tipo terminal y conserva los datos que el usuario había escrito, sin mostrar `terminal-success`.
- [ ] `.env.local.example` documenta `RESEND_API_KEY` y `CONTACT_EMAIL` sin valores reales; ninguna clave real queda comiteada.
- [ ] `npm run lint` y `npm run build` terminan sin errores.

## Decisiones tomadas y descartadas

- **Route Handler (`app/api/contact/route.ts`) en vez de Server Action.** Motivo: el formulario del template ya usa un `onSubmit` con `preventDefault` estilo fetch; un Route Handler encaja sin reescribir el manejo de estado del componente. Descartado: Server Action, que habría requerido adaptar el flujo de envío del template.
- **Remitente fijo `onboarding@resend.dev`.** Motivo: el proyecto no tiene dominio propio verificado en Resend todavía. Descartado: dominio propio, se revisará cuando el proyecto tenga uno configurado.
- **`CONTACT_EMAIL` en variable de entorno, no hardcodeado.** Motivo: evita comitear una dirección de correo real en el repo; sigue el patrón estándar de secretos vía `.env.local` (ya en `.gitignore`).
- **Se añade validación de formato de email en cliente**, aunque el template original solo comprobaba que no estuviera vacío. Motivo: evitar peticiones al Route Handler (y a Resend) con emails claramente inválidos.
- **Sin protección anti-spam.** Motivo: MVP sin usuarios públicos; se evaluará si el formulario se abre al público en una spec futura.
- **Sin plantilla HTML de email.** Motivo: fuera de alcance para este spec; el correo se envía como texto plano con los 3 campos, suficiente para el propósito de "recibir el mensaje".

## Riesgos identificados

- El envío depende de que `RESEND_API_KEY` esté configurada en el entorno de despliegue; si falta, todo envío fallará y el usuario siempre verá el estado de error. Es un riesgo aceptado porque este spec no cubre infraestructura de despliegue, solo la integración de código.
- `onboarding@resend.dev` como remitente puede tener límites de envío o ir a spam más fácilmente que un dominio propio verificado; aceptado mientras no haya dominio propio.
