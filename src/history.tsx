"use client"

import { useState, type KeyboardEvent } from 'react'
import { Check, History } from 'lucide-react'
import { useI18n } from './i18n.js'
import { labelOf, placements, type Schema } from './schema.js'
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './ui.js'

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
  const { changes, cursor } = timeline

  function edit(next: Schema, focus = id, group?: string, action?: Action) {
    if (schema === next) return
    const after = { schema: next, id: focus }
    setTimeline(record(timeline, { schema, id }, after, group, action))
    publish(after)
  }

  function jump(index: number) {
    if (index === cursor || index < 0 || index > changes.length) return
    const snapshot = index < cursor ? changes[index].before : changes[index - 1].after
    setTimeline({ ...timeline, cursor: index })
    publish(snapshot)
  }

  const travel = (redo: boolean) => jump(cursor + (redo ? 1 : -1))

  function shortcut(event: KeyboardEvent, disabled: boolean) {
    if (disabled || event.defaultPrevented || event.nativeEvent.isComposing || event.altKey || !(event.metaKey || event.ctrlKey)) return false
    const key = event.key.toLowerCase()
    const redo = key === 'y' || event.code === 'KeyY'
    if (!redo && key !== 'z' && event.code !== 'KeyZ') return false
    const target = event.target as HTMLElement
    if (target.closest('dialog, [role=menu], [contenteditable=true], .fb-search, .fb-code, .fb-renderer, .fb-deletion-toast')) return false
    event.preventDefault()
    travel(redo || event.shiftKey)
    return true
  }

  return {
    changes, cursor, truncated: timeline.truncated,
    canUndo: cursor > 0, canRedo: cursor < changes.length,
    edit, jump, travel, shortcut, reset: () => setTimeline(empty),
  }
}

type HistoryProps = { history: ReturnType<typeof useHistory>; disabled: boolean }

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
