---
name: nuevo-juego
description: Use when adding a new playable game with a real engine and a real Supabase leaderboard to Arcade Vault, either ported from references/started-games/ or designed from a description. Produces the spec only; implementation goes through /spec-impl.
disable-model-invocation: true
argument-hint: "<carpeta de references/started-games o descripción del juego>"
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(date:*), Bash(git ls-files:*), mcp__supabase__list_tables, mcp__supabase__list_migrations
---

# /nuevo-juego — Spec de un juego jugable con leaderboard real

## Session context

Fecha de hoy (úsala en la cabecera del spec, nunca la inventes):
!`date +%F`

Specs existentes:
!`ls specs/`

Juegos de referencia disponibles:
!`ls references/started-games/`

Motores existentes:
!`ls app/_games/`

Migraciones existentes:
!`ls supabase/migrations/`

---

Esta skill produce **un spec** (`specs/NN-<id>-juego-real.md`, estado `Borrador`) para añadir un juego con motor real, guardado de puntuaciones y leaderboard en Supabase. Sigue el patrón de los specs 05 (motor de Asteroids) y 06 (leaderboards reales). **No escribe código, CSS ni migraciones, y no escribe en Supabase.** Cuando el usuario apruebe el spec, lo implementa con `/spec-impl`.

Lee antes de empezar, en este directorio:

- `encaje-plataforma.md`: puntos de integración, contrato de motores, supuestos fijos de la plataforma y cómo ampliarlos.
- `plantilla-spec-juego.md`: el esqueleto del spec, con alcance, plan, criterios, decisiones y riesgos ya resueltos para este patrón.

Y en `.claude/skills/spec/`, antes de escribir el spec (Fase 4), `SKILL.md` y `template.md`: las reglas generales de `/spec` sobre cómo se redacta y se guarda un spec.

Responde en el idioma del usuario (normalmente español).

## Fase 1 — Contexto y origen del juego

1. Lee `CLAUDE.md`, `specs/05-asteroids-primer-juego.md`, `specs/06-leaderboards-reales-asteroids.md`, `app/_games/types.ts`, `app/_games/registry.ts`, `app/_lib/data.ts` (`GAMES` y `CATS`) y `app/_lib/types.ts` (`Game`, `Categoria` y los colores permitidos).
2. Resuelve el origen a partir de `$ARGUMENTS`:
   - **Carpeta de referencia** (coincide con una entrada de `references/started-games/`): lista su contenido con `ls -RA references/started-games/<carpeta>` (Glob puede saltarse carpetas que empiezan por punto, y `git ls-files` no ve ficheros sin commitear) y lee todos los ficheros de código, HTML y documentación. Si **no hay código** (solo `.DS_Store` o carpetas vacías), díselo al usuario y pregunta si se diseña desde cero. No inventes que existe un original. Si se sigue desde cero, el spec usa el objetivo "Crear…", no lleva los bloques `[SI referencia]` y añade una decisión: "La carpeta de referencia no tiene código; las reglas se definen en este spec".
   - **Descripción o nombre de un juego clásico** (p. ej. "Snake"): modo desde cero. Las reglas del juego las define el spec y se confirman en la Fase 3.
   - **Vacío**: pide una frase con el juego y su origen.
3. En una referencia **manda el código**: si el README o el `CLAUDE.md` del juego prometen algo que el código no tiene (o niegan algo que sí tiene), el spec porta el código y anota la discrepancia en las decisiones.
4. Opcional, solo lectura: `list_migrations` y `list_tables` para confirmar que el remoto coincide con `supabase/migrations/`.

## Fase 2 — Análisis de encaje

Rellena la tabla de **Análisis de encaje** de `encaje-plataforma.md` para este juego. Recorre cada fila, no solo las que te parezcan relevantes. En modo desde cero, las filas que solo tienen sentido con una referencia (HUD y fin propios, estado global, docs frente a código) se marcan "no aplica".

Cada fila que no encaje se convierte en un **paso de ampliación retrocompatible de la plataforma** al principio del plan, con su criterio de no regresión de Asteroids. Hay dos atajos que no valen:

- **No disfraces el desajuste dentro del motor**: por ejemplo, emitir `onLives(1)` en un juego sin vidas, o pintar un HUD paralelo dentro del canvas.
- **No metas condiciones por id en las páginas** (`if (game.id === "...")`). Las diferencias se declaran como metadatos del juego en el registro, con valores por defecto iguales al comportamiento actual.

En modo desde cero, si el diseño clásico no encaja (p. ej. Snake con una sola vida), **no ajustes el diseño en silencio para que encaje**. Pregunta en la Fase 3 entre ampliar la plataforma y adaptar el diseño, y explica qué cuesta cada opción.

Si el juego necesita más de dos ampliaciones de plataforma o alguna cambia el esquema de la BD, propón separarlas en un spec de plataforma previo y pregunta. Cuenta como ampliación cada desajuste distinto (ocultar vidas, otro tamaño de lienzo, ratón…). Cambiar el tipo de `ENGINES` para alojar esos metadatos no cuenta aparte.

## Fase 3 — Preguntas

Pregunta con `AskUserQuestion` en bloques de 3 a 5, con la opción recomendada primero y marcada como tal. La pregunta de la Fase 1 sobre una carpeta de referencia vacía es la excepción: va sola y antes que el resto, porque decide el modo. Cubre:

- **Identidad**:
  - `id`: kebab-case y **nuevo**. Si se parece a una entrada simulada (`caida`≈Tetris, `bloque-buster`≈Arkanoid, `serpentina`≈Snake, `rocas`≈Asteroids), avisa del parecido, pero el `id` sigue siendo nuevo. Comprueba con Grep y coincidencia exacta (`\.cover-<id>\b`, para que `.cover-tetr` no case con `.cover-tetro`) que `.cover-<id>` no existe ya en `app/globals.css`: si existe, ese `id` choca y hay que proponer otro, porque la portada siempre es `cover-<id>`.
  - `title` en mayúsculas. Si es una marca registrada (TETRIS, ARKANOID…), ofrece también un nombre genérico.
  - `short`, `long` y `cat` (de `CATS`, sin `TODOS`).
  - `color` (`cyan` | `magenta` | `yellow` | `green`). Recomienda uno distinto del de la entrada simulada parecida.
- **Catálogo**: posición en `GAMES`. La posición 0 sale primera en la home y es la pestaña por defecto del salón, y la home solo muestra `GAMES.slice(0, 6)`, así que di qué juego sale de la vista previa. Valores de `best` y `plays` en `data.ts` (recomendado `0` y `"0"`, porque las tarjetas no leen la BD y una cifra inventada contradice al ranking real).
- **Portada**: idea visual de `.cover-<id>` (solo gradientes y pseudoelementos).
- **Gameplay**: reglas de puntuación, vidas, niveles y controles. Qué entra y qué se deja fuera (extras del README sin código, sonido, controles táctiles).
- **Ampliaciones**: la forma concreta de cada desajuste de la Fase 2.

**No preguntes lo que ya está decidido**: entrada nueva en el catálogo, guardado anónimo con nombre libre, la misma RLS, migración nueva con `INSERT` y el HUD de la plataforma.

Para cuando puedas responder sin suponer nada: qué ficheros cambian, cuál es el primer paso y cuál el último, y cómo se verifica cada regla del juego.

## Fase 4 — Escribir y guardar el spec

**Antes de crear el fichero del spec, lee la skill `/spec`**: `.claude/skills/spec/SKILL.md` (sus Fases 3 y 4, sus "Hard rules" y los "Common mistakes") y `.claude/skills/spec/template.md`. Son la referencia base de cómo se escribe y se guarda un spec en este proyecto: objetivo en una sola frase, alcance con "dentro" y "fuera" explícitos, pasos que dejan el sistema funcional, criterios booleanos y verificables, decisiones con su motivo, sin TODOs ni código largo, y siembra de `specs/.spec-config.yml` si no existe. Esta skill solo añade lo propio de los juegos. Si `/spec` y esta skill chocan en el formato (p. ej. la cabecera en blockquote de `template.md`), manda lo que hacen los specs existentes de `specs/`, como pide el propio `/spec`.

1. Rellena `plantilla-spec-juego.md` respetando esas reglas de `/spec`. Sustituye cada marcador `<…>` y borra los bloques condicionales que no apliquen. No dejes TODOs ni marcadores. La única excepción es `<versión>` en el nombre de la migración, que solo se conoce al aplicarla y la fija `/spec-impl`.
2. Cada regla del juego lleva un criterio que se pueda comprobar a mano jugando. Las reglas aleatorias se expresan como algo observable (p. ej. "en 14 piezas seguidas salen las 7 piezas dos veces").
3. Número: el siguiente al mayor de `specs/`, con dos dígitos. Slug: `<id>-juego-real`. Fecha: la del session context. Estado: `Borrador`. `**Depende de:** 05, 06`.
4. Escribe `specs/NN-<id>-juego-real.md` sin pedir permiso. Pregunta solo si el fichero ya existe.
5. Confirma la ruta, recuerda que el spec está en `Borrador` y que el siguiente paso es pasarlo a `Aprobado` y ejecutar `/spec-impl NN-<id>-juego-real`. **Para aquí.**

## Reglas duras

- Solo se escribe el `.md` del spec. Nada de código, CSS, SQL aplicado ni cambios en `references/`.
- Nunca reutilices un `id` existente de `GAMES` ni de `games`.
- El plan sigue el orden de la plantilla: ampliaciones, migración, motor, catálogo y portada, y por último registro en `ENGINES`. Registrar el motor antes de que exista la fila `playable` deja un paso en el que guardar falla.
- Toda escritura en la BD remota (aplicar la migración y borrar filas de prueba) va en el plan con **confirmación explícita del usuario cada vez**.
- Cada ampliación de plataforma lleva su criterio de "Asteroids se comporta igual que antes".
