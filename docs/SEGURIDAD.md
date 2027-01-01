# Seguridad y privacidad

- **No hay credenciales.** La app no usa claves, tokens ni servicios externos, así que no hay nada secreto en el código. El repo es público sin riesgo por ese lado. `.env*` está en `.gitignore` por si algún día hace falta.
- **Nada sale del dispositivo.** No hay servidor, cuentas ni estadísticas. Las velas viven en `localStorage` de ese navegador. Quien use ese mismo navegador puede verlas.
- **Política de contenido (CSP).** La página publicada solo puede cargar archivos propios y no puede mandar datos a otro sitio. Se agrega al armar la app, en `vite.config.ts`. GitHub Pages no permite cabeceras propias, por eso va en una etiqueta `meta`; la limitación es que así no se puede impedir que otra página la muestre en un marco.
- **Todo lo que entra se valida.** Lo guardado y las copias importadas pasan por `parseCandles`: se aceptan solo valores conocidos, colores con formato exacto, números dentro de sus límites y textos recortados. Hay pruebas con datos maliciosos.
- **Los textos nunca se usan como HTML.** React los escapa, y las etiquetas los dibujan en un canvas.
- **Publicación.** El flujo de GitHub usa el token temporal del propio GitHub, con permisos mínimos.

## Si algún día suma cuentas o sincronización
Las claves van en el servidor o en los secretos del servicio, nunca en este repo: todo lo que llega al navegador es público.
