"use client"

import { useEffect, useState, type KeyboardEvent } from 'react'
import { Check, History, X } from 'lucide-react'
import { useI18n } from './i18n.js'
import { insert, isParent, labelOf, placements, remove, renameField, uniqueId, type Placement, type Schema } from './schema.js'
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, IconButton } from './ui.js'

export type Snapshot = { schema: Schema; id: string | null }
type Action = 'Added field' | 'Removed field' | 'Edited field' | 'Moved field' | 'Resized field'
  | 'Edited form' | 'Applied JSON' | 'New form' | 'Duplicated field' | 'Restored field'

type Change = {
  before: Snapshot
  after: Snapshot
  action: Action
  label?: string
  group?: string
  timestamp: number
}
type Timeline = { changes: Change[]; cursor: number; truncated: boolean }
const empty: Timeline = { changes: [], cursor: 0, truncated: false }
const limit = 30
type Deletion = { place: Placement; after: Schema; expires: number }

export function restoreField(schema: Schema, place: Placement): Snapshot {
  const current = placements(schema)
  const parent = current.some(p => p.field.fieldId === place.parent && isParent(p.field)) ? place.parent : null
  const used = new Set(current.map(p => p.field.fieldId))
  let subtree: Schema = { formId: schema.formId, fields: [place.field] }
  const children = placements(subtree)
  const reserved = new Set([...used, ...children.map(p => p.field.fieldId)])
  for (const { field } of children) {
    if (used.has(field.fieldId)) {
      subtree = renameField(subtree, field.fieldId, uniqueId(field.fieldId, reserved))
    }
  }
  const field = subtree.fields[0]
  const width = Number(field.gridColumn ?? (place.parent ? 1 : place.columns))
  const next = insert(schema, field, { parent, index: place.index, width })
  return { schema: next, id: field.fieldId }
}

function describe(before: Snapshot, after: Snapshot, group?: string, action?: Action): Pick<Change, "action" | "label"> {
  if (action === 'Applied JSON' || action === 'New form') return { action, label: after.schema.title }
  const newFields = placements(after.schema)
  const current = newFields.find(p => p.field.fieldId === after.id)
  if (group?.startsWith('form.') || (!action && !current)) {
    return { action: 'Edited form', label: after.schema.title }
  }
  const oldFields = placements(before.schema)
  const previous = oldFields.find(p => p.field.fieldId === (action === 'Removed field' ? before.id : after.id))
  const field = action === 'Removed field' ? previous?.field : current?.field
  const label = field && labelOf(field)
  if (action) return { action, label }
  if (!previous && !group && before.id !== after.id && newFields.length > oldFields.length) {
    return { action: 'Added field', label }
  }
  if (previous && current && (previous.index !== current.index || previous.parent !== current.parent)) {
    return { action: 'Moved field', label }
  }
  if (previous && current && (previous.field.gridColumn !== current.field.gridColumn || previous.field.gridRow !== current.field.gridRow)) {
    return { action: 'Resized field', label }
  }
  return { action: 'Edited field', label }
}

export function record(timeline: Timeline, before: Snapshot, after: Snapshot, group?: string, action?: Action, timestamp = Date.now()): Timeline {
  const changes = timeline.changes.slice(0, timeline.cursor)
  const last = changes.at(-1)
  if (group && last?.group === group && timestamp - last.timestamp < 700 && timeline.cursor === timeline.changes.length) {
    changes.pop()
    before = last.before
  }
  changes.push({ before, after, group, timestamp, ...describe(before, after, group, action) })
  const truncated = timeline.truncated || changes.length > limit
  if (changes.length > limit) changes.shift()
  return { changes, cursor: changes.length, truncated }
}

export function useHistory(schema: Schema, id: string | null, publish: (snapshot: Snapshot) => void) {
  const [timeline, setTimeline] = useState(empty)
  const [deletion, setDeletion] = useState<Deletion>()
  const { changes, cursor } = timeline

  function edit(next: Schema, focus = id, group?: string, action?: Action) {
    if (schema === next) return
    if (action === 'New form' || action === 'Applied JSON') setDeletion(undefined)
    const after = { schema: next, id: focus }
    setTimeline(record(timeline, { schema, id }, after, group, action))
    publish(after)
  }

  function jump(index: number) {
    if (index === cursor || index < 0 || index > changes.length) return
    const snapshot = index < cursor ? changes[index].before : changes[index - 1].after
    setDeletion(undefined)
    setTimeline({ ...timeline, cursor: index })
    publish(snapshot)
  }

  const travel = (redo: boolean) => jump(cursor + (redo ? 1 : -1))

  function erase(place: Placement, focus: string | null) {
    const after = remove(schema, place.field.fieldId)
    if (schema === after) return
    edit(after, focus, undefined, 'Removed field')
    setDeletion({ place, after, expires: Date.now() + 8000 })
  }

  function undoDeletion() {
    if (!deletion) return
    if (schema === deletion.after) {
      travel(false)
    } else {
      const restored = restoreField(schema, deletion.place)
      edit(restored.schema, restored.id, undefined, 'Restored field')
      setDeletion(undefined)
    }
  }

  function reset() {
    setTimeline(empty)
    setDeletion(undefined)
  }

  function shortcut(event: KeyboardEvent, disabled: boolean) {
    if (disabled || event.defaultPrevented || event.nativeEvent.isComposing || event.altKey || !(event.metaKey || event.ctrlKey)) return false
    const key = event.key.toLowerCase()
    const redo = key === 'y' || event.code === 'KeyY'
    if (!redo && key !== 'z' && event.code !== 'KeyZ') return false
    const target = event.target as HTMLElement
    if (target.closest('dialog, [role=menu], [contenteditable=true], .fb-search, .fb-code, .fb-renderer')) return false
    event.preventDefault()
    travel(redo || event.shiftKey)
    return true
  }

  return {
    changes, cursor, truncated: timeline.truncated,
    canUndo: cursor > 0, canRedo: cursor < changes.length,
    edit, jump, travel, shortcut, reset, erase, deletion, undoDeletion, setDeletion,
  }
}

type HistoryProps = { history: ReturnType<typeof useHistory>; disabled: boolean }

export function DeletionToast({ history, disabled }: HistoryProps) {
  const { t, number } = useI18n()
  const { deletion, undoDeletion, setDeletion } = history
  const [seconds, setSeconds] = useState(8)
  useEffect(() => {
    if (!deletion) return
    const expires = deletion.expires
    function tick() {
      const remaining = Math.ceil((expires - Date.now()) / 1000)
      if (remaining > 0) setSeconds(remaining)
      else setDeletion(undefined)
    }
    tick()
    const timer = setInterval(tick, 250)
    return () => clearInterval(timer)
  }, [deletion, setDeletion])
  if (!deletion) return null

  function restoreFocus(element: HTMLElement) {
    const root = element.closest('.fb-root')
    requestAnimationFrame(() => {
      const selected = root?.querySelector<HTMLButtonElement>('.fb-cell[data-selected="true"] > button')
      const fallback = root?.querySelector<HTMLButtonElement>('.fb-top [aria-pressed=true]')
      ;(selected ?? fallback)?.focus()
    })
  }

  return <div className="fb-deletion-toast" onKeyDown={e => {
    if (e.key === 'Delete') e.stopPropagation()
    if (e.key === 'Escape') {
      restoreFocus(e.currentTarget)
      setDeletion(undefined)
    }
  }}>
    <span role="timer" aria-label={t('Seconds remaining')}>{number(seconds)}</span>
    <span role="status">{t('Removed field')} <bdi>{labelOf(deletion.place.field)}</bdi></span>
    <Button size="sm" disabled={disabled} onClick={event => {
      restoreFocus(event.currentTarget)
      undoDeletion()
    }} aria-label={t('Undo deletion')}>{t('Undo')}</Button>
    <IconButton title={t('Dismiss')} onClick={event => {
      restoreFocus(event.currentTarget)
      setDeletion(undefined)
    }}><X /></IconButton>
  </div>
}

export function HistoryButton({ history, disabled }: HistoryProps) {
  const { t, number, dir } = useI18n()
  const { changes, cursor, truncated, jump } = history
  return <DropdownMenu dir={dir}>
    <DropdownMenuTrigger asChild>
      <Button title={t('History')} aria-label={t('History')} variant="ghost" size="icon" disabled={disabled}>
        <History />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent className="fb-history" aria-label={t('History')}>
      <div className="fb-history-head">{t('History')}</div>
      {Array.from({ length: changes.length + 1 }, (_, i) => {
        const index = changes.length - i
        const change = changes[index - 1]
        const title = change ? t(change.action) : t(truncated ? 'Earlier state' : 'Initial state')
        return <DropdownMenuItem key={index} aria-current={index === cursor} onSelect={() => jump(index)}
          data-future={index > cursor} textValue={title}>
          <span className="fb-history-index">{number(index)}</span>
          <span className="fb-history-description">
            {title}
            {change?.label && <bdi>{change.label}</bdi>}
          </span>
          {index === cursor && <Check aria-hidden="true" />}
        </DropdownMenuItem>
      })}
    </DropdownMenuContent>
  </DropdownMenu>
}
