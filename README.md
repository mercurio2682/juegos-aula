# 🎮 Juegos de Clase — Portal Educativo Automático

Portal web gratuito alojado en **GitHub Pages** para compartir videojuegos educativos con el alumnado mediante enlace directo o **código QR** (sin cuentas, sin anuncios y listo para tablets).

## Cómo añadir un nuevo juego (en 10 segundos)

### Opción A — Desde el ordenador
1. Descarga el archivo `.html` desde Gemini Canvas y guárdalo dentro de la carpeta `juegos/` (por ejemplo `juegos/el-vestidor-de-los-adjetivos.html`).
2. Haz doble clic en **`PUBLICAR.bat`**.
3. En ~30 segundos aparecerá automáticamente en la portada de tu web con su botón de jugar, enlace directo y código QR.

### Opción B — Desde la tablet o el móvil
1. Abre tu repositorio en GitHub → carpeta `juegos/`.
2. Pulsa **Add file → Upload files** y sube el `.html`.
3. Pulsa **Commit changes**. GitHub Actions regenerará el catálogo y publicará el juego automáticamente.

## Truco para tu «Prompt Maestro» en Gemini
Añade estas líneas a tu plantilla de Gemini para que cada juego se clasifique solo por asignatura y curso:

> Incluye en el `<head>` un `<title>` claro con el nombre del juego y estas etiquetas:
> `<meta name="description" content="Descripción breve del juego para alumnos">`
> `<meta name="asignatura" content="Lengua">`
> `<meta name="curso" content="3.º Primaria">`
