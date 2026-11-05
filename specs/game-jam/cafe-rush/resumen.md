# Resumen · CAFÉ RUSH

**Pitch:** Cuatro estaciones de mostrador, un turno interminable: en cada una aparece un pedido con un anillo de paciencia que se agota en segundos, y hay que pulsar la flecha de esa estación antes de que el cliente se vaya. Sirve rachas seguidas para multiplicar tu puntuación, pero un pedido perdido o una tecla equivocada cuesta una vida. Cada pocos pedidos la cafetería aprieta el ritmo: más estaciones activas a la vez, menos paciencia, menos tiempo entre pedidos.

**Categoría (`cat`):** `ARCADE`
**Color:** `yellow`

**Mecánica clave:** Reaccionar en el instante justo a qué estación se ilumina, no a qué tipo de bebida pide (el icono de la taza es cosmético), así el juego se queda puramente en reflejo espacial bajo presión de tiempo.

**Esfuerzo estimado:** Medio. Según la tabla de encaje de `encaje-plataforma.md`, encaja sin ampliar la plataforma en las dimensiones de lienzo/proporción (800×600, 4:3), vidas (3 de serie), nivel y reinicio (el motor emite 0/3/1 como cualquier otro), y entrada (solo las 4 flechas, sin chocar con `P`/`Esc`). El esfuerzo no es bajo porque el motor gestiona 4 temporizadores de paciencia independientes por estación, un temporizador de generación con concurrencia creciente por nivel, y un sistema de racha/multiplicador con tope — más estado y más reglas de puntuación verificables que un juego de una sola entidad en movimiento (sería "bajo" solo si tuviera una única estación o combo trivial), pero sin la complejidad de colisiones físicas de `arkanoid.ts` ni la de rotación/limpieza de líneas de `tetris.ts` (sería "alto" si tuviera, por ejemplo, física de proyectiles o un tablero con estado persistente entre turnos).

**Ampliaciones de plataforma necesarias:** Ninguna. `cafe-rush` usa `ENGINES[cafe-rush] = { factory: createCafeRush }` sin `showLives` ni ningún otro metadato, igual que `arkanoid`.

**Diferencia con el catálogo existente:** No hay ninguna entrada de temática cafetería en `GAMES` hoy, así que no compite por `id` ni por tema con ningún juego existente. Mecánicamente tampoco se parece a ninguno: no hay colisión física (`arkanoid`, `duelo-pixel`), no hay tablero con piezas que encajar (`tetris`, `caida`), no hay desplazamiento continuo por un espacio (`asteroids`, `rocas`, `serpentina`) y no hay enemigos con patrón de movimiento (`invasores`, `gloton`, `ranaria`). Es el único juego del catálogo basado en estaciones estáticas con temporizadores de paciencia independientes y combo por racha, lo que lo mantiene distinto también de los otros dos ángulos de esta misma ronda de game jam (puzzle/clasificación y shooter de patrón de disparo).
