# Resumen · PEDIDO PERFECTO

**Pitch:** Tras el mostrador de una cafetería, los ingredientes caen por cinco carriles y el jugador desliza una taza para atraparlos. Cada ticket pide tres ingredientes en un orden exacto: atraparlos en esa secuencia sirve el pedido y trae el siguiente de la cola, pero atrapar el ingrediente equivocado derrama la taza y suma un fallo; al tercer fallo se acaba el turno.

**Categoría y color:** `PUZZLE`, `yellow` (tono ámbar/caramelo, distinto del `magenta` de TETRIS y CAÍDA, las otras dos entradas `PUZZLE` del catálogo).

**Mecánica clave:** posicionar la taza en el carril correcto y esperar a que caiga el siguiente ingrediente de la secuencia del ticket, en vez de reaccionar a cada ingrediente que pasa (dejar pasar uno sin la taza debajo no penaliza).

**Esfuerzo estimado:** medio. Por dimensión de la tabla de encaje de `encaje-plataforma.md`:

- **Lienzo y proporción:** encaja sin ampliar (tablero 5×9 + panel lateral, mismo patrón de centrado que `tetris.ts` dentro de 800×600).
- **Vidas:** no tiene; reutiliza el campo `showLives: false` que el contrato `GameDefinition` ya expone desde el spec 07 — cero trabajo de ampliación de plataforma, solo otra entrada en `ENGINES`.
- **Nivel:** sí, con una fórmula simple (cada 5 pedidos servidos) análoga a la de Tetris.
- **Entrada:** solo teclado, pero con un patrón de movimiento nuevo (discreto, una columna por pulsación) distinto de los tres ya existentes en la plataforma (mantenida, `justPressed` de una acción, DAS/ARR); es sencillo de implementar (reutiliza `justPressed`) pero es trabajo nuevo, no una copia directa.
- **HUD extra:** dos paneles (`PEDIDO`, `SIGUIENTE`) más un contador `FALLOS X/3` dibujados en el canvas; más superficie de dibujo que Asteroids o Arkanoid, pero sin lógica de colisión compleja.
- **Puntuación:** entero simple y acotado, sin riesgo de superar el tope de `scores`.

Ningún punto exige rediseño de arquitectura ni toca ficheros fuera de los seis de siempre (`supabase/migrations/`, `app/_games/pedido-perfecto.ts`, `app/_lib/data.ts`, `app/globals.css`, `app/_games/registry.ts`, `CLAUDE.md`).

**Ampliaciones de plataforma necesarias:** ninguna. El juego no tiene vidas (usa `showLives: false`, ya soportado por `GameDefinition` desde el spec 07) y sí tiene nivel, así que no hace falta tocar `types.ts`, `game-canvas.tsx` ni `/juegos/[id]/jugar/page.tsx`.

**Diferencia con el catálogo existente:** las dos entradas `PUZZLE` actuales, TETRIS y CAÍDA, son variantes del mismo juego (piezas poligonales que caen y rotan, limpieza de líneas). PEDIDO PERFECTO no tiene piezas, rotación ni líneas: son celdas sueltas de un único tipo que hay que atrapar en una secuencia concreta marcada por un ticket visible, con un contador de fallos por error de secuencia en vez de una pérdida de vida por impacto o por desbordamiento del tablero. Tampoco se parece a ningún juego `ARCADE`/`SHOOTER` del catálogo: no hay disparo, combate ni colisión física con enemigos, solo planificación de movimiento y memoria de secuencia.
