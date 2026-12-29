import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
let browser
try {
  await server.listen()
  const executablePath = process.env.CHROME_PATH
  browser = await chromium.launch({ ...(executablePath ? { executablePath } : { channel: 'chrome' }), chromiumSandbox: true })
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.clock.install()
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle' })

  const button = name => page.getByRole('button', { name, exact: true })
  const click = name => button(name).click()
  const jump = async name => {
    await click('History')
    await page.getByRole('menuitem', { name }).click()
  }
  const label = page.getByLabel('Label', { exact: true })
  await label.fill('Business email')
  await page.keyboard.press('Control+z')
  assert.equal(await label.inputValue(), 'Email address')
  await page.keyboard.press('Control+y')
  assert.equal(await label.inputValue(), 'Business email')
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+Shift+z')
  assert.equal(await label.inputValue(), 'Business email')

  await click('Edit Business email')
  await page.keyboard.press('Delete')
  const timer = page.getByRole('timer')
  const initial = Number(await timer.innerText())
  await page.clock.fastForward(1500)
  assert.ok(Number(await timer.innerText()) < initial)
  await click('Short text')
  await click('Undo deletion')
  await button('Edit Business email').waitFor()
  await button('Edit Short text').waitFor()

  await jump(/Initial state/)
  await button('Edit Email address').waitFor()
  assert.equal(await button('Edit Short text').count(), 0)
  await jump(/Restored field/)
  await click('Delete field')
  await click('Undo deletion')
  await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Edit Business email')
  await page.keyboard.press('Control+y')
  assert.equal(await button('Edit Business email').count(), 0)

  await click('Edit Short text')
  await click('Delete field')
  await timer.waitFor()
  await page.clock.fastForward(8500)
  await timer.waitFor({ state: 'hidden' })
  await page.setViewportSize({ width: 360, height: 720 })
  await jump(/Initial state/)
  await button('Edit Email address').waitFor()
  assert.deepEqual(errors, [])
  console.log('History and deletion controls passed')
} finally {
  await browser?.close()
  await server.close()
}
