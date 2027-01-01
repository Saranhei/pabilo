/** Madera y pared del estante: las mismas texturas de la escena 3D, pasadas a fondo de CSS. */
import { canvas } from '../scene/paper'
import { wallCanvas, woodCanvas } from '../scene/textures'

const use = (name: string, el: HTMLCanvasElement) =>
  el.toBlob((b) => b && document.documentElement.style.setProperty(name, `url("${URL.createObjectURL(b)}")`), 'image/webp', 0.85)

/** Alto de cada fila del estante; es el mismo --fila de styles.css. */
const SHELF_ROW = 344

export const paintBackdrops = () => {
  use('--pared', wallCanvas())
  // Una tabla vista de frente: la cara de arriba, el canto y la sombra que tira abajo.
  const [el, ctx] = canvas(1200, SHELF_ROW)
  ctx.translate(0, 196)
  const wood = woodCanvas(1200, 240, 2)
  ctx.drawImage(wood, 0, 0, 1200, 60, 0, 0, 1200, 26)
  ctx.fillStyle = 'rgba(255,200,140,.16)'
  ctx.fillRect(0, 0, 1200, 26)
  ctx.drawImage(wood, 0, 120, 1200, 60, 0, 26, 1200, 40)
  ctx.fillStyle = 'rgba(20,6,3,.34)'
  ctx.fillRect(0, 26, 1200, 40)
  ctx.fillStyle = 'rgba(255,205,150,.3)'
  ctx.fillRect(0, 25, 1200, 3)
  const g = ctx.createLinearGradient(0, 66, 0, 120)
  g.addColorStop(0, 'rgba(5,10,9,.62)')
  g.addColorStop(1, 'rgba(5,10,9,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 66, 1200, 54)
  use('--tabla', el)
}
