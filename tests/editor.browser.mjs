import { testCanvas } from './canvas.browser.mjs'
import { testCompact } from './compact.browser.mjs'
import { testStudio } from './studio.browser.mjs'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
let browser
try {
  await server.listen()
  const executablePath = process.env.CHROME_PATH
  browser = await chromium.launch({ ...(executablePath ? { executablePath } : { channel: 'chrome' }), chromiumSandbox: true })
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
  page.setDefaultTimeout(5000)
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle' })
  const button = name => page.getByRole('button', { name, exact: true })
  const click = name => button(name).click()
  const schema = () => page.evaluate(() => JSON.parse(localStorage.getItem('forminate-demo-v1')))

  await click('Preview')
  await click('Send message')
  await page.locator('[aria-invalid=true]').first().waitFor()
  for (const [id, value] of Object.entries({ firstName: 'Pat', lastName: 'Jones', email: 'pat@example.com', message: 'Test' })) {
    await page.locator('#' + id).fill(value)
  }
  await click('Send message')
  await page.getByText('Form validated. No data was sent.').waitFor()
  await page.getByText('Submitted values').click()
  assert.equal(JSON.parse(await page.locator('.fb-result pre').textContent()).email, 'pat@example.com')
  await click('Build')
  await page.getByLabel('Label', { exact: true }).fill('Work email')
  await click('Duplicate field')
  assert.equal((await schema()).fields.length, 6)
  await click('Undo')
  assert.equal((await schema()).fields.length, 5)
  await click('Redo')
  await click('Delete field')
  await click('Edit Work email')
  const box = await button('Resize from end').boundingBox()
  await page.mouse.move(box.x + 12, box.y + 16)
  await page.mouse.down()
  await page.mouse.move(box.x - 145, box.y + 16, { steps: 10 })
  await page.mouse.up()
  assert.ok((await schema()).fields[2].gridColumn < 12)
  await click('Span 12 columns')
  await button('Short text').dragTo(button('Edit First name'), { targetPosition: { x: 12, y: 3 } })
  assert.equal((await schema()).fields[0].fieldId, 'text')
  await button('Edit Short text').dragTo(button('Edit Subject'), { targetPosition: { x: 40, y: 65 } })
  assert.equal((await schema()).fields[4].fieldId, 'text')

  await click('Add row')
  await page.getByRole('menuitem', { name: '2 columns' }).click()
  await click('Email')
  await click('Number')
  const saved = await schema()
  assert.deepEqual(saved.fields.at(-1).fields.map(f => f.type), ['email', 'number'])
  await click('Export')
  const download = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: 'Download JSON' }).click()
  assert.deepEqual(JSON.parse(await readFile(await (await download).path())), saved)

  await click('Code')
  const editor = page.getByLabel('Form JSON', { exact: true })
  await editor.fill('{}')
  await click('Apply JSON')
  await page.getByRole('alert').waitFor()
  assert.deepEqual(await schema(), saved)
  await editor.fill(JSON.stringify({ ...saved, title: 'Revised' }))
  await click('Apply JSON')
  await page.reload({ waitUntil: 'networkidle' })
  assert.equal((await schema()).title, 'Revised')

  await click('Save')
  await page.getByText('Form saved', { exact: true }).waitFor()
  await click('Form gallery')
  await page.getByRole('button', { name: /Product feedback/ }).click()
  await button('Edit How was your experience?').waitFor()
  assert.equal(await button('Undo').isDisabled(), true)
  await click('Preview')
  await click('5')
  await click('Send feedback')
  await page.getByText('Submitted values').click()
  assert.equal(JSON.parse(await page.locator('.fb-result pre').textContent()).score, 5)
  await click('Build')
  await click('Form gallery')
  await page.getByRole('button', { name: /Revised.*Saved/ }).click()
  assert.equal((await schema()).title, 'Revised')
  await click('فارسی')
  assert.equal(await page.locator('.fb-root').getAttribute('dir'), 'rtl')
  await page.getByRole('heading', { name: 'جعبه ابزار' }).waitFor()
  await click('English')
  await click('Export')
  await page.getByRole('menuitem', { name: 'New form' }).click()
  await click('New form')
  for (const name of await page.locator('.fb-tool').allTextContents()) {
    await click('Form')
    await click(name)
  }
  assert.equal((await schema()).fields.length, 21)
  await click('Preview')
  await page.locator('form textarea').waitFor()
  assert.equal(await page.locator('[role="alert"],.fb-warning').count(), 0)
  await page.setViewportSize({ width: 390, height: 844 })
  await click('Build')
  await click('Show toolbox')
  await click('Website')
  await click('Show properties')
  await page.getByLabel('Label', { exact: true }).fill('Portfolio')
  await click('Hide properties')
  await button('Edit Portfolio').waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  await testCanvas(page)
  await page.setViewportSize({ width: 1440, height: 900 })
  await click('Code')
  const json = page.getByLabel('Form JSON', { exact: true })
  const grouped = JSON.parse(await json.inputValue())
  grouped.fields = [{
    type: 'group', fieldId: 'group1', as: 'fieldset', label: 'Group 1', gridColumn: 12,
    styles: { display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 16 },
    fields: [
      { type: 'file', fieldId: 'upload', label: 'File upload', gridColumn: 5 },
      { type: 'multiSelect', fieldId: 'topics', label: 'Multi-select', placeholder: 'Select options',
        gridColumn: 7, options: [{ label: 'One', value: 'one' }] },
    ],
  }]
  await json.fill(JSON.stringify(grouped))
  await click('Apply JSON')
  const metrics = selector => page.locator(selector).evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect()
    const { borderRadius, borderColor, paddingInlineStart } = getComputedStyle(el)
    return { x, y, width, height, borderRadius, borderColor, paddingInlineStart }
  })
  const group = await metrics('.fb-cell[data-group=true]')
  const upload = await metrics('.fb-cell[data-group=true] .fb-cell:first-child .fb-dummy')
  const topics = await metrics('.fb-cell[data-group=true] .fb-cell:nth-child(2) .fb-dummy')
  await click('Preview')
  await page.locator('#upload').waitFor()
  const live = await metrics('#group1')
  assert.equal(live.width, group.width)
  assert.equal(live.borderRadius, group.borderRadius)
  assert.equal(live.borderColor, group.borderColor)
  assert.equal(live.paddingInlineStart, group.paddingInlineStart)
  for (const [design, selector] of [[upload, '#upload'], [topics, '#topics .multiselect-input-container']]) {
    const control = await metrics(selector)
    assert.equal(control.height, design.height)
    assert.ok(Math.abs(control.width - design.width) < 1)
    assert.ok(Math.abs((control.x - live.x) - (design.x - group.x)) < 1)
    assert.ok(Math.abs((control.y - live.y) - (design.y - group.y)) < 1)
  }
  const chooser = page.waitForEvent('filechooser')
  await page.locator('#upload').click()
  await (await chooser).setFiles({ name: 'sample.txt', mimeType: 'text/plain', buffer: Buffer.from('ok') })
  await click('Remove sample.txt')
  await page.locator('#topics .multiselect-input-container').click()
  await page.getByRole('option', { name: 'One' }).click()
  await page.locator('#topics .multiselect-selected-tag').waitFor()
  await testCompact(page)
  await testStudio(page)
  assert.deepEqual(errors, [])
  console.log('Browser checks passed')
} finally {
  await browser?.close()
  await server.close()
}
