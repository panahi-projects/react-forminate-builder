import { useId, useState } from 'react'
import type { FormOptions } from 'react-forminate'
import { presets } from './presets.js'
import { ClassInput } from './Appearance.js'
import { useI18n } from './i18n.js'
import { Button, Select, Switch } from './ui.js'

type Theme = NonNullable<FormOptions['theme']>
export type DesignSystem = Pick<Theme, 'unstyled' | 'classNames' | 'fields'>
type Slot = keyof NonNullable<Theme['classNames']>
const slots: Slot[] = [
  'input','label','required','description','error','errorPlaceholder','inputError','container','form','fields',
  'submit','submitContainer','button','group','legend','options','option','optionInput','optionLabel','optionsStatus',
  'optionsRetry','tag','tagRemove','clearAll','chevron','placeholder','dropdown','search','searchInput','dropdownOption',
  'grid','gridItem','gridImage','gridLabel','gridPrice','pagination','pageButton','filePreview','fileRemove',
]

export function ThemeEditor({ theme = {}, systems, types, classes, change }: {
  theme?: Theme; systems?: Record<string, DesignSystem>; types: string[]; classes: string[]; change: (next: Theme) => void
}) {
  const { t } = useI18n()
  const defaultsId = useId()
  const [slot, setSlot] = useState<Slot>('input')
  const [type, setType] = useState('')
  const current = JSON.stringify([theme.classNames, theme.fields, theme.unstyled])
  const mapping = type ? theme.fields?.[type] : theme.classNames
  function assign(value: string) {
    const next = { ...mapping, [slot]: value }
    if (!value) delete next[slot]
    change(type ? { ...theme, fields: { ...theme.fields, [type]: next } } : { ...theme, classNames: next })
  }

  return <>
    <p>{t('Presets replace the form’s class mappings. Built-in themes include their CSS.')}</p>
    <div className="fb-presets">
      {Object.entries({ ...presets, ...systems }).map(([name, { classNames, fields, unstyled }]) =>
        <Button key={name} variant="outline" aria-pressed={current === JSON.stringify([classNames, fields, unstyled])}
          onClick={() => change({ ...theme, classNames, fields, unstyled })}>{name}</Button>)}
    </div>
    <div className="fb-line">
      <label htmlFor={defaultsId}>{t('Use default styles')}</label>
      <Switch id={defaultsId} checked={!theme.unstyled} onCheckedChange={on => change({ ...theme, unstyled: !on })} />
    </div>
    <h2>{t('Custom classes')}</h2>
    <label className="fb-control">{t('Field type')}
      <Select value={type} onChange={e => setType(e.target.value)}>
        <option value="">{t('All types')}</option>
        {types.map(key => <option key={key} value={key}>{key}</option>)}
      </Select>
    </label>
    <label className="fb-control">{t('Theme slot')}
      <Select dir="ltr" value={slot} onChange={e => setSlot(e.target.value as Slot)}>
        {slots.map(key => <option key={key} value={key}>{key}{mapping?.[key] ? ' •' : ''}</option>)}
      </Select>
    </label>
    <ClassInput key={type + ':' + slot} classes={classes} value={mapping?.[slot] ?? ''} change={assign} />
  </>
}
