# Arquitectura

React y TypeScript para la interfaz, Three.js para el 3D, Vite para armarla. No hay servidor: son archivos estáticos.

```mermaid
flowchart LR
  UI[ui: pantallas] --> Store[data/store]
  Store --> Dom[domain: vela, reloj, frases]
  Store --> LS[(localStorage)]
  UI --> Stage[scene/stage]
  Stage --> Model[scene/candleModel]
  Model --> Piezas[surface, toppers, paper, stickers]
  UI --> Player[audio/player]
  Player --> W[audio/worker: synth]
```

| Carpeta | Qué hay |
|---|---|
| `src/domain/` | Reglas puras, sin pantalla: `session` (reloj), `candle` (modelo y validación), `catalog` (todas las opciones), `phrases` |
| `src/data/` | `store`: velas y ajustes, guardado |
| `src/scene/` | 3D. `stage` es la escena y los gestos; `candleModel` arma una vela; `thumbs` saca las fotos del catálogo y del estante |
| `src/audio/` | `synth` fabrica los sonidos, `player` los mezcla |
| `src/ui/` | Pantallas y estilos |

## Decisiones

- **El reloj no cuenta, compara horas.** La sesión guarda *cuándo* se encendió. `advance(sesión, plan, ahora)` calcula en qué estado debería estar. Por eso sobrevive a pestañas dormidas, recargas y cierres, y se prueba sin esperar.
- **El descanso obligatorio vive en el dominio.** `light()` no hace nada si la fase no es `apagada`. El botón deshabilitado es solo la cara visible de esa regla.
- **Modo compromiso.** Al salir se anota la hora (`leftAt`), nada más. Si vence el margen, `advance` apaga la vela *en ese momento del pasado*. Así funciona aunque el celular congele la página apenas salís.
- **Un frasco son dos funciones**: radio según la altura y sección según el ángulo (`scene/surface.ts`). Cera, etiqueta y stickers usan las mismas, así que calzan en cualquier frasco sin ajustes a mano.
- **Todo está dibujado con código.** Moldes y flores son geometría; papeles y madera, canvas; stickers, SVG. No se descargan modelos ni fotos de nadie.
- **Los sonidos se calculan** en un hilo aparte la primera vez que se usan. Son originales, así que no hay derechos de terceros.
- **La música es un solo tema en capas** (piano, campanitas, nubes, cuencos, teclado, bajo, ritmo). Comparten tempo (72), ocho acordes y largo exacto. `player` anota cuándo arrancó el tema, y cada capa que se suma entra por donde va la canción; por eso siempre calzan. Una capa nueva tiene que usar `when()`, `ROOTS` y `CHORDS` de `synth.ts`.
- **La mecha no tiene ruido de fondo.** Un ruido continuo, por bajo que sea, se escucha como viento. Hay una prueba que controla que haya silencio entre chasquidos.
- **Vidrio sin refracción.** Es transparente con bordes más opacos. La refracción real se ve un poco mejor, pero traba los celulares.
- **Batería.** Con la vela apagada y quieta no se dibuja nada; encendida, a 30 cuadros por segundo y sin recalcular sombras.

## La escena tiene tres modos

| Modo | Dónde | Qué hace |
|---|---|---|
| `mesa` | Taller y reloj | Una vela sobre la mesa |
| `vitrina` | Vela ampliada | La misma vela con fondo transparente, para que se vea el estante borroso atrás |
| `salita` | La salita | `scene/salita.ts`: muchas velas, otra habitación. Aparecen de a una y comparten una sola luz, porque una luz por vela traba los celulares |

**La ventana** se dibuja en dos partes. `scene/landscape.ts` pinta una sola vez el paisaje (montañas, pinos, pasto) en un canvas con el cielo y el lago transparentes. `scene/night.ts` es un shader que dibuja detrás lo que se mueve: estrellas, luna, nubes y sorpresas; el lago repite el mismo cielo, espejado. Qué pasa y cuándo lo decide `domain/sky.ts`, sin nada de dibujo, y por eso tiene pruebas. Para sumar una sorpresa: nombre y duración en `sky.ts`, y su dibujo y `UNIFORM` en `night.ts`.

**Las texturas** se pintan en canvas (`textures.ts`, `roomTextures.ts`) y la misma imagen sirve de color y de relieve. La cera, los moldes y las flores usan ruido calculado en la placa de video (`addGrain` en `materials.ts`), porque no tienen coordenadas para pegarles una imagen.

Es siempre el mismo lienzo: los navegadores de celular permiten muy pocos lienzos 3D a la vez.

## La fase de una vela

```mermaid
stateDiagram-v2
  apagada --> encendida: Encender
  encendida --> apagada: Apagar un rato
  encendida --> descanso: termina el pomodoro
  descanso --> apagada: pasa el tiempo de descanso
  encendida --> terminada: se cumple el tiempo total
```

## Para sumar cosas

| Qué | Dónde |
|---|---|
| Frasco | Nombre en `JARS` (`catalog.ts`) y perfil en `JAR_SHAPES` (`surface.ts`): puntos `[radio, altura]` de abajo hacia arriba |
| Molde o flor | Nombre en `MOLDS` o `BOTANICALS` y su función en `toppers.ts`. En los moldes, lo blanco toma el color elegido |
| Sticker | Nombre en `STICKERS` y su SVG en `stickers.ts`, en un cuadro de 128 × 128 |
| Etiqueta | Nombre en `LABELS` y su dibujo en `DESIGNS` (`paper.ts`) |
| Esencia o color | `SCENTS`, `WAX_COLORS`, `LABEL_COLORS` |
| Vela ya armada | Un renglón en `RECIPES` (`domain/presets.ts`). Una prueba controla que sea válida |
| Frase | `phrases.ts`. `{p}` se reemplaza por el propósito. La cantidad no puede ser múltiplo de 7 (hay una prueba que lo controla) |
| Sonido | `TRACKS` (`store.ts`), nombre en `player.ts` y receta en `synth.ts` |

TypeScript avisa si falta alguna de las partes. No borres valores de esas listas: las velas guardadas que los usan pasarían al valor por defecto, o perderían ese adorno.
