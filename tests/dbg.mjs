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

await page.getByLabel('¿Para qué es esta vela?').fill('Estudiar japonés')
await button('50 min').click()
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
// Busca el sticker con el dedo: toca puntos hasta que alguno quede elegido y se mueva.
await page.screenshot({path:'capturas/dbg.png'}); let moved = false
await page.mouse.click(box.x + 20, box.y + 300)
for (let y = 0.2; y < 0.8 && !moved; y += 0.05) {
  for (let x = 0.5; x < 0.8 && !moved; x += 0.04) {
    await page.mouse.move(box.x + box.width * x, box.y + box.height * y)
    await page.mouse.down()
    const hit = await button('Sacar').isVisible()
    await page.mouse.move(box.x + box.width * x - 30, box.y + box.height * y + 24, { steps: 4 })
    await page.mouse.up()
    if (!hit) continue
    await page.waitForTimeout(150)
    const now = (await draft()).stickers[0]
    moved = now.angle !== sticker.angle && now.y !== sticker.y
  }
}
assert.ok(moved)
step('arrastrar un sticker sobre el frasco')

await button('Encender').click()
await page.getByRole('timer').waitFor()
await page.clock.fastForward('10:00')
await page.waitForTimeout(600)
assert.match(await page.getByRole('timer').innerText(), /^1[45]:/)
step('la cuenta baja')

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
await page.getByText('Cumplida el').waitFor()
await page.getByText('un frasco vacío').waitFor()
step('la vela terminada queda en el estante')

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
