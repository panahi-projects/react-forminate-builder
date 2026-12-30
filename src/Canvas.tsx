import { useState, type CSSProperties, type DragEvent, type PointerEvent, type ReactNode } from 'react'
import { CalendarDays, ChevronDown, Copy, GitBranch, GripVertical, Plus, Table2, Trash2, Upload } from 'lucide-react'
import { useI18n } from './i18n.js'
import { clamp, columnsOf, grid, isParent, labelOf, nestedColumns, nestedFields, resizeGrid, resizeWidth, sideDrop, type Destination, type Field, type Placement, type Schema } from './schema.js'
import type { Tool } from './catalog.js'
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, IconButton } from './ui.js'
import { canvasStyle, markStyle } from './VisualStyle.js'
import { Heading } from './FormRenderer.js'

function MockField({ field }: { field: Field }) {
  const { t } = useI18n()
  const { type, label, description, required, _defaultValue: value } = field
  const control = canvasStyle({ ...field.styles, ...field.style })
  const { text: labelStyle, mark } = markStyle(field.labelStyles)
  const options = 'options' in field && Array.isArray(field.options) ? field.options : []
  const placeholder = 'placeholder' in field ? String(field.placeholder ?? '') : ''
  const select = type === 'select' || type === 'multiSelect'
  const single = type === 'checkbox' && options.length === 0
  if (type === 'content' && 'content' in field) return <span className="fb-content" data-as={String(field.as)}>{String(field.content ?? '')}</span>
  if (type === 'spacer') return <span className="fb-spacer" style={{ height: 'height' in field ? field.height : 24 }}>{t('Spacer')}</span>
  if (type === 'button') {
    const icon = 'icon' in field && typeof field.icon === 'string' && !field.loading &&
      <span aria-hidden="true" style={{ fontSize: field.iconSize, color: field.iconColor, backgroundColor: field.iconBackgroundColor }}>{field.icon}</span>
    const right = 'iconPosition' in field && field.iconPosition === 'right'
    return <span className="fb-button fb-primary fb-md" style={control} data-kind={'variant' in field ? field.variant : 'primary'}>
      {!right && icon}{labelOf(field)}{right && icon}
    </span>
  }
  const text = value != null && value !== '' ? type === 'password' ? '••••••' : String(value) : placeholder
  return <span className="fb-mock" style={canvasStyle(field.containerStyles)} data-disabled={field.disabled === true}>
    {label && <span className="fb-label" style={canvasStyle(labelStyle)}>{String(label)}{!!required && <span className="fb-required" style={canvasStyle(mark)}>*</span>}</span>}
    {type === 'checkbox' || type === 'radio' ?
      <span className="fb-choices" data-layout={'layout' in field ? field.layout : 'inline'}>
        {(single ? [String(description || t('Yes'))] : options).map((o, i) => <span key={i}>
          <i data-radio={type === 'radio'} />{typeof o === 'object' ? String(o.label) : o}
        </span>)}
      </span> :
      type === 'gridview' ? <span className="fb-dummy"><Table2 />{t('Grid view')}</span> :
      type === 'file' ? <span className="fb-dummy" style={control}><Upload />{t('Choose file')}</span> :
      <span className={'fb-dummy' + (type === 'textarea' ? ' fb-long' : '')} data-filled={!!value}
        style={{ ...control, ...(type === 'textarea' && 'rows' in field ? { minHeight: Math.max(2, Number(field.rows || 4)) * 20 + 18 } : {}) }}>
        <bdi>{text || (select ? t('Select an option') : type === 'date' ? t('mm/dd/yyyy') : '')}</bdi>
        {select && <ChevronDown size={17} />}{type === 'date' && <CalendarDays size={16} />}
      </span>}
    {description && !single && <span className="fb-help" style={canvasStyle(field.descriptionStyles)}>{String(description)}</span>}
  </span>
}

interface FieldTargetProps {
  field: Field
  preview?: ReactNode
  active: boolean
  draggable: boolean
  onClick: () => void
  onDragStart: (event: DragEvent) => void
}

function FieldTarget({ field, active, preview, ...events }: FieldTargetProps) {
  const { t } = useI18n()
  return <>
    {preview != null && <div inert className="fb-custom-preview">{preview}</div>}
    <button type="button" className="fb-hit" aria-label={t('Edit {name}', { name: labelOf(field) })} aria-pressed={active} {...events}>
      {preview == null && <MockField field={field} />}
    </button>
  </>
}

function ConditionFlag({ field }: { field: Field }) {
  const { t } = useI18n()
  const labels = []
  if (field.visibility != null && typeof field.visibility !== 'boolean') labels.push(t('Conditional visibility'))
  if (field.required != null && typeof field.required !== 'boolean') labels.push(t('Conditional requirement'))
  if (field.disabled != null && typeof field.disabled !== 'boolean') labels.push(t('Conditional disabling'))
  if (!labels.length) return null
  const title = labels.join(' · ')
  return <span className="fb-condition-flag" role="img" aria-label={title} title={title}><GitBranch size={14} /></span>
}

interface CanvasProps {
  schema: Schema
  art?: ReactNode
  selected?: Placement
  select: (id: string | null) => void
  drag: (e: DragEvent, id: string) => void
  drop: (to: Destination) => void
  dragging?: { type: string } | { id: string }
  tools: Tool[]
  add: (type: string, destination: Destination) => void
  resizeField: (schema: Schema) => void
  duplicate: () => void
  erase: () => void
  row: (columns: number) => void
  chooseTool: (parent: string | null) => void
  guides: boolean
}

type DropPreview = Destination & { ghost?: CSSProperties; append?: boolean }

function gridTarget(
  e: DragEvent<HTMLElement>, parent: string | null, fields: Field[], cols: number, moving?: string,
): DropPreview | undefined {
  const container = e.currentTarget
  const style = getComputedStyle(container)
  const canSplit = cols > 1 && style.display === 'grid' && style.gridTemplateColumns.includes(' ')
  const cells = Array.from(container.querySelectorAll<HTMLElement>(':scope > .fb-cell')).map((element, index) => ({
    id: fields[index].fieldId, index, element, rect: element.getBoundingClientRect(),
    width: clamp(Number(fields[index].gridColumn ?? (parent ? 1 : cols)), cols),
  }))
  const { clientX: x, clientY: y } = e
  const hit = cells.find(({ rect }) => x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom)
  if (hit && moving === hit.id) return
  const vertical = hit && (y - hit.rect.top) / hit.rect.height
  if (hit && isParent(fields[hit.index]) && y > hit.rect.top + 10 && y < hit.rect.bottom - 10) {
    return { parent: hit.id, index: fields[hit.index].fields?.length ?? 0, append: true }
  }
  if (canSplit && (vertical == null || (vertical > .2 && vertical < .8))) {
    const row = cells.filter(({ rect }) => rect.top <= y && y <= rect.bottom)
    const rtl = style.direction === 'rtl'
    const before = (rect: DOMRect) => rtl ? x > rect.right : x < rect.left
    const next = row.find(cell => before(cell.rect))
    const anchor = hit ?? next ?? row.at(-1)
    if (anchor && anchor.id !== moving) {
      const { rect } = anchor
      const after = rtl ? x < rect.left + rect.width / 2 : x > rect.left + rect.width / 2
      const { column, ...to } = sideDrop(row, anchor, after, cols, moving)
      if (column > cols) return { parent, ...to }
      const ghost = {
        gridColumn: column + ' / span ' + to.width,
        top: anchor.element.offsetTop,
        height: anchor.element.offsetHeight,
      }
      return { parent, ...to, ghost }
    }
  }
  if (hit) return { parent, index: hit.index + Number((vertical ?? 0) > .5) }
  const next = cells.find(({ rect }) => rect.top > y)
  return { parent, index: next?.index ?? fields.length }
}

export function Canvas({ schema, art, selected, select, drag, drop, dragging, tools, add, resizeField, duplicate, erase, row, chooseTool, guides }: CanvasProps) {
  const { t, number, dir } = useI18n()
  const [target, setTarget] = useState<DropPreview>()
  const [resizing, setResizing] = useState<{ id: string; width: number }>()
  const layout = schema.options?.layout
  const columns = columnsOf(schema)
  const isGrid = layout?.layoutType === 'grid'
  const sizing = selected && resizeGrid(schema, selected)
  const drawing = selected && resizing?.id === selected.field.fieldId ? resizeWidth(schema, selected, resizing.width) : schema

  function startResize(e: PointerEvent<HTMLButtonElement>, side: number) {
    if (!selected || !sizing) return
    e.preventDefault()
    const element = e.currentTarget
    const parent = element.closest('.fb-fields')!
    const gap = parseFloat(getComputedStyle(parent).columnGap) || 0
    const scale = parent.getBoundingClientRect().width / parent.clientWidth
    const step = (parent.clientWidth + gap) * scale / sizing.columns
    const direction = getComputedStyle(parent).direction === 'rtl' ? -side : side
    const start = e.clientX
    const initial = sizing.width
    let width = initial
    element.setPointerCapture(e.pointerId)
    element.onpointermove = event => {
      const next = clamp(initial + direction * (event.clientX - start) / step, sizing.columns)
      if (next !== width) setResizing({ id: selected.field.fieldId, width: next })
      width = next
    }
    element.onlostpointercapture = () => {
      element.onpointermove = element.onlostpointercapture = null
      setResizing(undefined)
      if (width !== initial) resizeField(resizeWidth(schema, selected, width))
    }
  }

  const moving = dragging && 'id' in dragging ? dragging.id : undefined
  function zone(parent: string | null, fields: Field[], cols?: number) {
    function handle(e: DragEvent<HTMLElement>) {
      if (!dragging) return
      e.preventDefault()
      e.stopPropagation()
      if (e.currentTarget.closest('[data-moving=true]')) {
        setTarget(undefined)
        return
      }
      const to = cols ? gridTarget(e, parent, fields, cols, moving) : { parent, index: fields.length, append: true }
      if (e.type === 'drop') {
        if (to) drop(to)
        setTarget(undefined)
      } else {
        setTarget(to)
      }
    }
    return { onDragOver: handle, onDrop: handle }
  }

  function renderFields(fields: Field[], parent: Field | null): ReactNode {
    const id = parent?.fieldId ?? null
    const cols = parent ? nestedColumns(parent) : columns
    const gap = parent?.styles?.gap ?? (parent && 'gap' in parent ? parent.gap : 16)
    const style: CSSProperties = parent ? { display: 'grid', gridTemplateColumns: grid(cols), gap } :
      { display: layout?.layoutType ?? 'block', ...layout?.layoutConfig }
    const hot = dragging && target?.parent === id ? target : undefined
    const line = hot && !hot.ghost && !hot.append ? hot.index : undefined
    return <div className="fb-fields" style={style} {...zone(id, fields, cols)}>
      {hot?.ghost && hot.width && <div className="fb-ghost-field" style={hot.ghost}>
        <Plus size={15} />{t('Drop here')}<bdi dir="ltr">{number(hot.width)} / {number(cols)}</bdi>
      </div>}
      {guides && !parent && isGrid && <div className="fb-guides" style={{ gridTemplateColumns: grid(cols), columnGap: style.columnGap }}>
        {Array.from({ length: cols }, (_, i) => <i key={i} />)}
      </div>}
      {fields.map((field, index) => {
        const current = field.fieldId
        const active = selected?.field.fieldId === current
        const width = clamp(Number(field.gridColumn ?? (parent ? 1 : cols)), cols)
        const height = clamp(Number(field.gridRow ?? 1), 100)
        const canSize = !!parent || isGrid
        const nested = isParent(field)
        const placement: CSSProperties = {
          gridColumn: 'span ' + width, gridRow: 'span ' + height,
          minHeight: canSize && height > 1 ? height * 68 + (height - 1) * 16 : undefined,
        }
        const events = {
          draggable: true, onDragStart: (e: DragEvent) => { e.stopPropagation(); drag(e, current) },
          onClick: () => select(current),
        }
        return <div key={current} className="fb-cell" data-selected={active} data-group={nested} style={placement}
          data-moving={moving === current}
          data-drop={line === index ? 'before' : line === fields.length && index + 1 === fields.length ? 'after' : undefined}>
          {nested ? <>
            <button type="button" className="fb-group-title" {...events}><GripVertical size={15} />{labelOf(field)}</button>
            {renderFields(nestedFields(field), field)}
          </> : <FieldTarget field={field} preview={tools.find(tool => tool.type === field.type)?.designPreview} active={active} {...events} />}
          <ConditionFlag field={field} />
          {active && <>
            <div className="fb-field-bar">
              <IconButton title={t('Drag to move')} {...events}><GripVertical /></IconButton>
              <IconButton title={t('Duplicate field')} onClick={duplicate}><Copy /></IconButton>
              <IconButton title={t('Delete field')} onClick={erase}><Trash2 /></IconButton>
            </div>
            {canSize && sizing && sizing.columns > 1 && [-1, 1].map(side => <button key={side} type="button" className="fb-resize"
              data-side={side} aria-label={side === 1 ? t('Resize from end') : t('Resize from start')}
              title={t('Drag or use arrow keys to resize')} onPointerDown={e => startResize(e, side)}
              onKeyDown={e => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault()
                  const direction = dir === 'rtl' ? -side : side
                  resizeField(resizeWidth(schema, selected, sizing.width + (e.key === 'ArrowRight' ? 1 : -1) * direction))
                }
              }} />)}
            {resizing && <span className="fb-measure" dir="ltr">{number(width)} / {number(cols)}</span>}
          </>}
        </div>
      })}
      {parent ? <DropdownMenu dir={dir}>
        <DropdownMenuTrigger asChild>
          <button type="button" className="fb-empty" data-over={hot?.append} {...zone(id, fields)}><Plus size={15} />{t('Add field')}</button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="fb-tools-menu" align="center" aria-label={t('Add field')}>
          {tools.map(({ name, type, icon: Icon }) =>
            <DropdownMenuItem key={type} onSelect={() => add(type, { parent: id, index: fields.length })}>
              <Icon />{name}
            </DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu> : !fields.length && <button className="fb-empty" type="button" data-over={hot?.append} onClick={() => chooseTool(id)} {...zone(id, fields)}>
        <Plus size={15} />{t('Drag fields here or click to add')}
      </button>}
    </div>
  }

  return <div className="fb-design" {...zone(null, schema.fields)} onDragLeave={e => {
    if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) setTarget(undefined)
  }}>
    <button type="button" aria-label={t('Edit form settings')} className="fb-edit-heading" onClick={() => select(null)}>
      <Heading schema={schema} art={art} />
    </button>
    {renderFields(drawing.fields, null)}
    <DropdownMenu dir={dir}>
      <DropdownMenuTrigger asChild>
        <button type="button" className="fb-add-row"><Plus size={16} />{t('Add row')}</button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="center">
        {[1, 2, 3, 4].map(n => <DropdownMenuItem key={n} onSelect={() => row(n)}>
          <span className="fb-row-icon">{Array.from({ length: n }, (_, j) => <i key={j} />)}</span>
          {n === 1 ? t('{count} column', { count: n }) : t('{count} columns', { count: n })}
        </DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
    {schema.options?.submit?.visible !== false &&
      <Button className="fb-send" style={canvasStyle(schema.options?.submit?.styles)} onClick={() => select(null)}>{schema.options?.submit?.text || t('Submit')}</Button>}
  </div>
}
