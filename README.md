# tornadito

Juego pixel art en un solo archivo. Conducís un tornado por el campo y la ciudad,
subís de nivel destruyendo todo y elegís una clase con su propia rama de habilidades.

Sin dependencias, sin build, sin assets externos: un `index.html` con canvas 2D y
WebAudio. Abrilo en el navegador y listo.

## Jugar

Abrí `index.html` en cualquier navegador moderno.

| Tecla | Acción |
|---|---|
| `WASD` / flechas | Mover el tornado (W/S lo acercan o alejan en profundidad) |
| `1` – `4` | Elegir mejora al subir de nivel |
| `Espacio` | Pausa |
| `M` | Efectos de sonido |
| `B` | Música |
| Arrastrar | Mover la cámara a mano |

## Qué hay dentro

**Render.** Todo se dibuja en un buffer interno de baja resolución y se escala con
vecino más cercano (`image-rendering: pixelated`). Paleta fija de ~90 colores, sin
colores calculados en runtime. La transparencia se simula con tramado Bayer 4×4
en 16 niveles, generado como `CanvasPattern`.

**Mapa.** El mundo cicla en franjas de 2600 unidades: campo ×3 → afueras →
ciudad ×2 → afueras. El asfalto se dibuja fila a fila con perspectiva inversa,
con calzada, acera, línea central y pasos de cebra. El horizonte cambia solo:
arboleda sobre el campo, skyline con ventanas encendidas sobre la ciudad.

**Contenido.** Seis cultivos (trigo, cebada, maíz, girasol, lavanda, calabaza),
granjas (granero, silo, molino con aspas girando, invernadero, torre de agua,
establo, tractor), ciudad (bloques, rascacielos, tienda, gasolinera explosiva,
iglesia, fábrica, carteles, farolas, semáforos), ganado que huye en pánico,
tráfico y peatones.

**Progresión.** XP por todo lo destruido. Al primer nivel elegís clase — **ácido**,
**shark**, **sangre** o **tormenta** — y las otras ramas se cierran para siempre.
Cada clase tiene 6 habilidades con rangos y prerrequisitos, más una rama genérica
compartida.

**Enemigo.** Los cazatornados aparecen desde el nivel 3: camiones blindados que
mantienen distancia y disparan cartuchos de yoduro. Cada impacto baja la
estabilidad; si llega a cero perdés un nivel. Tragarte uno da 120 XP.

**Audio.** Todo sintetizado, cero samples. Ruido con LFSR de 15 bits (los taps del
canal noise de NES) cuantizado a 4 bits para el rugido, ondas de pulso para el
viento, y una banda sonora metal estilo DOOM: riff en Mi con chugs en
semicorcheas pasados por waveshaper `tanh`, doble bombo y lead pentatónica con
quinta bemol. Las capas entran según lo cerca que esté el tornado.
