import assert from 'node:assert/strict'

export async function testCanvas(page) {
  await page.setViewportSize({ width: 1366, height: 900 })
  await page.reload({ waitUntil: 'networkidle' })
  const button = name => page.getByRole('button', { name, exact: true })
  const fields = () => page.evaluate(() => JSON.parse(localStorage.getItem('forminate-demo-v1')).fields)
  await button('Code').click()
  const editor = page.getByLabel('Form JSON', { exact: true })
  const schema = JSON.parse(await editor.inputValue())
  schema.fields = [
    { type: 'text', label: 'Name', fieldId: 'name', gridColumn: 8 },
    { type: 'group', fieldId: 'contact', label: 'Contact', fields: [], gridColumn: 12 },
    { type: 'container', fieldId: 'row', as: 'div', columns: 2, fields: [], gridColumn: 12 },
  ]
  await editor.fill(JSON.stringify(schema))
  await button('Apply JSON').click()

  const source = await button('Phone').boundingBox()
  const target = await button('Edit Name').boundingBox()
  const x = target.x + target.width * 1.25
  const y = target.y + target.height / 2
  await page.mouse.move(source.x + 10, source.y + 10)
  await page.mouse.down()
  await page.mouse.move(x, y, { steps: 12 })
  await page.mouse.move(x + 1, y)
  const ghost = page.getByText('Drop here')
  await ghost.waitFor()
  const preview = await ghost.boundingBox()
  await page.mouse.up()
  const placed = await button('Edit Phone').boundingBox()
  assert.equal((await fields())[1].gridColumn, 4)
  assert.ok(Math.abs(placed.x - preview.x) < 2 && Math.abs(placed.width - preview.width) < 2)

  await button('Edit Phone').dragTo(button('Edit Name'), { targetPosition: { x: 8, y: 33 } })
  assert.deepEqual((await fields()).slice(0, 2).map(f => f.gridColumn), [4, 8])
  await button('Add field').first().click()
  await page.getByRole('menuitem', { name: 'Email', exact: true }).click()
  assert.equal((await fields())[2].fields[0].type, 'email')
  await button('Number').dragTo(button('Add field').last())
  assert.equal((await fields())[3].fields[0].type, 'number')
  await button('Edit Email').dragTo(button('Add field').last())
  const moved = await fields()
  assert.equal(moved[2].fields.length, 0)
  assert.deepEqual(moved[3].fields.map(f => f.type), ['number', 'email'])
  await button('Edit Number').dragTo(button('Contact'))
  assert.equal((await fields())[2].fields[0].type, 'number')

  await button('Edit Name').click()
  await page.getByText('Conditions', { exact: true }).click()
  await button('Add').first().click()
  await page.getByRole('img', { name: 'Conditional visibility' }).waitFor()
  await button('فارسی').click()
  await page.getByRole('img', { name: 'نمایش شرطی' }).waitFor()
  const rtlTarget = button('ویرایش Name')
  const rect = await rtlTarget.boundingBox()
  await button('وب‌سایت').dragTo(rtlTarget, { targetPosition: { x: rect.width - 10, y: 32 } })
  const rtlFields = await fields()
  assert.deepEqual(rtlFields.slice(0, 3).map(f => f.fieldId), ['tel', 'url', 'name'])
  assert.deepEqual(rtlFields.slice(0, 3).map(f => f.gridColumn), [4, 4, 4])
  await button('English').click()
}
