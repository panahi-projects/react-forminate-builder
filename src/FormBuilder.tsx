"use client"

import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react'
import { validateSchema } from 'react-forminate'
import {
  Check, ChevronDown, CloudCheck, CodeXml, Copy, Download, Ellipsis, Eye, FileJson, FilePlus2, Grid3X3,
  Minus, Monitor, Palette, PanelsTopLeft, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Shapes,
  Pencil, Plus, Redo2, RotateCcw, Save, Search, Settings2, SlidersHorizontal, Smartphone, Tablet, Undo2, Upload, X,
} from 'lucide-react'
import { useHistory, HistoryButton, DeletionToast, type Snapshot } from './history.js'
import { I18nProvider, useI18n, type Locale, type Messages } from './i18n.js'
import { FormSource, Gallery, type FormLoader, type GalleryForm } from './documents.js'
import { editorFa } from './editorFa.js'
import { Canvas } from './Canvas.js'
import { catalog, makeField, toolFor, type CustomTool } from './catalog.js'
import { createFormBundle, type FormBundle } from './bundle.js'
import { PaperPlane } from './PaperPlane.js'
import { FormRenderer, type FormRendererProps } from './FormRenderer.js'
import { Inspector } from './Inspector.js'
import type { Target } from './Appearance.js'
import type { DesignSystem } from './DesignSystem.js'
import { StyleStudio } from './StyleStudio.js'
import { compileSheets, emptyLibrary, type StyleLibrary, type StyleFile } from './styleLibrary.js'
import { columnsOf, createForm, duplicate, insert, isParent, offlineSchema, placements, readSchema,
  uniqueId, type Destination, type Field, type Schema } from './schema.js'
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, IconButton, Input, MenuHost, Textarea } from './ui.js'

export interface FormBuilderProps {
  designSystems?: Record<string, DesignSystem>
  styleSheets?: StyleLibrary
  onStyleSheetsChange?: (library: StyleLibrary, formId: string) => void
  fieldActions?: FormRendererProps['fieldActions']
  /** Fit the editor to its parent and share one panel between tools and properties. */
  compact?: boolean
  locale?: Locale
  messages?: Messages
  onLocaleChange?: (locale: Locale) => void
  value?: Schema
  defaultValue?: Schema
  loadForm?: FormLoader
  loadKey?: string
  gallery?: readonly GalleryForm[]
  defaultSelectedField?: string
  onChange?: (schema: Schema) => void
  onSave?: (schema: Schema, bundle: FormBundle) => void | Promise<void>
  onExport?: (schema: Schema, bundle: FormBundle) => void
  previewProps?: Omit<FormRendererProps, 'formData' | 'headerArt'>
  enablePreviewRequests?: boolean
  showPreviewValues?: boolean
  customTools?: CustomTool[]
  customTypes?: string[]
  headerArtId?: string
  headerArt?: ReactNode
  brand?: ReactNode
  className?: string
  saveStatus?: string
}

type Mode = 'Build' | 'Styles' | 'Preview' | 'Code'
type DragSource = { type: string } | { id: string }
const modes = { Build: PanelsTopLeft, Styles: Palette, Preview: Eye, Code: CodeXml }
const devices = { Desktop: Monitor, Tablet, Mobile: Smartphone }
const serialize = (schema: Schema) => JSON.stringify(schema, null, 2)

function Logo() {
  return <span className="fb-logo">
    <svg viewBox="0 0 34 36" width="32" height="34" fill="currentColor" aria-hidden="true">
      <path d="M3 9a5 5 0 0 1 5-5h24l-5.3 7a5 5 0 0 1-4 2H3Z" />
      <path d="M3 16h21l-5.2 7a5 5 0 0 1-4 2H3Z" opacity=".78" />
      <path d="M3 28h11l-4.1 5.2C7.6 36.1 3 34.6 3 31Z" opacity=".58" />
    </svg>Forminate
  </span>
}

function Preview({ schema, art, enabled, previewProps, showValues }: {
  schema: Schema; art?: ReactNode; enabled?: boolean; previewProps?: FormBuilderProps['previewProps']; showValues?: boolean
}) {
  const { t } = useI18n()
  const [submitted, setSubmitted] = useState(false)
  const [result, setResult] = useState('')
  const [error, setError] = useState(false)
  const [version, setVersion] = useState(0)
  const data = useMemo(() => enabled ? schema : offlineSchema(schema), [schema, enabled])
  return <>
    <FormRenderer key={version} {...previewProps} formData={data} headerArt={art} onSubmit={async (values, valid) => {
      setSubmitted(false)
      setError(false)
      setResult('')
      if (!valid) return
      try {
        await previewProps?.onSubmit?.(values, valid)
        if (showValues) {
          const output = { ...values }
          for (const { field } of placements(schema)) {
            if (field.type === 'password' || field.type === 'file') delete output[field.fieldId]
          }
          setResult(JSON.stringify(output, null, 2))
        }
        setSubmitted(true)
      } catch { setError(true) }
    }} />
    {submitted && <p className="fb-success" role="status"><Check />{t(previewProps?.onSubmit ? 'Submitted successfully.' : 'Form validated. No data was sent.')}</p>}
    {result && <details className="fb-result">
      <summary>{t('Submitted values')}<ChevronDown size={16} /></summary>
      <pre dir="ltr">{result}</pre>
      <small>{t('Password and file fields are omitted.')}</small>
    </details>}
    {error && <p role="alert">{t('Submission failed. Please try again.')}</p>}
    <Button className="fb-reset" variant="ghost" size="sm" onClick={() => {
      setSubmitted(false); setError(false); setResult(''); setVersion(v => v + 1)
    }}><RotateCcw /> {t('Reset preview')}</Button>
  </>
}

export function FormBuilder(props: FormBuilderProps) {
  const { locale = 'en', messages } = props
  const overrides = useMemo(() => locale === 'fa' ? { ...editorFa, ...messages } : messages, [locale, messages])
  const types = [...(props.customTypes ?? []), ...(props.customTools ?? []).map(tool => tool.type)]
  return <I18nProvider locale={locale} messages={overrides}>
    {props.loadForm ?
      <FormSource key={props.loadKey} compact={props.compact} load={props.loadForm} types={types} onLoad={props.onChange}>
        {schema => <Editor {...props} defaultValue={schema} />}
      </FormSource> : <Editor {...props} />}
  </I18nProvider>
}

function Editor({ compact, gallery, onLocaleChange, value, defaultValue, onChange, onSave, onExport, defaultSelectedField, fieldActions, previewProps, designSystems, styleSheets, onStyleSheetsChange,
  enablePreviewRequests, showPreviewValues, customTools = [], customTypes = [], headerArtId, headerArt, brand, className = '', saveStatus }: FormBuilderProps) {
  const { t, number, locale, dir } = useI18n()
  function blankForm() {
    const form = createForm()
    return { ...form, title: t('Untitled form'), options: { ...form.options, submit: { text: t('Submit') } } }
  }
  const [internal, setInternal] = useState<Schema>(defaultValue ?? blankForm)
  const schema = value ?? internal
  const [project, setProject] = useState<StyleFile[]>([])
  const [local, setLocal] = useState(new Map<string, StyleFile[]>())
  const library = useMemo(() => styleSheets ?? { project, form: local.get(schema.formId) ?? emptyLibrary.form },
    [styleSheets, project, local, schema.formId])
  const classes = useMemo(() => compileSheets(library).classes, [library])
  function changeLibrary(next: StyleLibrary) {
    if (!styleSheets) {
      setProject(next.project)
      setLocal(previous => new Map(previous).set(schema.formId, next.form))
    }
    onStyleSheetsChange?.(next, schema.formId)
  }
  const [id, setId] = useState<string | null>(defaultSelectedField ?? null)
  const [formTab, setFormTab] = useState(!id)
  const [styleTarget, setStyleTarget] = useState<Target>()
  const [mode, setMode] = useState<Mode>('Build')
  const [device, setDevice] = useState<keyof typeof devices>('Desktop')
  const [zoom, setZoom] = useState(100)
  const [guides, setGuides] = useState(false)
  const [query, setQuery] = useState('')
  const [renaming, setRenaming] = useState(false)
  const [left, setLeft] = useState(true)
  const [right, setRight] = useState(true)
  const [drawer, setDrawer] = useState<'left' | 'right' | null>(null)
  const [dragging, setDragging] = useState<DragSource>()
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState('')
  const [codeError, setCodeError] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const [menuHost, setMenuHost] = useState<HTMLElement | null>(null)
  useEffect(() => {
    if (compact) setMenuHost(root.current?.closest<HTMLElement>('dialog, [role="dialog"]') ?? null)
  }, [compact])
  const search = useRef<HTMLInputElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const reset = useRef<HTMLDialogElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const history = useHistory(schema, id, publish)
  const { edit, travel, canUndo, canRedo } = history
  const all = placements(schema)
  const selected = all.find(p => p.field.fieldId === id)
  const groups = catalog(customTools, t)
  const tools = groups.flatMap(g => g.tools)
  const registered = [...customTypes, ...customTools.map(t => t.type)]
  const issues = useMemo(() => validateSchema(schema, { customTypes: registered }), [schema, registered.join('|')])
  const errors = issues.filter(i => i.severity === 'error')
  const hasRequests = all.some(p => 'dynamicOptions' in p.field && p.field.dynamicOptions)
  const dirty = mode === 'Code' && draft !== serialize(schema)
  const build = mode === 'Build'
  useEffect(() => () => clearTimeout(timer.current), [])

  function announce(message: string) {
    clearTimeout(timer.current)
    setNotice(t(message))
    timer.current = setTimeout(() => setNotice(''), 3500)
  }

  function publish({ schema: next, id: focus }: Snapshot) {
    if (value === undefined) setInternal(next)
    if (focus !== id) { setId(focus); setFormTab(!focus) }
    onChange?.(next)
    if (mode === 'Code') setDraft(serialize(next))
  }

  function openDocument(next: Schema) {
    history.reset()
    setDrawer(null)
    setFormTab(true)
    setMode('Build')
    setQuery('')
    setNotice('')
    publish({ schema: next, id: null })
  }

  function panel(side: 'left' | 'right', show: boolean) {
    if (compact || (root.current && root.current.clientWidth <= 960)) setDrawer(show ? side : null)
    else if (side === 'left') setLeft(show)
    else setRight(show)
  }

  function select(key: string | null) {
    setId(key)
    setFormTab(!key)
    panel('right', true)
  }

  function focusToolbox(parent?: string | null) {
    if (parent !== undefined) { setId(parent); setFormTab(!parent) }
    panel('left', true)
    requestAnimationFrame(() => search.current?.focus())
  }

  function add(type: string, to?: Destination, columns?: number) {
    const name = uniqueId(type === 'container' && columns ? 'row' : type, new Set(all.map(p => p.field.fieldId)))
    const field = makeField(toolFor(type, tools), name)
    const owner = selected && !formTab && isParent(selected.field) ? selected.field : undefined
    const parent = owner?.fieldId ?? (formTab ? null : selected?.parent ?? null)
    const destination = to ?? { parent, index: owner?.fields?.length ?? (parent ? selected!.index + 1 : schema.fields.length) }
    const next = insert(schema, columns ? { ...field, columns } as Field : field, destination)
    edit(next, name)
    setRight(true)
    setDrawer(null)
    requestAnimationFrame(() => root.current?.querySelector('.fb-cell[data-selected="true"]')?.scrollIntoView({ block: 'nearest' }))
  }

  function drop(to: Destination) {
    if (dragging && 'type' in dragging) add(dragging.type, to)
    if (dragging && 'id' in dragging) {
      const field = all.find(p => p.field.fieldId === dragging.id)?.field
      if (field) edit(insert(schema, field, to), field.fieldId)
    }
    setDragging(undefined)
  }

  function drag(e: DragEvent, source: DragSource) {
    e.dataTransfer.effectAllowed = 'type' in source ? 'copy' : 'move'
    e.dataTransfer.setData('text/plain', 'type' in source ? source.type : source.id)
    setDragging(source)
  }

  function move(by: number) {
    if (!selected || selected.index + by < 0 || selected.index + by >= selected.count) return
    edit(insert(schema, selected.field, { parent: selected.parent, index: selected.index + (by > 0 ? 2 : -1) }))
  }

  function erase() {
    if (!selected) return
    const key = all.find(p => p.parent === selected.parent && p.index === selected.index + 1)?.field.fieldId ?? selected.parent
    history.erase(selected, key)
    requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>('.fb-cell[data-selected="true"] > button, .fb-add-row')?.focus())
  }

  function copy() {
    if (!selected) return
    const next = duplicate(schema, selected)
    edit(next.schema, next.id, undefined, 'Duplicated field')
  }

  function switchMode(next: Mode, target?: Target) {
    setStyleTarget(target)
    if (next === mode) return
    if (dirty) { setCodeError(t('Apply or discard your JSON edits first.')); return }
    if (next === 'Code') { setDraft(serialize(schema)); setCodeError('') }
    setMode(next)
    setDrawer(null)
  }

  async function copyJson(json: string) {
    try {
      await navigator.clipboard.writeText(json)
      announce('JSON copied')
    } catch { announce('Clipboard unavailable. Select the JSON in Code to copy it.') }
  }

  function snapshot() {
    return createFormBundle(schema, library, locale, showArt ? headerArtId : undefined)
  }

  async function save() {
    if (saving || !onSave) return
    setSaving(true)
    try { await onSave(schema, snapshot()); announce('Form saved') }
    catch { announce('Could not save your form. Please try again.') }
    finally { setSaving(false) }
  }

  function exportFile(portable = false) {
    const bundle = snapshot()
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([portable ? JSON.stringify(bundle, null, 2) : serialize(schema)], { type: 'application/json' }))
    link.download = (schema.formId.replace(/[^\p{L}\p{N}_-]/gu, '_') || 'form') + (portable ? '.form.json' : '.json')
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 500)
    onExport?.(schema, bundle)
  }

  function shortcuts(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      if (compact && drawer && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation() }
      setDrawer(null); setRenaming(false); return
    }
    if (history.shortcut(e, dirty)) return
    if ((e.target as HTMLElement).closest('input,textarea,select,dialog,[role=menu], [contenteditable=true]')) return
    const mod = e.metaKey || e.ctrlKey
    if (!build) return
    if (e.key === '/') { e.preventDefault(); focusToolbox() }
    if (selected && !formTab) {
      if (e.key === 'Delete') erase()
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); copy() }
      if (e.altKey && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1) }
    }
  }

  const match = (t: { type: string; name: string }) => (t.name + ' ' + t.type).toLowerCase().includes(query.trim().toLowerCase())
  const showArt = schema.title || schema.description ? headerArt ?? (headerArtId === 'paper-plane' ? <PaperPlane /> : undefined) : undefined
  const localeButton = onLocaleChange && <Button variant="ghost" size="xs" className="fb-locale" onClick={() => onLocaleChange(locale === 'fa' ? 'en' : 'fa')}>
    {locale === 'fa' ? 'English' : 'فارسی'}
  </Button>
  function panelHeading(side: 'left' | 'right') {
    if (!compact) return <h2>{t(side === 'left' ? 'Toolbox' : 'Properties')}</h2>
    return <div className="fb-panel-switch">
      <Button variant="ghost" size="sm" aria-pressed={side === 'left'} onClick={() => panel('left', true)}>
        <Shapes />{t('Toolbox')}
      </Button>
      <Button variant="ghost" size="sm" aria-pressed={side === 'right'} onClick={() => panel('right', true)}>
        <SlidersHorizontal />{t('Properties')}
      </Button>
    </div>
  }
  return <div lang={locale} dir={dir} ref={root} data-compact={compact || undefined} className={'fb-root ' + className} onKeyDown={shortcuts} onDragEnd={() => setDragging(undefined)}>
    <MenuHost.Provider value={compact ? menuHost : null}>
    <header className="fb-top">
      {!compact && <div className="fb-identity">
        {brand ?? <Logo />}
        {localeButton}<span className="fb-sep" />
        {renaming ? <Input autoFocus aria-label={t('Form title')} value={schema.title ?? ''} onFocus={e => e.currentTarget.select()}
          onBlur={() => setRenaming(false)} onKeyDown={e => { if (e.key === 'Enter') setRenaming(false) }}
          onChange={e => edit({ ...schema, title: e.target.value }, undefined, 'form.title')} /> :
          <Button className="fb-name" variant="ghost" disabled={dirty} title={t('Rename form')} onClick={() => setRenaming(true)}>
            <span>{schema.title || t('Untitled form')}</span><Pencil />
          </Button>}
        {saveStatus && <span className="fb-saved" title={t(saveStatus)}><CloudCheck size={17} />{t(saveStatus)}</span>}
      </div>}
      <nav className="fb-tabs" aria-label={t('Editor mode')}>
        {(Object.keys(modes) as Mode[]).map(name => {
          const Icon = modes[name]
          return <Button key={name} variant="ghost" title={compact ? t(name) : undefined} aria-pressed={name === mode} onClick={() => switchMode(name)}><Icon />{t(name)}</Button>
        })}
      </nav>
      <div className="fb-buttons">
        {compact && localeButton}
        {compact && build && <IconButton title={t('Grid guides ({count} columns)', { count: columnsOf(schema) })} aria-pressed={guides} onClick={() => setGuides(!guides)}><Grid3X3 /></IconButton>}
        {gallery && <Gallery forms={gallery} types={registered} disabled={dirty || saving} onOpen={openDocument} />}
        <IconButton title={t('Undo')} disabled={!canUndo || dirty} onClick={() => travel(false)}><Undo2 /></IconButton>
        <IconButton title={t('Redo')} disabled={!canRedo || dirty} onClick={() => travel(true)}><Redo2 /></IconButton>
        <HistoryButton history={history} disabled={dirty} />
        <span className="fb-sep" />
        {onSave && <Button variant={compact ? 'default' : 'outline'} size={compact ? 'sm' : 'default'} aria-label={t('Save')} disabled={dirty || saving || !!errors.length} onClick={save}><Save /><span>{t(saving ? 'Saving…' : 'Save')}</span></Button>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            {compact ? <Button variant="ghost" size="icon" title={t('Export')} aria-label={t('Export')} disabled={dirty}><Ellipsis /></Button> :
              <Button className="fb-export" disabled={dirty}><Download /> {t('Export')}<ChevronDown size={14} /></Button>}
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem disabled={!!errors.length} onSelect={() => exportFile()}><FileJson />{t('Download JSON')}</DropdownMenuItem>
            <DropdownMenuItem disabled={!!errors.length} onSelect={() => exportFile(true)}><Download />{t('Download form package')}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => copyJson(serialize(schema))}><Copy />{t('Copy JSON')}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => file.current?.click()}><Upload />{t('Import JSON')}</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => reset.current?.showModal()}><FilePlus2 />{t('New form')}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input hidden ref={file} type="file" accept=".json,application/json" aria-label={t('Import JSON')} onChange={async e => {
          const source = e.target.files?.[0]
          e.target.value = ''
          if (!source) return
          try { setDraft(await source.text()); setMode('Code'); setCodeError('') }
          catch { announce('Could not open this file.') }
        }} />
      </div>
    </header>
    <div className="fb-work" data-left={build && left} data-right={build && right} data-drawer={drawer} data-dragging={!!dragging}>
      {build && <aside className="fb-left" aria-label={t('Toolbox')}>
        <div className="fb-panel-head">{panelHeading('left')}
          <IconButton title={t('Hide toolbox')} onClick={() => panel('left', false)}><PanelLeftClose /></IconButton>
        </div>
        <div className="fb-search"><Search size={16} />
          <Input type="search" ref={search} aria-label={t('Search fields')} placeholder={t('Search fields')} value={query} onChange={e => setQuery(e.target.value)} />
          {!query && <kbd>/</kbd>}
        </div>
        <div className="fb-library">
          {groups.map(g => {
            const filtered = g.tools.filter(match)
            return filtered.length ? <details key={g.name + !!query} open>
              <summary>{g.name}<ChevronDown size={15} /></summary>
              <div>{filtered.map(({ type, icon: Icon, name }) =>
                <button key={type} type="button" className="fb-tool" draggable onDragStart={e => drag(e, { type })}
                  onClick={() => add(type)}><Icon />{name}</button>)}</div>
            </details> : null
          })}
          {!tools.some(match) && <p>{t('No matching fields.')}</p>}
        </div>
      </aside>}
      <div className="fb-stage" data-mode={mode}>
        {build && (compact ? <div className="fb-panel-launchers">
          <Button size="sm" variant="outline" aria-label={t('Show toolbox')} onClick={() => focusToolbox()}><Shapes />{t('Toolbox')}</Button>
          <Button size="sm" variant="outline" aria-label={t('Show properties')} onClick={() => panel('right', true)}><SlidersHorizontal />{t('Properties')}</Button>
        </div> : <>
          <IconButton title={t('Show toolbox')} className="fb-show-left" onClick={() => panel('left', true)}><PanelLeftOpen /></IconButton>
          <IconButton title={t('Show properties')} className="fb-show-right" onClick={() => panel('right', true)}><PanelRightOpen /></IconButton>
        </>)}
        {(mode === 'Preview' || (build && !compact)) && <div className="fb-stage-tools">
          <div className="fb-float">
            {(Object.keys(devices) as (keyof typeof devices)[]).map(name => {
              const Icon = devices[name]
              return <IconButton key={name} title={t(name)} aria-pressed={device === name} onClick={() => setDevice(name)}><Icon /></IconButton>
            })}
            <span className="fb-sep" />
            <IconButton title={t('Zoom out')} disabled={zoom <= 50} onClick={() => setZoom(zoom - 10)}><Minus /></IconButton>
            <button type="button" title={t('Reset zoom')} onClick={() => setZoom(100)}>{number(zoom)}%</button>
            <IconButton title={t('Zoom in')} disabled={zoom >= 150} onClick={() => setZoom(zoom + 10)}><Plus /></IconButton>
            {build && <><span className="fb-sep" />
              <IconButton title={t('Grid guides ({count} columns)', { count: columnsOf(schema) })} aria-pressed={guides} onClick={() => setGuides(!guides)}><Grid3X3 /></IconButton>
            </>}
          </div>
        </div>}
        {mode === 'Styles' ? <StyleStudio key={schema.formId} schema={schema}
          initialTarget={styleTarget} systems={designSystems} edit={edit} initialField={selected?.field.fieldId} classes={classes} library={library} change={changeLibrary}>
          <FormRenderer formData={offlineSchema(schema)} styleSheets={library} headerArt={showArt} />
        </StyleStudio> : mode === 'Code' ? <div className="fb-code">
          <div className="fb-line"><h2>{t('Form JSON')}</h2><IconButton title={t('Copy JSON')} onClick={() => copyJson(draft)}><Copy /></IconButton></div>
          <Textarea dir="ltr" spellCheck={false} aria-label={t('Form JSON')} value={draft} onChange={e => { setDraft(e.target.value); setCodeError('') }} />
          {codeError && <p role="alert">{codeError}</p>}
          {!dirty && issues.map(i => <p role="status" key={i.path + i.message}>{i.path} – {i.message}</p>)}
          <div className="fb-actions">
            <Button variant="outline" disabled={!dirty} onClick={() => { setDraft(serialize(schema)); setCodeError('') }}>{t('Discard edits')}</Button>
            <Button onClick={() => {
              try {
                const next = readSchema(draft, registered)
                edit(next, null, undefined, 'Applied JSON'); setMode('Build'); setCodeError(''); announce('Schema applied')
              } catch (e) { setCodeError(e instanceof SyntaxError ? t('Invalid JSON') : t(String(e))) }
            }}>{t('Apply JSON')}</Button>
          </div>
        </div> : <div className="fb-scroll" onClick={e => { if (e.target === e.currentTarget && build) { setFormTab(true); setId(null) } }}
          onDragOver={e => { if (dragging) e.preventDefault() }} onDrop={e => { e.preventDefault(); if (dragging) drop({ parent: null, index: schema.fields.length }) }}>
          {errors.length > 0 && <button className="fb-warning" type="button" onClick={() => switchMode('Code')}>{errors[0].path} – {errors[0].message} {t('Edit JSON')}</button>}
          {!build && hasRequests && !enablePreviewRequests && <p className="fb-warning">{t('API requests are disabled in this preview.')}</p>}
          <div className="fb-sheet" data-device={compact && build ? 'Desktop' : device} style={{ zoom: compact && build ? 1 : zoom / 100 }}>
            {build ? <Canvas schema={schema} art={showArt} selected={formTab ? undefined : selected} select={select}
              drag={(e, id) => drag(e, { id })} drop={drop} dragging={dragging} tools={tools} add={add} resizeField={edit} duplicate={copy} erase={erase}
              row={n => add('container', { parent: null, index: schema.fields.length }, n)} chooseTool={focusToolbox} guides={guides} /> :
              errors.length ? <p>{t('Correct the schema before previewing it.')}</p> :
              <Preview key={schema.formId} schema={schema} art={showArt} enabled={enablePreviewRequests} previewProps={{ fieldActions, styleSheets: library, ...previewProps }} showValues={showPreviewValues} />}
          </div>
        </div>}
      </div>
      {build && <aside className="fb-right" aria-label={t('Properties')}>
        <div className="fb-panel-head">{panelHeading('right')}
          <IconButton title={t('Hide properties')} onClick={() => panel('right', false)}><PanelRightClose /></IconButton>
        </div>
        <div className="fb-tabs">
          <Button variant="ghost" aria-pressed={!formTab && !!selected} disabled={!all.length} onClick={() => {
            if (!selected) setId(all[0]?.field.fieldId); setFormTab(false)
          }}><SlidersHorizontal />{t('Field')}</Button>
          <Button variant="ghost" aria-pressed={formTab || !selected} onClick={() => setFormTab(true)}><Settings2 />{t('Form')}</Button>
        </div>
        <div className="fb-inspect" key={formTab ? 'form' : 'field-' + id}>
          <Inspector previewStyle={target => switchMode('Styles', target)} classes={classes} schema={schema} selected={formTab ? undefined : selected} tools={tools} edit={edit} move={move} fieldActions={fieldActions}
            copy={copy} erase={erase} code={() => switchMode('Code')} />
        </div>
      </aside>}
      {drawer && <button type="button" className="fb-backdrop" aria-label={t('Close panel')} onClick={() => setDrawer(null)} />}
    </div>
    <DeletionToast history={history} disabled={dirty} />
    <div className="fb-toast" role="status">{notice}</div>
    <dialog ref={reset} className="fb-dialog">
      <div className="fb-line"><h2>{t('Start a new form?')}</h2><IconButton title={t('Close')} onClick={() => reset.current?.close()}><X /></IconButton></div>
      <p>{t('The current form will be replaced. You can undo this change.')}</p>
      <div className="fb-actions"><Button variant="outline" onClick={() => reset.current?.close()}>{t('Cancel')}</Button>
        <Button onClick={() => { edit(blankForm(), null, undefined, 'New form'); reset.current?.close(); setMode('Build') }}>{t('New form')}</Button></div>
    </dialog>
    </MenuHost.Provider>
  </div>
}
