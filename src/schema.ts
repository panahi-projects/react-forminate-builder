import { validateSchema, type FormDataCollectionType, type FormFieldType, type FormOptions } from 'react-forminate'

export type Schema = FormDataCollectionType
export type Field = FormFieldType
export type Destination = {
  parent: string | null
  index: number
  width?: number
  siblingWidth?: { id: string; width: number }
}
export type Placement = Destination & { field: Field; columns: number; count: number }
export type Patch = Record<string, unknown>

export const grid = (columns: number) => `repeat(${columns}, minmax(0, 1fr))`

export function createForm(): Schema {
  return {
    formId: 'untitled',
    title: 'Untitled form',
    fields: [],
    options: {
      scrollOnErrorValidation: true,
      validateFieldsOnBlur: true,
      layout: { layoutType: 'grid', layoutConfig: { gridTemplateColumns: grid(12), columnGap: '20px', rowGap: '24px' } },
      submit: { text: 'Submit' },
    },
  }
}

export function readSchema(json: string, customTypes: string[] = []): Schema {
  const value = JSON.parse(json, (key, v) => {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) throw Error('Unsupported key ' + key)
    return v
  })
  const issue = validateSchema(value, { customTypes }).find(i => i.severity === 'error')
  if (issue) throw Error(`${issue.path} – ${issue.message}`)
  const { options } = value
  for (const [key, text] of Object.entries({
    title: value.title, description: value.description, baseUrl: value.baseUrl, submitText: options?.submit?.text,
    gridTemplateColumns: options?.layout?.layoutConfig?.gridTemplateColumns,
  })) {
    if (text !== undefined && typeof text !== 'string') throw Error(key + ' must be text')
  }
  if (options?.layout && !['grid', 'flex', 'block'].includes(options.layout.layoutType)) throw Error('Invalid layout type')
  const check = (fields: Field[]) => {
    for (const field of fields) {
      if (!validId(field.fieldId)) throw Error('Invalid field ID')
      if (field.fields !== undefined) check(field.fields)
      if (field.validation && !Array.isArray(field.validation)) throw Error('Validation must be an array')
      if (field.type === 'button' && 'text' in field && typeof field.text !== 'string') throw Error('Button text must be a string')
    }
  }
  check(value.fields)
  return value
}

export const validId = (id: string) => !!id.trim() && !/\s/.test(id) && !(id in Object.prototype) && id !== 'prototype'
export const labelOf = (field: Field) => String(('text' in field && field.text) || field.label || field.fieldId)
export const isParent = (f: Field) => f.type === 'group' || f.type === 'container'
export const clamp = (n: number, max: number, min = 1) => Math.min(max, Math.max(min, Math.round(n) || min))

function templateColumns(template: string) {
  const repeat = template.match(/^repeat\(\s*(\d+),/)
  return clamp(repeat ? Number(repeat[1]) : template.split(/\s+(?![^()]*\))/).length, 48)
}

export function columnsOf(schema: Schema) {
  const template = schema.options?.layout?.layoutConfig?.gridTemplateColumns
  return template ? templateColumns(template) : 12
}

export function nestedColumns(field: Field) {
  const template = field.styles?.gridTemplateColumns
  if (typeof template === 'string' && (field.type === 'container' || field.styles?.display === 'grid')) {
    return templateColumns(template)
  }
  return field.type === 'container' ? clamp(Number('columns' in field && field.columns || 1), 48) : 1
}

export function nestedFields(owner: Field) {
  const fields = owner.fields ?? []
  if (owner.type !== 'container' || !('itemsParentAttributes' in owner)) return fields
  return fields.map(field => {
    const span = owner.itemsParentAttributes?.[field.fieldId]?.colSpan
    return span && span !== field.gridColumn ? { ...field, gridColumn: span } : field
  })
}

export function placements(schema: Schema) {
  const result: Placement[] = []
  function collect(fields: Field[], parent: string | null, columns: number) {
    fields.forEach((field, index) => {
      result.push({ parent, columns, index, field, count: fields.length })
      if (field.fields) collect(nestedFields(field), field.fieldId, nestedColumns(field))
    })
  }
  collect(schema.fields, null, columnsOf(schema))
  return result
}

export function uniqueId(base: string, taken: Set<string>) {
  let id = base, i = 2
  while (taken.has(id)) id = base + i++
  taken.add(id)
  return id
}

function mapFields(fields: Field[], fn: (f: Field) => Field): Field[] {
  return fields.map(f => fn(f.fields ? { ...f, fields: mapFields(f.fields, fn) } : f))
}

export function update(schema: Schema, id: string, patch: Patch): Schema {
  return { ...schema, fields: mapFields(schema.fields, f => f.fieldId === id ? { ...f, ...patch } as Field : f) }
}

function replaceList(schema: Schema, parent: string | null, fields: Field[]): Schema {
  if (!parent) return { ...schema, fields }
  const owner = placements(schema).find(p => p.field.fieldId === parent)?.field
  if (owner?.type !== 'container') return update(schema, parent, { fields })
  const attrs = Object.fromEntries(fields.map(f => {
    const current = 'itemsParentAttributes' in owner ? owner.itemsParentAttributes?.[f.fieldId] : undefined
    return [f.fieldId, { ...current, colSpan: Number(f.gridColumn || 1), style: {
      ...current?.style, gridRow: f.gridRow ? 'span ' + f.gridRow : undefined,
    } }]
  }))
  return update(schema, parent, { fields, itemsParentAttributes: attrs })
}

function list(schema: Schema, parent: string | null) {
  if (!parent) return schema.fields
  const owner = placements(schema).find(p => p.field.fieldId === parent)?.field
  return owner ? nestedFields(owner) : []
}

export function resize(schema: Schema, place: Placement, width: number, height = Number(place.field.gridRow ?? 1)) {
  const fields = list(schema, place.parent).map(f => f.fieldId === place.field.fieldId
    ? { ...f, gridColumn: clamp(width, place.columns), gridRow: clamp(height, 100) } : f)
  return replaceList(schema, place.parent, fields)
}

export function resizeGrid(schema: Schema, place: Placement) {
  const columns = Math.max(columnsOf(schema), place.columns)
  const span = Number(place.field.gridColumn ?? (place.parent ? 1 : place.columns))
  return { columns, width: clamp(span * columns / place.columns, columns) }
}

export function resizeWidth(schema: Schema, place: Placement, width: number) {
  const grid = resizeGrid(schema, place)
  width = clamp(width, grid.columns)
  if (width === grid.width) return schema
  const next = grid.columns === place.columns ? schema : changeColumns(schema, grid.columns, place.parent, true)
  return resize(next, { ...place, columns: grid.columns }, width)
}

export function changeColumns(schema: Schema, columns: number, parent: string | null = null, scale = false) {
  const owner = placements(schema).find(p => p.field.fieldId === parent)?.field
  const old = owner ? nestedColumns(owner) : columnsOf(schema)
  let end = 0
  const fields = list(schema, parent).map(f => {
    const span = clamp(Number(f.gridColumn ?? (owner ? 1 : old)), old)
    if (!owner) return { ...f, gridColumn: clamp(span * columns / old, columns) }
    if (!scale) return { ...f, gridColumn: clamp(span, columns) }
    // Round track boundaries so a complete row still fits when grids aren't divisible.
    const start = end + span > old ? 0 : end
    end = start + span
    return { ...f, gridColumn: Math.round(end * columns / old) - Math.round(start * columns / old) }
  })
  if (owner) {
    const styles = { ...owner.styles, gridTemplateColumns: grid(columns) }
    const patch = owner.type === 'group'
      ? { styles: { gap: 16, minWidth: 0, ...styles, display: 'grid' } }
      : { columns, styles }
    return replaceList(update(schema, owner.fieldId, patch), parent, fields)
  }
  const layout = schema.options?.layout
  return setOptions({ ...schema, fields }, { layout: {
    layoutType: 'grid', layoutConfig: { ...layout?.layoutConfig, gridTemplateColumns: grid(columns) },
  } })
}

export function setOptions(schema: Schema, patch: FormOptions) {
  return { ...schema, options: { ...schema.options, ...patch } }
}

export function remove(schema: Schema, id: string) {
  const place = placements(schema).find(p => p.field.fieldId === id)
  return place ? replaceList(schema, place.parent, list(schema, place.parent).filter(f => f.fieldId !== id)) : schema
}

type RowCell = { id: string; index: number; width: number }

export function sideDrop(row: RowCell[], anchor: RowCell, after: boolean, columns: number, moving?: string) {
  const remaining = row.filter(cell => cell.id !== moving)
  const free = columns - remaining.reduce((sum, cell) => sum + cell.width, 0)
  const width = free > 0 ? free : Math.max(1, Math.floor(anchor.width / 2))
  const siblingWidth = free <= 0 && anchor.width > 1
    ? { id: anchor.id, width: anchor.width - width }
    : undefined
  const index = anchor.index + Number(after)
  const column = remaining.reduce((start, cell) => {
    if (cell.index >= index) return start
    return start + (cell.id === siblingWidth?.id ? siblingWidth.width : cell.width)
  }, 1)
  return { index, width, siblingWidth, column }
}

export function insert(schema: Schema, field: Field, target: Destination): Schema {
  const all = placements(schema)
  const owner = all.find(p => p.field.fieldId === target.parent)?.field
  if (target.parent && (!owner || !isParent(owner))) return schema
  const old = all.find(p => p.field.fieldId === field.fieldId)
  if (old && placements({ ...schema, fields: [field] }).some(p => p.field.fieldId === target.parent)) return schema
  const same = old?.parent === target.parent
  const next = old && !same ? remove(schema, field.fieldId) : schema
  const fields = [...list(next, target.parent)]
  const at = same && old.index < target.index ? target.index - 1 : target.index
  const columns = owner ? nestedColumns(owner) : columnsOf(schema)
  let defaultWidth = owner ? 1 : columns
  if (owner && !same && target.width == null && columns >= columnsOf(schema)) {
    const used = fields.slice(0, at).reduce((sum, f) => {
      const span = Number(f.gridColumn ?? 1)
      return sum + span > columns ? span : sum + span
    }, 0)
    defaultWidth = columns - used || columns
  }
  const width = clamp(target.width ?? (same ? Number(field.gridColumn ?? defaultWidth) : defaultWidth), columns)
  if (same && at === old.index && !target.siblingWidth && width === Number(field.gridColumn ?? defaultWidth)) return schema
  if (same) fields.splice(old.index, 1)
  if (target.siblingWidth) {
    const sibling = fields.findIndex(f => f.fieldId === target.siblingWidth?.id)
    if (sibling < 0) return schema
    fields[sibling] = { ...fields[sibling], gridColumn: clamp(target.siblingWidth.width, columns) }
  }
  fields.splice(at, 0, { ...field, gridColumn: width })
  return replaceList(next, target.parent, fields)
}

function remap<T>(data: T, ids: Map<string, string>): T {
  const rename = (s: string) => ids.get(s) ?? s
  const visit = (value: unknown, key = ''): unknown => {
    if (Array.isArray(value)) return value.map(v => visit(v, key))
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [
        key === 'itemsParentAttributes' ? rename(k) : k,
        visit(v, key === 'params' ? 'dependsOn' : k),
      ]))
    }
    if (typeof value !== 'string') return value
    if (key === 'fieldId' || key === 'dependsOn') return rename(value)
    if (key === 'equalTo' || key === 'endpoint') return value.replace(/\{\{([^}]+)\}\}/g, (_, id) => '{{' + rename(id) + '}}')
    return value
  }
  return visit(data) as T
}

export const renameField = (schema: Schema, old: string, id: string) => remap(schema, new Map([[old, id]]))

export function duplicate(schema: Schema, place: Placement) {
  const used = new Set(placements(schema).map(p => p.field.fieldId))
  const ids = new Map(placements({ ...schema, fields: [place.field] }).map(({ field }) =>
    [field.fieldId, uniqueId(field.fieldId + 'Copy', used)]))
  const field = remap(place.field, ids)
  const next = insert(schema, field, { parent: place.parent, index: place.index + 1 })
  return { schema: resize(next, { ...place, field }, Number(field.gridColumn ?? place.columns)), id: field.fieldId }
}

export function offlineSchema(schema: Schema) {
  return { ...schema, fields: mapFields(schema.fields, field => {
    if (!('dynamicOptions' in field)) return field
    const { dynamicOptions: _request, ...rest } = field
    return rest as Field
  }) }
}
