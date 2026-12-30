import { useId, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import type { Field, Patch, Schema } from './schema.js'
import { Button, IconButton, Input, Section, Select, Switch } from './ui.js'
import { useI18n } from './i18n.js'

type Events = NonNullable<Field['events']>
type EventKey = keyof Events
export type FieldActions = Readonly<Record<string, Events>>
const common: EventKey[] = ['onCustomChange', 'onCustomFocus', 'onCustomBlur', 'onCustomClick',
  'onCustomKeyDown', 'onCustomKeyUp', 'onCustomMouseDown', 'onCustomMouseEnter', 'onCustomMouseLeave', 'onCustomContextMenu']

function eventKeys(type: string): EventKey[] {
  if (type === 'file') return ['onCustomUpload', 'onCustomRemove', ...common.slice(1)]
  if (type === 'multiSelect') return ['onCustomSearch', 'onCustomChangeItems', 'onCustomAddItems', 'onCustomRemoveItems', ...common]
  if (type === 'button') return common.slice(1)
  return common
}

function bindings(field: Field) {
  const saved = field.meta?.builderActions
  return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved as Partial<Record<EventKey, string>> : {}
}

export function bindActions(schema: Schema, actions?: FieldActions): Schema {
  if (!actions) return schema
  const registered = actions
  function bind(field: Field): Field {
    const next = field.fields ? { ...field, fields: field.fields.map(bind) } : field
    const selected = bindings(field)
    let events = field.events
    for (const key of eventKeys(field.type)) {
      const id = selected[key]
      if (typeof id !== 'string' || !Object.hasOwn(registered, id)) continue
      const handler = registered[id]?.[key]
      if (typeof handler === 'function') events = { ...events, [key]: handler }
    }
    return events === field.events ? next : { ...next, events }
  }
  return { ...schema, fields: schema.fields.map(bind) }
}

type Props = { field: Field; apply: (patch: Patch) => void }
export function EventSettings({ field, apply, actions = {} }: Props & { actions?: FieldActions }) {
  const { t } = useI18n()
  const saved = bindings(field)
  const keys = eventKeys(field.type)
  const [event, setEvent] = useState<EventKey>(keys[0])
  const options = (key: EventKey) => Object.keys(actions).filter(id => typeof actions[id][key] === 'function')
  const active = keys.filter(key => typeof saved[key] === 'string')
  const available = keys.filter(key => options(key).length > 0 && !active.includes(key))
  const current = available.includes(event) ? event : available[0]
  function set(key: EventKey, action: string) {
    const next = { ...saved }
    if (action) next[key] = action
    else delete next[key]
    apply({ meta: { ...field.meta, builderActions: Object.keys(next).length ? next : undefined } })
  }
  return <Section title="Events" count={active.length}>
    {active.map(key => <div className="fb-mini" key={key}>
      <div className="fb-line"><bdi>{key}</bdi><IconButton title={t('Remove action')} onClick={() => set(key, '')}><Trash2 /></IconButton></div>
      <Select aria-label={key} dir="ltr" value={saved[key]} onChange={e => set(key, e.target.value)}>
        {!options(key).includes(saved[key]!) && <option disabled value={saved[key]}>{t('Unavailable')} · {saved[key]}</option>}
        {options(key).map(id => <option key={id}>{id}</option>)}
      </Select>
    </div>)}
    {current ? <>
      <label className="fb-control">{t('Event')}
        <Select dir="ltr" value={current} onChange={e => setEvent(e.target.value as EventKey)}>
          {available.map(key => <option key={key}>{key}</option>)}
        </Select>
      </label>
      <label className="fb-control">{t('Action')}
        <Select dir="ltr" value="" onChange={e => set(current, e.target.value)}>
          <option value="" disabled>{t('Choose a function')}</option>
          {options(current).map(id => <option key={id}>{id}</option>)}
        </Select>
      </label>
    </> : !active.length && <p>{t('Register fieldActions in the host application to connect functions.')}</p>}
    <p>{t('Only function names are saved. Register the same actions on the renderer.')}</p>
  </Section>
}

const general = ['title', 'lang', 'dir', 'tabIndex', 'accessKey', 'aria-label', 'aria-describedby', 'aria-labelledby', 'aria-live']
const flags = ['readOnly', 'spellCheck']
const numbers = ['tabIndex', 'minLength', 'maxLength', 'cols']
function attributes(type: string) {
  const names = [...general]
  if (!['file','button'].includes(type)) names.push('autoComplete')
  if (['text','email','url','tel','search','password','textarea','number'].includes(type)) {
    names.push('inputMode', 'enterKeyHint', 'readOnly', 'spellCheck', 'autoCapitalize', 'autoCorrect')
    if (type !== 'number') names.push('minLength','maxLength')
  }
  if (type === 'date' || type === 'number') names.push('min', 'max', 'step')
  if (type === 'textarea') names.push('wrap', 'cols')
  if (type === 'file') names.push('capture')
  return names
}

export function Attributes({ field, apply }: Props) {
  const { t } = useI18n()
  const [name, setName] = useState('')
  const known = attributes(field.type)
  const allowed = (key: string) => known.includes(key) || /^(data|aria)-[a-z][a-z0-9-]*$/.test(key)
  const entries = Object.entries(field).filter(([key, value]) => allowed(key) && value != null)
  const list = useId()
  const valid = allowed(name) && !entries.some(([key]) => key === name)
  return <Section title="HTML attributes" count={entries.length}>
    {entries.map(([key, value]) => <div key={key} className="fb-mini">
      <div className="fb-line"><bdi>{key}</bdi>
        <IconButton title={t('Remove {label}', { label: key })} onClick={() => apply({ [key]: undefined })}><Trash2 /></IconButton>
      </div>
      {flags.includes(key) ? <Switch aria-label={key} checked={!!value} onCheckedChange={v => apply({ [key]: v })} /> :
        <Input dir="ltr" aria-label={key} type={numbers.includes(key) ? 'number' : 'text'} value={String(value)}
          onChange={e => apply({ [key]: numbers.includes(key) && e.target.value ? +e.target.value : e.target.value })} />}
    </div>)}
    <label className="fb-control">{t('Attribute name')}
      <Input dir="ltr" list={list} value={name} placeholder="autoComplete, data-*, aria-*" onChange={e => setName(e.target.value.trim())} />
    </label>
    <datalist id={list}>{known.filter(key => !entries.some(([k]) => k === key)).map(key => <option key={key}>{key}</option>)}</datalist>
    {name && !valid && <p>{t('Choose an unused attribute or a data-* or aria-* name.')}</p>}
    <Button variant="outline" size="sm" disabled={!valid} onClick={() => {
      apply({ [name]: flags.includes(name) ? true : numbers.includes(name) ? 0 : '' })
      setName('')
    }}><Plus />{t('Add attribute')}</Button>
  </Section>
}
