import { useState } from 'react'
import { ArrowDown, ArrowUp, CircleHelp, CodeXml, Copy, Plus, Trash2, X } from 'lucide-react'
import type { Condition, FormOptions, SingleCondition, ValidationRule } from 'react-forminate'
import { choices, inputs, makeField, toolFor, type Tool } from './catalog.js'
import { changeColumns, clamp, columnsOf, isParent, nestedColumns, placements, renameField, resize, resizeGrid, resizeWidth,
  setOptions, update, validId, type Field, type Patch, type Placement, type Schema } from './schema.js'
import { Button, IconButton, Input, Section, Select, Switch, Textarea } from './ui.js'
import { useI18n } from './i18n.js'
import { Attributes, EventSettings, type FieldActions } from './FieldBehavior.js'

import { VisualStyle } from './VisualStyle.js'
import { Appearance, type Target } from './Appearance.js'

type Edit = (schema: Schema, id?: string | null, group?: string) => void
type Apply = (patch: Patch) => void
const str = (v: unknown) => typeof v === 'string' || typeof v === 'number' ? String(v) : ''
const prop = (f: object, key: string) => (f as Patch)[key]

function TextBox({ label, value, change, hint, multi, number, min, max }: {
  label: string; value: unknown; change: (v: string) => void; hint?: string; multi?: boolean; number?: boolean; min?: number; max?: number
}) {
  const { t } = useI18n()
  const technical = ['Form ID', 'Endpoint', 'Result path', 'API base URL', 'Depends on (field IDs)', 'Accepted types', 'Pattern', 'Special chars pattern']
  const props = {
    value: str(value),
    dir: number || technical.includes(label) || hint === 'YYYY-MM-DD' ? 'ltr' : 'auto',
    placeholder: hint && t(hint),
    onChange: (e: { target: { value: string } }) => change(e.target.value),
  }
  return <label className="fb-control">{t(label)}
    {multi ? <Textarea rows={2} {...props} /> : <Input type={number ? 'number' : 'text'} min={min} max={max} {...props} />}
  </label>
}

function Pick({ label, value, options, change }: {
  label: string; value: unknown; options: string[]; change: (v: string) => void
}) {
  const { t, number } = useI18n()
  function optionText(option: string) {
    if (!option) return t('None')
    if (label === 'Field' || label === 'Match field') return option
    if (label === 'Columns') return number(Number(option))
    return t(option.replaceAll('_', ' '))
  }
  return <label className="fb-control">{t(label)}
    <Select value={str(value)} onChange={e => change(e.target.value)}>
      {options.map(o => <option dir="auto" key={o} value={o}>{optionText(o)}</option>)}
    </Select>
  </label>
}

function Toggle({ label, value, change }: { label: string; value: unknown; change: (v: boolean) => void }) {
  const { t } = useI18n()
  const conditional = value != null && typeof value === 'object'
  return <label className="fb-line">{t(label)}
    {conditional ? <span className="fb-badge">{t('Conditional')}</span> : <Switch checked={!!value} onCheckedChange={change} />}
  </label>
}

function IdBox({ id, used, change }: { id: string; used: string[]; change: (id: string) => void }) {
  const { t } = useI18n()
  const [draft, setDraft] = useState(id)
  const error = !validId(draft) || used.includes(draft)
  return <label className="fb-control"><span>{t('Field ID')} <CircleHelp size={13} aria-label={t('Unique key in submitted values')} /></span>
    <Input dir="ltr" value={draft} aria-invalid={error} onChange={e => setDraft(e.target.value)}
      onBlur={() => { if (!error && draft !== id) change(draft) }}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur() }} />
    {error && <span role="alert">{t('Use a unique, nonempty ID.')}</span>}
  </label>
}

const operators = ['equals', 'not_equals', 'greater_than', 'greater_than_or_equal', 'less_than', 'less_than_or_equal', 'contains', 'not_contains', 'in', 'not_in']
const newRule = (ids: string[]): SingleCondition => ({ condition: 'equals', dependsOn: ids[0], value: '' })

function ConditionBox({ label, value, change, ids, fallback = false }: {
  label: string; value: unknown; change: (v: boolean | Condition) => void; ids: string[]; fallback?: boolean
}) {
  const { t } = useI18n()
  const condition = value && typeof value === 'object' ? value as Condition : null
  return <div className="fb-mini">
    <div className="fb-line">{t(label)}
      {condition ? <IconButton title={t('Remove {label}', { label: t(label) })} onClick={() => change(fallback)}><X /></IconButton> :
        <Button size="xs" variant="outline" disabled={!ids.length} onClick={() => change(newRule(ids))}><Plus /> {t('Add')}</Button>}
    </div>
    {condition && <ConditionNode node={condition} ids={ids} change={change} />}
  </div>
}

function ConditionNode({ node, ids, change, remove }: {
  node: Condition; ids: string[]; change: (value: Condition) => void; remove?: () => void
}) {
  const { t } = useI18n()
  const inverse = 'not' in node
  const rule = inverse ? node.not : node
  const children = 'and' in rule ? rule.and : 'or' in rule ? rule.or : undefined
  const set = (value: Condition) => change(inverse ? { not: value } : value)
  const group = (items: Condition[]) => set('or' in rule ? { or: items } : { and: items })
  const editable = 'condition' in rule && !Array.isArray(rule.dependsOn) &&
    (typeof rule.value !== 'object' || Array.isArray(rule.value))
  return <div className="fb-rule">
    <div className="fb-line">
      <Button size="xs" variant={inverse ? 'default' : 'outline'} aria-pressed={inverse}
        onClick={() => change(inverse ? rule : { not: rule })}>{t('Negate')}</Button>
      {remove && <IconButton title={t('Remove condition')} onClick={remove}><Trash2 /></IconButton>}
    </div>
    {children ? <>
      <div className="fb-tabs">
        <Button size="xs" variant="ghost" aria-pressed={'and' in rule} onClick={() => set({ and: children })}>{t('Match all')}</Button>
        <Button size="xs" variant="ghost" aria-pressed={'or' in rule} onClick={() => set({ or: children })}>{t('Match any')}</Button>
      </div>
      {children.map((child, i) => <ConditionNode key={i} ids={ids} node={child}
        change={next => group(children.map((c, j) => i === j ? next : c))}
        remove={children.length > 1 ? () => {
          const rest = children.filter((_, j) => i !== j)
          if (rest.length === 1) set(rest[0])
          else group(rest)
        } : undefined} />)}
    </> : editable ? <SingleRule condition={rule} ids={ids} change={set} /> : <p>{t('Edit this expression in Code.')}</p>}
    {(children || !remove) && <div className="fb-rule-actions">
      <Button variant="outline" size="xs" disabled={!ids.length} onClick={() => children
        ? group([...children, newRule(ids)]) : change({ and: [node, newRule(ids)] })}><Plus />{t('Add condition')}</Button>
      {children && <Button variant="ghost" size="xs" disabled={!ids.length}
        onClick={() => group([...children, { or: [newRule(ids), newRule(ids)] }])}>{t('Add group')}</Button>}
    </div>}
  </div>
}

function SingleRule({ condition, ids, change }: {
  condition: SingleCondition; ids: string[]; change: (rule: SingleCondition) => void
}) {
  return <>
      <Pick label="Field" options={ids} value={condition.dependsOn} change={dependsOn => change({ ...condition, dependsOn })} />
      <Pick label="Comparison" options={operators} value={condition.condition}
        change={op => change({ ...condition, condition: op as SingleCondition['condition'],
          value: ['in', 'not_in'].includes(op) ? [str(condition.value)] : str(condition.value) })} />
      {Array.isArray(condition.value) ?
        <TextBox label="Values (comma separated)" value={condition.value.join(',')}
          change={v => change({ ...condition, value: v.split(',').map(s => s.trim()) })} /> :
        <>
          <Pick label="Value type" value={typeof condition.value} options={['string', 'number', 'boolean']}
            change={t => change({ ...condition, value: t === 'boolean' ? true : t === 'number' ? 0 : '' })} />
          {typeof condition.value === 'boolean' ?
            <Toggle label="Value" value={condition.value} change={v => change({ ...condition, value: v })} /> :
            <TextBox label="Value" number={typeof condition.value === 'number'} value={condition.value}
              change={v => change({ ...condition, value: typeof condition.value === 'number' ? Number(v) : v })} />}
        </>}
  </>
}

const ruleFields: Record<string, string[]> = {
  required: [], email: [], length: ['minLength', 'maxLength'], number: ['min', 'max'], date: ['minDate', 'maxDate'],
  pattern: ['pattern'], equalTo: ['equalTo'], array: ['minItems', 'maxItems'], file: ['maxSizeMB', 'minFiles', 'fileTypes'],
  url: ['requireHttps', 'requireAbsolute', 'allowRelative'],
  password: ['requireUpperCase', 'requireLowerCase', 'requireNumber', 'requireSpecialChar', 'specialCharsPattern'],
}
const humanize = (key: string) => key === 'maxSizeMB' ? 'Maximum size (MB)'
  : key[0].toUpperCase() + key.slice(1).replace(/[A-Z]/g, c => ' ' + c.toLowerCase())
const numeric = (v: string) => v === '' ? undefined : Number(v)

function Validation({ field, apply, ids }: { field: Field; apply: Apply; ids: string[] }) {
  const { t } = useI18n()
  const rules = Array.isArray(field.validation) ? field.validation : []
  return <Section title="Validation" count={rules.length}>
    {!!field.required && <TextBox label="Required message" value={field.requiredMessage}
      change={v => apply({ requiredMessage: v })} hint="This field is required" />}
    {rules.map((rule, i) => {
      const type = rule.type || Object.keys(ruleFields).find(k => ruleFields[k].some(p => p in rule)) || 'custom'
      const replace = (r: ValidationRule) => apply({ validation: rules.map((old, j) => i === j ? r : old) })
      const patch = (p: Patch) => replace({ ...rule, ...p })
      return <div key={i} className="fb-mini">
        <div className="fb-line">
          <Select aria-label={t('Rule')} value={type} onChange={e => replace({ type: e.target.value })}>
            {!(type in ruleFields) && <option>{type}</option>}
            {Object.keys(ruleFields).map(key => <option key={key} value={key}>{t(humanize(key))}</option>)}
          </Select>
          <IconButton title={t('Remove rule')} onClick={() => apply({ validation: rules.filter((_, j) => i !== j) })}><X /></IconButton>
        </div>
        {(Object.hasOwn(ruleFields, type) ? ruleFields[type] : []).map(key => {
          const v = prop(rule, key), label = humanize(key)
          if (key === 'equalTo') return <Pick key={key} label="Match field" value={v} options={['', ...ids.map(id => '{{' + id + '}}')]} change={s => patch({ [key]: s })} />
          if (/^(allow|require)/.test(key)) return <Toggle key={key} label={label} value={v} change={b => patch({ [key]: b })} />
          const number = /^(min|max)/.test(key) && !key.endsWith('Date')
          return <TextBox key={key} number={number} label={label} value={Array.isArray(v) ? v.join(',') : v}
            hint={key.endsWith('Date') ? 'YYYY-MM-DD' : ''} change={s => patch({ [key]: number ? numeric(s) : key === 'fileTypes' ? s.split(',') : s })} />
        })}
        <TextBox label="Error message" value={rule.message} hint="Default message" change={message => patch({ message })} />
      </div>
    })}
    <Button variant="outline" size="sm" onClick={() => apply({ validation: [...rules, { type: 'length', minLength: 1 }] })}><Plus /> {t('Add rule')}</Button>
  </Section>
}

function ChoiceSettings({ field, apply }: { field: Field; apply: Apply }) {
  const { t } = useI18n()
  const options = ('options' in field && Array.isArray(field.options)) ? field.options : []
  const multiple = field.type === 'multiSelect'
  return <Section title="Options" open>
    {options.map((option, i) => {
      const pair = typeof option === 'object'
      const edit = (value: typeof option) => apply({ options: options.map((o, j) => j === i ? value : o) })
      return <div className="fb-line" key={i}>
        <Input dir="auto" aria-label={t('Option {number}', { number: i + 1 })} value={pair ? option.label : option}
          onChange={e => edit(pair ? { ...option, label: e.target.value } : e.target.value)} />
        {pair && <Input dir="auto" aria-label={t('Option value {number}', { number: i + 1 })} value={option.value} onChange={e => edit({ ...option, value: e.target.value })} />}
        <IconButton title={t('Remove option')} onClick={() => apply({ options: options.length === 1 && field.type === 'checkbox' ? undefined : options.filter((_, j) => i !== j) })}><X /></IconButton>
      </div>
    })}
    <Button size="sm" variant="outline" onClick={() => apply({ options: [...options, t('Option {number}', { number: options.length + 1 })] })}><Plus /> {t('Add option')}</Button>
    {['radio', 'checkbox'].includes(field.type) && <Pick label="Arrangement" options={['inline', 'column']} value={prop(field, 'layout') ?? 'inline'} change={layout => apply({ layout })} />}
    {multiple && <>
      <Toggle label="Clear all" value={prop(field, 'showClearAll') ?? true} change={showClearAll => apply({ showClearAll })} />
      <TextBox label="Search delay (ms)" value={prop(field, 'debounceSearch')} number change={s => apply({ debounceSearch: numeric(s) })} />
    </>}
  </Section>
}

function ApiOptions({ field, apply }: { field: Field; apply: Apply }) {
  const { t } = useI18n()
  const data = 'dynamicOptions' in field ? field.dynamicOptions : undefined
  const patch = (p: Patch) => apply({ dynamicOptions: { ...data, ...p } })
  return <Section title="API options" count={data ? 1 : 0}>
    <TextBox label="Endpoint" value={data?.endpoint} hint="/api/options" change={endpoint => endpoint ? patch({ ...(!data && { fetchOnInit: true }), endpoint }) : apply({ dynamicOptions: undefined })} />
    {data && <>
      <Pick label="Method" value={data.method ?? 'GET'} options={['GET', 'POST', 'PUT', 'PATCH', 'DELETE']} change={method => patch({ method })} />
      <TextBox label="Result path" value={data.resultPath} change={resultPath => patch({ resultPath })} />
      <TextBox label="Depends on (field IDs)" value={Array.isArray(data.dependsOn) ? data.dependsOn.join(',') : data.dependsOn}
        change={s => patch({ dependsOn: s ? s.split(',').map(id => id.trim()) : undefined })} />
      <TextBox label="Cache time (ms)" number value={data.cacheTime} change={s => patch({ cacheTime: numeric(s) })} />
      <Toggle label="Fetch on load" value={data.fetchOnInit} change={fetchOnInit => patch({ fetchOnInit })} />
      <Toggle label="Force refresh" value={data.forceRefresh} change={forceRefresh => patch({ forceRefresh })} />
      {field.type === 'gridview' && <>
        <TextBox label="Items per page" number min={1} value={data.pagination?.limit}
          change={s => patch({ pagination: { ...data.pagination, limit: numeric(s) } })} />
        <TextBox label="Last page" number min={1} value={data.pagination?.maxPage}
          change={s => patch({ pagination: { ...data.pagination, maxPage: numeric(s) } })} />
      </>}
      <p>{t('Set parameters and status messages in Code. Keep secrets on your server.')}</p>
    </>}
  </Section>
}

interface InspectorProps {
  previewStyle: (target: Target) => void
  classes: string[]
  fieldActions?: FieldActions
  schema: Schema
  selected?: Placement
  tools: Tool[]
  edit: Edit
  move: (by: number) => void
  copy: () => void
  erase: () => void
  code: () => void
}

export function Inspector({ schema, selected, tools, edit, move, copy, erase, code, fieldActions, classes, previewStyle }: InspectorProps) {
  const { t, number } = useI18n()
  if (!selected) return <FormSettings schema={schema} edit={edit} code={code} />
  const { field, columns, parent, index, count } = selected
  const { fieldId: id, type } = field
  const otherIds = placements(schema).map(p => p.field.fieldId).filter(k => k !== id)
  const apply: Apply = p => edit(update(schema, id, p), id, id + '.' + Object.keys(p)[0])
  const text = (key: string, label: string, hint?: string, multi?: boolean) =>
    <TextBox key={key} label={label} hint={hint} value={prop(field, key)} change={s => apply({ [key]: s })} multi={multi} />
  const num = (key: string, label: string, min = 0) =>
    <TextBox key={key} label={label} number min={min} value={prop(field, key)} change={s => apply({ [key]: s ? Math.max(min, +s) : undefined })} />
  const toggle = (key: string, label: string) =>
    <Toggle key={key} label={label} value={prop(field, key)} change={b => apply({ [key]: b })} />
  const pick = (key: string, label: string, options: string[]) =>
    <Pick key={key} label={label} value={prop(field, key) ?? options[0]} options={options} change={s => apply({ [key]: s })} />
  const dataField = inputs.includes(type) || choices.includes(type) || type === 'file' || type === 'gridview'
  const width = Number(field.gridColumn ?? (parent ? 1 : columns))
  const sizing = resizeGrid(schema, selected)
  const height = Number(field.gridRow ?? 1)
  const Icon = toolFor(type, tools).icon
  return <>
    <div className="fb-stack fb-general">
      <label className="fb-control">{t('Field type')}
        <span className="fb-type"><Icon size={17} />
          <Select value={type} disabled={!!field.fields?.length} onChange={e => {
            const next = makeField(toolFor(e.target.value, tools), id)
            edit(updateType(schema, id, { ...next, ...(next.label && field.label ? { label: field.label } : {}),
              gridColumn: width, gridRow: height, required: field.required, disabled: field.disabled, visibility: field.visibility }), id)
          }}>
            {tools.map(t => <option key={t.type} value={t.type}>{t.name}</option>)}
          </Select>
        </span>
      </label>
      {type === 'content' ? text('content', 'Content', '', true) : type === 'button' ? text('text', 'Button text') :
        type !== 'spacer' && type !== 'container' && text('label', 'Label', 'Field label')}
      <IdBox key={"id-" + id} id={id} used={otherIds} change={next => edit(renameField(schema, id, next), next)} />
      {(inputs.includes(type) || ['select', 'multiSelect'].includes(type)) && text('placeholder', 'Placeholder', 'Enter placeholder')}
      {dataField && text('description', 'Help text', 'Add help text')}
      {type === 'textarea' && num('rows', 'Text rows', 1)}
      {type === 'number' && num('step', 'Step')}
      {type === 'button' && <>
        {pick('buttonType', 'Action', ['submit', 'reset', 'button'])}
        {pick('variant', 'Variant', ['primary', 'secondary', 'tertiary', 'link'])}
        {pick('size', 'Size', ['medium', 'small', 'large'])}
        {text('icon', 'Button icon', '✦')}
        {prop(field, 'icon') && <>
          {pick('iconPosition', 'Icon position', ['left', 'right'])}
          {num('iconSize', 'Icon size (px)')}
          {text('iconColor', 'Icon color', '#ffffff')}
          {text('iconBackgroundColor', 'Icon background', 'transparent')}
        </>}
        {toggle('loading', 'Loading')}
      </>}
      {type === 'container' && <>
        <Pick label="Columns" options={Array.from({ length: Math.max(12, nestedColumns(field)) }, (_, i) => String(i + 1))} value={nestedColumns(field)}
          change={s => edit(changeColumns(schema, +s, id))} />
        {num('gap', 'Gap (px)')}
      </>}
      {type === 'spacer' && <>{num('height', 'Height (px)')}{num('width', 'Width (px)')}</>}
      {(isParent(field) || type === 'content') && pick('as', 'Element', type === 'content' ? ['p', 'div', 'span', 'h2', 'h3', 'h4'] :
        [...(type === 'group' ? ['fieldset'] : []), 'div', 'section', 'article', 'header', 'footer'])}
      {dataField && toggle('required', 'Required')}
      {type !== 'spacer' && type !== 'content' && toggle('disabled', 'Disabled')}
    </div>
    {choices.includes(type) && <ChoiceSettings field={field} apply={apply} />}
    {type === 'file' && <Section title="File settings" open>
      {text('accept', 'Accepted types', 'image/*,.pdf')}{num('maxSizeMB', 'Maximum size (MB)')}{num('minFiles', 'Minimum files')}
      {toggle('multiple', 'Multiple files')}{toggle('preview', 'Show preview')}
      {pick('storageFormat', 'Storage format', ['file', 'fileList', 'base64', 'blobUrl', 'arrayBuffer', 'remoteUrl', 'metadata'])}
    </Section>}
    <Section title="Appearance">
      <Appearance preview={previewStyle} key={id} field={field} classes={classes} apply={apply} />
      {toggle('disableDefaultStyling', 'Disable default styling')}
    </Section>
    <Section title="Layout" open>
      {(!parent && schema.options?.layout?.layoutType !== 'grid') ? <p>{t('Choose Grid under Form to resize fields.')}</p> : <>
        <div className="fb-line">{t('Column span')} <span dir="ltr" className="fb-muted">{number(sizing.width)} / {number(sizing.columns)}</span></div>
        <div className="fb-spans" role="group" aria-label={t('Column span')}>
          {Array.from({ length: sizing.columns }, (_, i) => <button type="button" aria-label={t(i ? 'Span {count} columns' : 'Span {count} column', { count: i + 1 })} key={i}
            aria-pressed={i + 1 === sizing.width} data-filled={i < sizing.width}
            onClick={() => edit(resizeWidth(schema, selected, i + 1))} />)}
        </div>
        <div className="fb-line">{t('Row span')} <div className="fb-step">
          <IconButton title={t('Decrease row span')} disabled={height <= 1} onClick={() => edit(resize(schema, selected, width, height - 1))}>−</IconButton>
          {number(height)}
          <IconButton title={t('Increase row span')} onClick={() => edit(resize(schema, selected, width, height + 1))}><Plus /></IconButton>
        </div></div>
      </>}
      <div className="fb-line">{t('Position')} <div className="fb-step">
        <IconButton title={t('Move earlier')} disabled={!index} onClick={() => move(-1)}><ArrowUp /></IconButton>
        {number(index + 1)}
        <IconButton title={t('Move later')} disabled={index === count - 1} onClick={() => move(1)}><ArrowDown /></IconButton>
      </div></div>
    </Section>
    {dataField && <Validation field={field} apply={apply} ids={otherIds} />}
    <Section title="Conditions">
      <Toggle label="Visible" value={field.visibility ?? true} change={visibility => apply({ visibility })} />
      {['visibility', 'required', 'disabled'].map((key, i) =>
        <ConditionBox key={key} label={['Show if', 'Require if', 'Disable if'][i]} ids={otherIds}
          fallback={!i} value={prop(field, key)} change={v => apply({ [key]: v })} />)}
    </Section>
    {(choices.includes(type) || type === 'gridview') && <ApiOptions field={field} apply={apply} />}
    {(inputs.includes(type) || ['file','select','button'].includes(type)) && <Attributes key={type} field={field} apply={apply} />}
    {(dataField || type === 'button') && <EventSettings key={'events-' + type} field={field} actions={fieldActions} apply={apply} />}
    <Section title="Advanced">
      {type === 'checkbox' && !prop(field, 'options') ?
        <Toggle label="Checked by default" value={field._defaultValue === (prop(field, 'singlePositiveAnswerValue') ?? true)}
          change={b => apply({ _defaultValue: prop(field, b ? 'singlePositiveAnswerValue' : 'singleNegativeAnswerValue') ?? b })} /> :
        dataField && type !== 'file' && <TextBox label="Default value" value={Array.isArray(field._defaultValue) ? field._defaultValue.join(',') : field._defaultValue}
          change={s => apply({ _defaultValue: type === 'number' ? numeric(s) : type === 'multiSelect' || type === 'checkbox' ? s.split(',') : s })} />}
      {inputs.includes(type) && toggle('autoFocus', 'Autofocus')}
      {dataField && <Delay value={field.debounce} inherited={schema.options?.debounce} change={debounce => apply({ debounce })} />}
      {text('ariaLabel', 'Accessible label')}
      <Button variant="outline" onClick={code}><CodeXml /> {t('Edit JSON')}</Button>
    </Section>
    <div className="fb-actions">
      <Button variant="outline" size="sm" onClick={copy}><Copy /> {t('Duplicate')}</Button>
      <Button variant="destructive" size="sm" onClick={erase}><Trash2 /> {t('Delete')}</Button>
    </div>
  </>
}

function Delay({ value, inherited, change, form }: {
  value?: number; inherited?: number; change: (delay?: number) => void; form?: boolean
}) {
  const { t, number } = useI18n()
  return <div className="fb-delay">
    <TextBox label="Debounce (ms)" number value={value} min={0} hint={String(inherited ?? 500)}
      change={s => change(s === '' ? undefined : Math.max(0, +s))} />
    <small>{t(form ? 'Default for fields without an override.' : 'Leave blank to inherit the form delay.')}
      {' '}{t('Current delay: {ms} ms.', { ms: value ?? inherited ?? 500 })}</small>
    <p>{t('Wait after the last edit before revalidating and refreshing dependent options. Typing and change handlers stay immediate.')}</p>
    <div className="fb-delay-options">
      {[0, 300, 500].map(ms => <Button key={ms} variant="outline" size="xs" aria-pressed={value === ms}
        onClick={() => change(ms)}>{ms ? number(ms) : t('No delay')}</Button>)}
      <Button size="xs" variant="ghost" onClick={() => change()}>{t('Reset')}</Button>
    </div>
  </div>
}

function updateType(schema: Schema, id: string, next: Field) {
  const replace = (fields: Field[]): Field[] => fields.map(f => f.fieldId === id ? next : f.fields ? { ...f, fields: replace(f.fields) } : f)
  return { ...schema, fields: replace(schema.fields) }
}

function FormSettings({ schema, edit, code }: { schema: Schema; edit: Edit; code: () => void }) {
  const { t } = useI18n()
  const { options = {} } = schema
  const { layout, submit } = options
  const config = layout?.layoutConfig
  const set = (p: FormOptions) => edit(setOptions(schema, p), undefined, 'form.' + Object.keys(p)[0])
  const setLayout = (p: Patch) => set({ layout: { layoutType: layout?.layoutType || 'grid', layoutConfig: { ...config, ...p } } })
  const property = (key: string, value: string) => edit({ ...schema, [key]: value }, undefined, 'form.' + key)
  return <>
    <div className="fb-stack fb-general">
      <TextBox label="Title" value={schema.title} change={s => property('title', s)} />
      <TextBox label="Form ID" value={schema.formId} change={s => property('formId', s)} />
      <TextBox label="Description" value={schema.description} multi change={s => property('description', s)} />
    </div>
    <Section title="Layout" open>
      <Pick label="Layout type" options={['grid', 'flex', 'block']} value={layout?.layoutType ?? 'block'}
        change={s => set({ layout: { layoutConfig: config, layoutType: s as 'grid' | 'flex' | 'block' } })} />
      {layout?.layoutType === 'grid' && <TextBox label="Grid columns" number min={1} max={48} value={columnsOf(schema)}
        change={s => edit(changeColumns(schema, clamp(+s, 48)))} />}
      {layout?.layoutType === 'flex' && <>
        <Pick label="Direction" value={config?.flexDirection ?? 'row'} options={['row', 'column', 'row-reverse', 'column-reverse']} change={flexDirection => setLayout({ flexDirection })} />
        <Toggle label="Wrap" value={config?.flexWrap === 'wrap'} change={v => setLayout({ flexWrap: v ? 'wrap' : 'nowrap' })} />
      </>}
      {layout?.layoutType !== 'block' && ['columnGap', 'rowGap'].map(key =>
        <TextBox key={key} label={humanize(key) + ' (px)'} number min={0} value={parseInt(str(prop(config ?? {}, key))) || 0}
          change={s => setLayout({ [key]: Math.max(0, +s) + 'px' })} />)}
    </Section>
    <Section title="Submit button" open>
      <TextBox label="Button text" value={submit?.text ?? t('Submit')} change={text => set({ submit: { ...submit, text } })} />
      <TextBox label="Loading text" value={submit?.loadingText} change={loadingText => set({ submit: { ...submit, loadingText } })} />
      <VisualStyle open={false} styles={submit?.styles} change={styles => set({ submit: { ...submit, styles } })} />
      <Toggle label="Visible" value={submit?.visible !== false} change={visible => set({ submit: { ...submit, visible } })} />
      <Toggle label="Disabled" value={submit?.disabled} change={disabled => set({ submit: { ...submit, disabled } })} />
      <ConditionBox label="Disable if" ids={placements(schema).map(p => p.field.fieldId)} value={submit?.disabled} change={disabled => set({ submit: { ...submit, disabled } })} />
    </Section>
    <Section title="Behavior">
      <Toggle label="Validate on blur" value={options.validateFieldsOnBlur} change={validateFieldsOnBlur => set({ validateFieldsOnBlur })} />
      <Toggle label="Scroll to first error" value={options.scrollOnErrorValidation} change={scrollOnErrorValidation => set({ scrollOnErrorValidation })} />
      <Delay form value={options.debounce} change={debounce => set({ debounce })} />
      <TextBox label="API base URL" value={schema.baseUrl} change={s => property('baseUrl', s)} />
      <Toggle label="Show skeleton" value={options.skeleton?.visible} change={visible => set({ skeleton: { ...options.skeleton, visible } })} />
      <Toggle label="Loading overlay" value={options.loading?.visible ?? true} change={visible => set({ loading: { ...options.loading, visible } })} />
      <Toggle label="Show API status" value={options.dynamicOptionsStatus?.visible ?? true}
        change={visible => set({ dynamicOptionsStatus: { ...options.dynamicOptionsStatus, visible } })} />
      <Toggle label="Disable default styling" value={options.disableDefaultStyling} change={disableDefaultStyling => set({ disableDefaultStyling })} />
      <Button variant="outline" onClick={code}><CodeXml /> {t('Edit JSON')}</Button>
    </Section>
  </>
}
