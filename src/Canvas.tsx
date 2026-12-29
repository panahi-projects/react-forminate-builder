import { useState, type CSSProperties, type DragEvent, type PointerEvent, type ReactNode } from 'react'
import { CalendarDays, ChevronDown, Copy, GitBranch, GripVertical, Plus, Table2, Trash2, Upload } from 'lucide-react'
import { useI18n } from './i18n.js'
import { clamp, columnsOf, grid, isParent, labelOf, nestedColumns, resize, type Destination, type Field, type Placement, type Schema } from './schema.js'
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, IconButton } from './ui.js'
import { Heading } from './FormRenderer.js'

function MockField({ field }: { field: Field }) {
  const { t } = useI18n()
  const { type, label, description, required, _defaultValue: value } = field
  const options = 'options' in field && Array.isArray(field.options) ? field.options : []
  const placeholder = 'placeholder' in field ? String(field.placeholder ?? '') : ''
  const select = type === 'select' || type === 'multiSelect'
  const single = type === 'checkbox' && options.length === 0
  if (type === 'content' && 'content' in field) return <span className="fb-content" data-as={String(field.as)}>{String(field.content ?? '')}</span>
  if (type === 'spacer') return <span className="fb-spacer" style={{ height: 'height' in field ? field.height : 24 }}>{t('Spacer')}</span>
  if (type === 'button') return <span className="fb-button fb-primary fb-md" data-kind={'variant' in field ? field.variant : 'primary'}>{labelOf(field)}</span>
  const text = value != null && value !== '' ? type === 'password' ? '••••••' : String(value) : placeholder
  return <span className="fb-mock" data-disabled={field.disabled === true}>
    {label && <span className="fb-label">{String(label)}{!!required && <span className="fb-required"> *</span>}</span>}
    {type === 'checkbox' || type === 'radio' ?
      <span className="fb-choices" data-layout={'layout' in field ? field.layout : 'inline'}>
        {(single ? [String(description || t('Yes'))] : options).map((o, i) => <span key={i}>
          <i data-radio={type === 'radio'} />{typeof o === 'object' ? String(o.label) : o}
        </span>)}
      </span> :
      type === 'gridview' ? <span className="fb-dummy"><Table2 />{t('Grid view')}</span> :
      type === 'file' ? <span className="fb-dummy"><Upload />{t('Choose file')}</span> :
      <span className={'fb-dummy' + (type === 'textarea' ? ' fb-long' : '')} data-filled={!!value}
        style={type === 'textarea' && 'rows' in field ? { minHeight: Math.max(2, Number(field.rows || 4)) * 20 + 18 } : undefined}>
        {text || (select ? t('Select an option') : type === 'date' ? t('mm/dd/yyyy') : '')}
        {select && <ChevronDown size={17} />}{type === 'date' && <CalendarDays size={16} />}
      </span>}
    {description && !single && <span className="fb-help">{String(description)}</span>}
  </span>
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
  dragging: boolean
  resizeField: (schema: Schema) => void
  duplicate: () => void
  erase: () => void
  row: (columns: number) => void
  chooseTool: (parent: string | null) => void
  guides: boolean
}

export function Canvas({ schema, art, selected, select, drag, drop, dragging, resizeField, duplicate, erase, row, chooseTool, guides }: CanvasProps) {
  const { t, number, dir } = useI18n()
  const [target, setTarget] = useState<Destination>()
  const [resizing, setResizing] = useState<{ id: string; width: number }>()
  const layout = schema.options?.layout
  const columns = columnsOf(schema)
  const isGrid = layout?.layoutType === 'grid'

  function startResize(e: PointerEvent<HTMLButtonElement>, side: number) {
    if (!selected) return
    e.preventDefault()
    const element = e.currentTarget
    const parent = element.closest('.fb-fields')!
    const gap = parseFloat(getComputedStyle(parent).columnGap) || 0
    const scale = parent.getBoundingClientRect().width / parent.clientWidth
    const step = (parent.clientWidth + gap) * scale / selected.columns
    const direction = getComputedStyle(parent).direction === 'rtl' ? -side : side
    const start = e.clientX
    const initial = Number(selected.field.gridColumn || selected.columns)
    let width = initial
    element.setPointerCapture(e.pointerId)
    element.onpointermove = event => {
      width = clamp(initial + direction * (event.clientX - start) / step, selected.columns)
      setResizing({ id: selected.field.fieldId, width })
    }
    element.onlostpointercapture = () => {
      element.onpointermove = element.onlostpointercapture = null
      setResizing(undefined)
      if (width !== initial) resizeField(resize(schema, selected, width))
    }
  }

  function zone(parent: string | null, index: number, dynamic = false) {
    const location = (e: DragEvent) => {
      const rect = e.currentTarget.getBoundingClientRect()
      const after = dynamic && (rect.width < 260 && Math.abs(e.clientY - rect.top - rect.height / 2) < rect.height * 0.3
        ? e.clientX > rect.left + rect.width / 2 : e.clientY > rect.top + rect.height / 2)
      return { parent, index: after ? index + 1 : index }
    }
    return {
      onDragOver: (e: DragEvent) => {
        if (!dragging) return
        e.preventDefault()
        e.stopPropagation()
        const to = location(e)
        if (to.parent !== target?.parent || to.index !== target?.index) setTarget(to)
      },
      onDrop: (e: DragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        if (dragging) drop(location(e))
        setTarget(undefined)
      },
    }
  }

  function renderFields(fields: Field[], parent: Field | null): ReactNode {
    const id = parent?.fieldId ?? null
    const cols = parent ? nestedColumns(parent) : columns
    const gap = parent && 'gap' in parent ? parent.gap : 16
    const style: CSSProperties = parent ? { display: 'grid', gridTemplateColumns: grid(cols), gap } :
      { display: layout?.layoutType ?? 'block', ...layout?.layoutConfig }
    const hot = dragging && target?.parent === id
    return <div className="fb-fields" style={style} {...zone(id, fields.length)}>
      {guides && !parent && isGrid && <div className="fb-guides" style={{ gridTemplateColumns: grid(cols), columnGap: style.columnGap }}>
        {Array.from({ length: cols }, (_, i) => <i key={i} />)}
      </div>}
      {fields.map((field, index) => {
        const current = field.fieldId
        const active = selected?.field.fieldId === current
        const width = resizing?.id === current ? resizing.width : clamp(Number(field.gridColumn ?? (parent ? 1 : cols)), cols)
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
          data-drop={hot && target?.index === index ? 'before' : hot && target?.index === fields.length && index + 1 === fields.length ? 'after' : undefined}
          {...zone(id, index, true)}>
          {nested ? <>
            <button type="button" className="fb-group-title" {...events}><GripVertical size={15} />{labelOf(field)}</button>
            {renderFields(field.fields ?? [], field)}
          </> : <button type="button" className="fb-hit" aria-label={t('Edit {name}', { name: labelOf(field) })} aria-pressed={active} {...events}>
            <MockField field={field} />
          </button>}
          <ConditionFlag field={field} />
          {active && <>
            <div className="fb-field-bar">
              <IconButton title={t('Drag to move')} {...events}><GripVertical /></IconButton>
              <IconButton title={t('Duplicate field')} onClick={duplicate}><Copy /></IconButton>
              <IconButton title={t('Delete field')} onClick={erase}><Trash2 /></IconButton>
            </div>
            {canSize && cols > 1 && [-1, 1].map(side => <button key={side} type="button" className="fb-resize"
              data-side={side} aria-label={side === 1 ? t('Resize from end') : t('Resize from start')}
              title={t('Drag or use arrow keys to resize')} onPointerDown={e => startResize(e, side)}
              onKeyDown={e => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                  e.preventDefault()
                  const direction = dir === 'rtl' ? -side : side
                  resizeField(resize(schema, selected, width + (e.key === 'ArrowRight' ? 1 : -1) * direction))
                }
              }} />)}
            {resizing && <span className="fb-measure" dir="ltr">{number(width)} / {number(cols)}</span>}
          </>}
        </div>
      })}
      {(parent || !fields.length) && <button className="fb-empty" type="button" onClick={() => chooseTool(id)} {...zone(id, fields.length)}>
        <Plus size={15} />{parent ? t('Add field') : t('Drag fields here or click to add')}
      </button>}
    </div>
  }

  return <div className="fb-design" {...zone(null, schema.fields.length)}>
    <button type="button" aria-label={t('Edit form settings')} className="fb-edit-heading" onClick={() => select(null)}>
      <Heading schema={schema} art={art} />
    </button>
    {renderFields(schema.fields, null)}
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
      <Button className="fb-send" onClick={() => select(null)}>{schema.options?.submit?.text || t('Submit')}</Button>}
  </div>
}
