import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Check, ChevronDown, X } from 'lucide-react'
import { Button, Input, Select } from './ui.js'
import { useI18n } from './i18n.js'
import { combineLabel, markStyle, VisualStyle } from './VisualStyle.js'
import { declarations, inlineStyle } from './styleLibrary.js'
import type { Field, Patch } from './schema.js'

const Editor = lazy(() => import('./CssEditor.js'))
export function CssInput(props: { label: string; value: string; change: (text: string) => void; inline?: boolean }) {
  return <Suspense fallback={<p>{props.label}…</p>}><Editor {...props} /></Suspense>
}

export function ClassInput({ classes, value, change }: {
  classes: string[]; value: string; change: (value: string) => void
}) {
  const { t } = useI18n()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, toggle] = useState(false)
  const [active, highlight] = useState(0)
  const tokens = value.split(/\s+/).filter(Boolean)
  const names = classes.filter(s => !tokens.includes(s) && s.toLowerCase().includes(query.trim().toLowerCase())).slice(0, 60)
  const visible = open && names.length > 0
  function add(name: string) {
    const next = [...new Set([...tokens, ...name.split(/\s+/).filter(Boolean)])].join(' ')
    if (next !== value) change(next)
    setQuery(''); highlight(0); toggle(false)
  }
  function remove(name: string) {
    change(tokens.filter(s => s !== name).join(' '))
  }
  return <div className="fb-control">
    <label htmlFor={id}>{t('CSS classes')}</label>
    {tokens.length > 0 && <div className="fb-class-tokens" dir="ltr">
      {tokens.map(name => <button type="button" key={name} aria-label={t('Remove {label}', { label: name })}
        onClick={() => remove(name)}>{name}<X size={12} /></button>)}
    </div>}
    <Input id={id} ref={input} role="combobox" dir="ltr" autoComplete="off" aria-controls={id+'-list'}
      aria-expanded={visible} aria-autocomplete="list" aria-activedescendant={visible ? id+'-'+active : undefined}
      value={query} placeholder={t('Find or type a class…')}
      onFocus={() => toggle(true)} onClick={() => toggle(true)}
      onBlur={() => add(query)}
      onChange={e => { setQuery(e.target.value); highlight(0); toggle(true) }}
      onKeyDown={e => {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setQuery(''); toggle(false) }
        if (e.key === 'Backspace' && !query && tokens.length) remove(tokens[tokens.length - 1])
        if (visible && ['ArrowDown','ArrowUp'].includes(e.key)) {
          e.preventDefault()
          const next = (active + (e.key === 'ArrowDown' ? 1 : -1) + names.length) % names.length
          highlight(next)
          document.getElementById(id+'-'+next)?.scrollIntoView({ block: 'nearest' })
        }
        if (e.key === 'Enter' || (e.key === 'Tab' && visible && query) || e.key === ' ') {
          e.preventDefault()
          add(visible && e.key !== ' ' ? names[active] ?? query : query)
        }
      }} />
    {visible && <div id={id+'-list'} role="listbox" className="fb-class-options" dir="ltr">
      {names.map((name, i) => <button key={name} id={id+'-'+i} type="button" role="option" tabIndex={-1}
        aria-selected={i === active} onMouseDown={e => e.preventDefault()} onClick={() => { add(name); input.current?.focus() }}>.{name}</button>)}
    </div>}
  </div>
}

const targets = {
  control: ['Field', 'className', 'styles'],
  label: ['Label', 'labelClassName', 'labelStyles'],
  required: ['Required mark', 'required', 'labelStyles'],
  description: ['Help text', 'descriptionClassName', 'descriptionStyles'],
  container: ['Wrapper', 'containerClassName', 'containerStyles'],
  error: ['Validation error', 'errorClassName', 'errorStyles'],
  legend: ['Legend', 'legendClassName', 'legendStyles'],
  inner: ['Option content', 'innerItemsClassName', 'innerItemsStyles'],
  items: ['Items', 'itemsClassName', 'itemsStyles'],
} as const

export type Target = keyof typeof targets
export function Appearance({ field, classes, apply, preview, initialTarget, expanded = false }: {
  field: Field; classes: string[]; apply: (patch: Patch) => void; expanded?: boolean; preview?: (target: Target) => void; initialTarget?: Target
}) {
  const { t } = useI18n()
  const [visible, show] = useState(expanded)
  const [target, select] = useState<Target>(initialTarget ?? 'control')
  const keys: Target[] = ['control']
  if (field.type === 'radio') keys.push('inner')
  if (field.type === 'group') keys.push('legend')
  if (!['group','container','button','content','spacer'].includes(field.type)) keys.push('label','required','description','container','error')
  if (['radio','checkbox','gridview','container'].includes(field.type)) keys.push('items')
  const [, classKey, styleKey] = targets[target]
  const props = field as unknown as Patch
  const isMark = target === 'required'
  const { text, mark } = useMemo(() => markStyle(field.labelStyles), [field.labelStyles])
  const styles = useMemo(() => isMark ? mark : target === 'label' ? text : target === 'control' && field.style ? { ...field.styles, ...field.style } :
    props[styleKey] as CSSProperties | undefined, [target, field, styleKey, mark, text, isMark])
  const source = declarations(styles)
  const [draft, setDraft] = useState(source)
  const [error, report] = useState('')
  useEffect(() => { setDraft(source); report('') }, [source, target])
  const dirty = source !== draft
  function saveStyle(value: CSSProperties) {
    const next = isMark ? combineLabel(text, value) : target === 'label' ? combineLabel(value, mark) : value
    apply({ [styleKey]: Object.keys(next).length ? next : undefined, ...(target === 'control' ? { style: undefined } : {}) })
  }
  function commit() {
    try {
      const parsed = inlineStyle(draft, styles)
      saveStyle(parsed)
      setDraft(declarations(parsed)); report('')
    } catch (e) { report(e instanceof Error ? t(e.message) : t('Invalid CSS')) }
  }
  return <>
    <label className="fb-control">{t('Style target')}
      <Select value={target} disabled={dirty} onChange={e => select(e.target.value as Target)}>
        {keys.map(key => <option key={key} value={key}>{t(targets[key][0])}</option>)}
      </Select>
    </label>
    <ClassInput key={target} classes={classes} value={String((isMark ? field.classNames?.required : props[classKey]) ?? '')}
      change={value => apply(isMark ? { classNames: { ...field.classNames, required: value || undefined } } : { [classKey]: value || undefined })} />
    {preview && <Button variant="outline" size="sm" disabled={dirty} onClick={() => preview(target)}>{t('Edit with preview')}</Button>}
    <VisualStyle key={'style-' + target} styles={styles} disabled={dirty} mark={isMark} change={saveStyle} />
    {!isMark && <details className="fb-declarations" open={visible} onToggle={e => show(e.currentTarget.open)}>
      <summary>{t('Inline CSS')}<ChevronDown size={16} /></summary>
      <p>{t('Enter declarations, for example color: navy;')}</p>
      {visible && <CssInput inline key={target} label={t('CSS declarations')} value={draft} change={v => { setDraft(v); report('') }} />}
      {error && <p role="alert">{error}</p>}
      <div className="fb-file-actions">
        <Button variant="outline" size="sm" disabled={!dirty} onClick={() => { setDraft(source); report('') }}>{t('Discard edits')}</Button>
        <Button size="sm" disabled={!dirty} onClick={commit}><Check />{t('Apply CSS')}</Button>
      </div>
    </details>}
  </>
}
