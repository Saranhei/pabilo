/**
 * Recorrido completo en un navegador real, adelantando el reloj: armar, encender, descansar, terminar, estante.
 * Uso: npm run build && npm run preview   y en otra terminal: npm i --no-save playwright && npm run e2e
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const URL = process.env.APP_URL ?? 'http://localhost:4173/'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const context = await browser.newContext({ viewport: { width: 900, height: 700 }, serviceWorkers: 'allow' })
const page = await context.newPage()
const problems = []
page.on('pageerror', (e) => problems.push(String(e)))
page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
await page.clock.install({ time: new Date('2027-01-04T10:00:00') })
const button = (name) => page.getByRole('button', { name, exact: true })
const step = (t) => console.log('ok:', t)
const draft = () => page.evaluate(() => JSON.parse(localStorage.getItem('pabilo.borrador')))

await page.goto(URL)
await page.locator('canvas').waitFor()
await button('Encender').click()
assert.ok(await page.getByText('Escribí un propósito').isVisible())
step('sin propósito no se enciende')

const mine = JSON.stringify((await draft()).toppers)
await button('Bosque').click()
await page.waitForTimeout(500)
assert.equal((await draft()).jar, 'mermelada')
await button('Volver a la que estaba armando').click()
await page.waitForTimeout(300)
assert.equal(JSON.stringify((await draft()).toppers), mine)
step('elegir una vela ya armada y volver a la propia')

await page.getByLabel('¿Para qué es esta vela?').fill('Estudiar japonés')
await button('Propósito').click()
await button('50 min').click()
await page.getByLabel('Modo compromiso').check()
await button('Moldecitos').click()
const before = (await draft()).toppers.length
await button('Osito').click()
await page.waitForTimeout(300)
assert.equal((await draft()).toppers.length, before + 1)
await button('Sacar').click()
await page.waitForTimeout(200)
assert.equal((await draft()).toppers.length, before)
step('poner y sacar un molde')

await button('Stickers').click()
await button('Gato').click()
await page.waitForTimeout(1200)
const sticker = (await draft()).stickers[0]
const box = await page.locator('canvas').boundingBox()
// El sticker nuevo cae a la derecha de la etiqueta; con esta ventana, en este punto.
await page.mouse.move(box.x + box.width * 0.69, box.y + box.height * 0.525)
await page.mouse.down()
await page.mouse.move(box.x + box.width * 0.62, box.y + box.height * 0.6, { steps: 4 })
await page.mouse.up()
await page.waitForTimeout(1200)
const dragged = (await draft()).stickers[0]
assert.ok(dragged.angle < sticker.angle && dragged.y < sticker.y)
step('arrastrar un sticker sobre el frasco')

await button('Encender').click()
await page.getByRole('timer').waitFor()
await page.clock.fastForward('10:00')
await page.waitForTimeout(600)
assert.match(await page.getByRole('timer').innerText(), /^1[45]:/)
step('la cuenta baja')

await page.evaluate(() => dispatchEvent(new Event('blur')))
await page.clock.fastForward('00:02')
await page.evaluate(() => dispatchEvent(new Event('focus')))
await page.clock.fastForward('00:10')
await page.waitForTimeout(600)
assert.ok(await button('Apagar un rato').isVisible())
await page.evaluate(() => dispatchEvent(new Event('blur')))
await page.clock.fastForward('03:00')
await page.waitForTimeout(600)
assert.ok(await page.getByText('Te fuiste y se apagó').isVisible())
await button('Volver a encender').click()
step('modo compromiso: salir la apaga, un clic afuera no')

await page.clock.fastForward('15:05')
await page.waitForTimeout(600)
assert.ok(await page.getByText('Toca descansar').isVisible())
assert.ok(await button('Encender').isDisabled())
step('se apaga sola y no deja encender')

await page.reload()
await page.getByText('Toca descansar').waitFor()
step('recuerda el descanso al recargar')

await page.clock.fastForward('05:00')
await page.waitForTimeout(600)
await button('Encender').click()
await page.clock.fastForward('25:05')
await page.waitForTimeout(600)
assert.ok(await page.getByText('La gastaste toda').isVisible())
await button('Ver el estante').click()
await page.getByRole('button', { name: /Estudiar japonés.*Terminada el 4 de enero/ }).waitFor()
await page.getByText('un frasco vacío').waitFor()
step('la vela terminada queda en el estante')

await page.locator('[data-vela]').click()
await button('Verla llena').click()
await button('Verla vacía').waitFor()
await page.keyboard.press('Escape')
await button('Verla llena').waitFor({ state: 'detached' })
step('la vela se amplía, se ve llena y se cierra')

const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('pabilo.v1')).candles)
const frozen = JSON.stringify(await saved())
await button('Encenderlas en la salita').click()
await page.getByText('Acá no se mide nada').waitFor()
await page.clock.fastForward('30:00')
await page.waitForTimeout(600)
assert.equal(JSON.stringify(await saved()), frozen)
await button('Volver al estante').click()
step('la salita no mide ni cambia nada')

for (const name of ['Sonidos', 'Ajustes']) {
  await button(name).click()
  await page.getByRole('dialog', { name }).waitFor()
  await button('Cerrar').click()
}
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
assert.equal(overflow, false)

await page.evaluate(() => navigator.serviceWorker.ready)
await page.waitForTimeout(1500)
await context.setOffline(true)
await page.reload()
await page.getByText('Mi estante').waitFor()
step('abre sin internet')

assert.deepEqual(problems, [])
await browser.close()
console.log('Todo bien')
