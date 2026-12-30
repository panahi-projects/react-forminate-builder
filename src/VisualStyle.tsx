import { useEffect, useState, type CSSProperties } from 'react'
import { ChevronDown } from 'lucide-react'
import { useI18n } from './i18n.js'
import { Input, Select } from './ui.js'
import { inlineStyle } from './styleLibrary.js'

const visual = {
  backgroundColor: 'Background', borderColor: 'Border color', borderRadius: 'Corner radius',
  color: 'Color', fontSize: 'Font size', fontWeight: 'Font weight', textAlign: 'Alignment',
  padding: 'Padding', margin: 'Margin', position: 'Position',
  top: 'Top', right: 'Right', bottom: 'Bottom', left: 'Left',
}
type Key = keyof typeof visual
const cssKey = (key: Key) => key.replace(/[A-Z]/g, c => '-' + c.toLowerCase())
const markPrefix = '--fb-mark-'

export function markStyle(label: CSSProperties = {}) {
  const text = { ...label }
  const mark: CSSProperties = {}
  for (const key of Object.keys(visual) as Key[]) {
    const name = markPrefix + cssKey(key)
    if (Object.hasOwn(text, name)) {
      Object.assign(mark, { [key]: Reflect.get(text, name) })
      Reflect.deleteProperty(text, name)
    }
  }
  return { text, mark }
}

export function combineLabel(text: CSSProperties, mark: CSSProperties) {
  const result = { ...text }
  for (const key of Object.keys(visual) as Key[]) {
    if (mark[key] != null) Object.assign(result, { [markPrefix + cssKey(key)]: mark[key] })
  }
  return result
}

function ValueInput({ property, value, change }: { property: Key; value: string; change: (value: string) => void }) {
  const { t } = useI18n()
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  const color = property === 'color' || property.endsWith('Color')
  const name = cssKey(property)
  function save() {
    const trimmed = draft.trim()
    const next = !color && /^-?(?:\d+\.?\d*|\.\d+)$/.test(trimmed) ? trimmed + 'px' : trimmed
    if (next) {
      try {
        if (!CSS.supports(name, next) || Object.keys(inlineStyle(name + ': ' + next)).length !== 1) throw Error()
      } catch {
        setDraft(value)
        return
      }
    }
    setDraft(next)
    if (value !== next) change(next)
  }
  return <div className="fb-control">
    <span>{t(visual[property])}</span>
    <div className="fb-style-value" dir="ltr">
      {color && <input type="color" aria-label={t('Pick color') + ' · ' + t(visual[property])} value={/^#[a-f\d]{6}$/i.test(value) ? value : '#000000'}
        onChange={e => change(e.target.value)} />}
      <Input dir="ltr" aria-label={t(visual[property])} value={draft} placeholder={color ? t('Default') : 'px'}
        onChange={e => setDraft(e.target.value)} onBlur={save}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() }
          if (e.key === 'Escape') setDraft(value)
        }} />
    </div>
  </div>
}

export function canvasStyle(styles?: CSSProperties) {
  if (!styles) return
  return Object.fromEntries(Object.entries(styles).filter(([key, value]) =>
    Object.hasOwn(visual, key) && (key !== 'position' || ['static','relative','absolute'].includes(String(value)))))
}

export function VisualStyle({ styles = {}, change, disabled, mark, open = true }: {
  styles?: CSSProperties; change: (next: CSSProperties) => void; disabled?: boolean; mark?: boolean; open?: boolean
}) {
  const { t } = useI18n()
  function set(key: Key, value: string) {
    const next = { ...styles }
    if (value) Object.assign(next, { [key]: value })
    else delete next[key]
    change(next)
  }
  function input(key: Key) {
    return <ValueInput key={key} property={key} value={String(styles[key] ?? '')} change={v => set(key, v)} />
  }
  function select(key: Key, options: string[]) {
    const value = String(styles[key] ?? '')
    return <label className="fb-control">{t(visual[key])}
      <Select value={value} onChange={e => set(key, e.target.value)}>
        <option value="">{t('Default')}</option>
        {value && !options.includes(value) && <option value={value}>{value}</option>}
        {options.map(o => <option key={o} value={o}>{t(o)}</option>)}
      </Select>
    </label>
  }
  return <details className="fb-declarations" open={open}>
    <summary>{t('Visual styles')}<ChevronDown size={16} /></summary>
    <fieldset disabled={disabled} className="fb-visual">
      {input('color')}{input('fontSize')}
      {select('fontWeight', ['300','400','500','600','700','800'])}
      {!mark && select('textAlign', ['start','center','end','justify'])}
      {input('backgroundColor')}{input('borderRadius')}
      {!mark && input('borderColor')}
      {input('padding')}{input('margin')}
      {select('position', ['static','relative','absolute','sticky'])}
      {styles.position && styles.position !== 'static' && <div className="fb-offsets">
        {input('top')}{input('right')}{input('bottom')}{input('left')}
      </div>}
    </fieldset>
    <p>{t('Enter pixels or CSS units. Clear a value to reset it.')}</p>
  </details>
}
