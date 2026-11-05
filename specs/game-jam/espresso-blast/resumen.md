# ESPRESSO BLAST · resumen

**Pitch:** Detrás de una máquina de espresso, mueves un carrito-cañón y disparas granos de café tostado contra oleadas de tazas rebeldes, vaporistas y cápsulas blindadas que avanzan en formación. Las vaporistas y cápsulas rompen filas para lanzarse en picado y disparar vapor hirviendo contra ti, así que no basta con apuntar: también hay que esquivar. Cada oleada despejada acelera la siguiente.

**Categoría:** `SHOOTER` · **Color:** `magenta` (los otros tres juegos `SHOOTER` del catálogo usan cian, verde y amarillo).

**Mecánica clave:** disparo vertical continuo contra una formación de enemigos que avanza y desciende, con enemigos que rompen filas para picar y disparar de vuelta.

**Esfuerzo estimado:** alto. Por la tabla de encaje de `.claude/skills/nuevo-juego/encaje-plataforma.md`: no hay ninguna "casilla roja" de ampliación de plataforma (lienzo 800×600 encaja, 3 vidas y nivel visible encajan, solo teclado encaja), pero el motor acumula varias dimensiones de "adaptar en el motor" a la vez — tres tipos de entidad enemiga con vidas distintas, un sistema de picado con trayectoria propia y reaparición en la celda original, proyectiles enemigos independientes de los del jugador, y un power-up temporal con probabilidad de aparición — frente a Asteroids (una sola clase de enemigo con `split()`) o Arkanoid (una pelota y un tipo de bloque). Es más cercano en complejidad a Tetris (varias reglas entrelazadas) pero con más tipos de entidad simultánea en pantalla.

**Ampliaciones de plataforma necesarias:** ninguna. El juego encaja en los supuestos fijos (lienzo 4:3, 3 vidas iniciales, vidas y nivel siempre visibles —el nivel representa la oleada—, solo teclado); el registro en `ENGINES` es una entrada nueva sin opciones especiales (`{ factory: createEspressoBlast }`), igual que Arkanoid.

**Diferencia con el catálogo existente:** frente a `invasores` (la entrada simulada más parecida temáticamente, sin motor real), ESPRESSO BLAST añade dos mecánicas que `invasores` no describe: los enemigos disparan de vuelta (proyectiles de vapor) y algunos rompen la formación para atacar en picado, en vez de limitarse a descender en bloque. Frente a `asteroids` y `rocas` (shooters de espacio abierto sin formación), aquí el jugador se enfrenta a una rejilla estructurada que se mueve como unidad. Frente a `arkanoid`/`bloque-buster` (rebote de pelota, sin disparo), el disparo del jugador es la acción central. Y, por tema, es el único juego cafetero del catálogo: ni `invasores` ni ningún otro usa estética de cafetería, granos o vapor.
