# GBA Music Creator

App para componer música al estilo Game Boy: melodía, armonía, bajo y ritmo.
Las canciones se guardan **solo en el dispositivo**.

## Probar en el PC

Doble clic en `index.html`. Lo que hagas en el PC no pasa solo al móvil: usa **Guardar → Guardar copia** e impórtala allí desde **Cargar canción**.

## Instalar en Android

1. En GitHub, crea un repositorio **Public** (por ejemplo `gba-music-creator`).
2. **Add file → Upload files**: arrastra todo el contenido de esta carpeta, incluidas `icons` y `fonts`, y pulsa **Commit changes**.
3. **Settings → Pages**: rama `main`, carpeta `/ (root)`, **Save**. Espera 1 o 2 minutos.
4. Abre `https://TU-USUARIO.github.io/gba-music-creator/` en Chrome y pulsa **⋮ → Instalar aplicación**.

Para actualizarla, sube los archivos cambiados y abre la app dos veces con internet.

## Cómo se usa

- **Tocar un hueco** pone una nota. **Tocar una nota** la borra.
- **Arrastrar una nota** la mueve. **Arrastrar su borde derecho** la alarga.
- Solo aparecen las notas de la escala elegida; las amarillas son la tónica. **··· → Ver todas las notas** enseña también las de fuera.
- Las líneas finas de color son las notas de los otros canales.
- **Acordes** elige un acorde por compás y puede tocar el bajo y la armonía. Las filas claras son las notas del acorde.
- **Sonido → Velocidad por sección** hace una sección más lenta o más rápida que el resto.
- **Tocar el canal abierto** lo silencia. **Mantenerlo pulsado** deja sonando solo ese.
- **100%** (arriba) baja la velocidad de escucha al 75% o al 50%, sin cambiar la canción.
- Cada canal suena de nota en nota, como en la consola.
- **Canción** ordena los patrones. Lo que va antes de «bucle» es la introducción y suena una vez.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `icons.js` | Iconos y título dibujados a píxel |
| `synth.js` | Sonido de los 4 canales y exportación a WAV |
| `chords.js` | Acordes, progresiones y acompañamiento automático |
| `roll.js` | Vista de la canción entera |
| `start.js` | Inicio y asistente para crear canciones |
| `app.js` | Edición, reproducción y guardado |
| `index.html`, `styles.css` | Pantallas y diseño |
| `sw.js` | Uso sin conexión (subir la versión al cambiar archivos) |
| `fonts/` | Fuente m3x6 y complemento con las tildes del juego |

## Créditos

Fuente m3x6, de Daniel Linssen.
