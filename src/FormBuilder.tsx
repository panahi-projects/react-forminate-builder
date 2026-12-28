"use client"

import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent, type ReactNode } from 'react'
import { validateSchema } from 'react-forminate'
import {
  Check, ChevronDown, CloudCheck, CodeXml, Copy, Download, Eye, FileJson, FilePlus2, Grid3X3,
  Minus, Monitor, PanelsTopLeft, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen,
  Pencil, Plus, Redo2, RotateCcw, Save, Search, Settings2, SlidersHorizontal, Smartphone, Tablet, Undo2, Upload, X,
} from 'lucide-react'
import { Canvas } from './Canvas.js'
import { catalog, makeField, toolFor, type CustomTool } from './catalog.js'
import { FormRenderer, type FormRendererProps } from './FormRenderer.js'
import { Inspector } from './Inspector.js'
import { columnsOf, createForm, duplicate, insert, isParent, offlineSchema, placements, readSchema,
  remove, uniqueId, type Destination, type Field, type Schema } from './schema.js'
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, IconButton, Input, Textarea } from './ui.js'

export interface FormBuilderProps {
  value?: Schema
  defaultValue?: Schema
  defaultSelectedField?: string
  onChange?: (schema: Schema) => void
  onSave?: (schema: Schema) => void | Promise<void>
  onExport?: (schema: Schema) => void
  previewProps?: Omit<FormRendererProps, 'formData' | 'headerArt'>
  enablePreviewRequests?: boolean
  showPreviewValues?: boolean
  customTools?: CustomTool[]
  customTypes?: string[]
  headerArt?: ReactNode
  brand?: ReactNode
  className?: string
  saveStatus?: string
}

type Mode = 'Build' | 'Preview' | 'Code'
type Snapshot = { schema: Schema; id: string | null }
type DragSource = { type: string } | { id: string }
const modes = { Build: PanelsTopLeft, Preview: Eye, Code: CodeXml }
const devices = { Desktop: Monitor, Tablet, Mobile: Smartphone }
const compact = (root: HTMLElement | null) => !!root && root.clientWidth <= 960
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
    {submitted && <p className="fb-success" role="status"><Check />{previewProps?.onSubmit ? 'Submitted successfully.' : 'Form validated. No data was sent.'}</p>}
    {result && <details className="fb-result">
      <summary>Submitted values <ChevronDown size={16} /></summary>
      <pre dir="ltr">{result}</pre>
      <small>Password and file fields are omitted.</small>
    </details>}
    {error && <p role="alert">Submission failed. Please try again.</p>}
    <Button className="fb-reset" variant="ghost" size="sm" onClick={() => {
      setSubmitted(false); setError(false); setResult(''); setVersion(v => v + 1)
    }}><RotateCcw /> Reset preview</Button>
  </>
}

export function FormBuilder({ value, defaultValue, onChange, onSave, onExport, defaultSelectedField, previewProps,
  enablePreviewRequests, showPreviewValues, customTools = [], customTypes = [], headerArt, brand, className = '', saveStatus }: FormBuilderProps) {
  const [internal, setInternal] = useState(defaultValue ?? createForm)
  const schema = value ?? internal
  const [id, setId] = useState<string | null>(defaultSelectedField ?? null)
  const [formTab, setFormTab] = useState(!id)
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
  const search = useRef<HTMLInputElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const reset = useRef<HTMLDialogElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const history = useRef<{ past: Snapshot[]; future: Snapshot[]; group?: string; at: number }>({ past: [], future: [], at: 0 })
  const { past, future } = history.current
  const all = placements(schema)
  const selected = all.find(p => p.field.fieldId === id)
  const groups = catalog(customTools)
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
    setNotice(message)
    timer.current = setTimeout(() => setNotice(''), 3500)
  }

  function publish({ schema: next, id: focus }: Snapshot) {
    if (value === undefined) setInternal(next)
    if (focus !== id) { setId(focus); setFormTab(!focus) }
    onChange?.(next)
    if (mode === 'Code') setDraft(serialize(next))
  }

  function edit(next: Schema, focus = id, group?: string) {
    if (schema === next) return
    const now = Date.now()
    if (!group || history.current.group !== group || now - history.current.at > 700) {
      past.push({ schema, id })
      if (past.length > 100) past.shift()
    }
    history.current.group = group
    history.current.at = now
    future.length = 0
    publish({ schema: next, id: focus })
  }

  function travel(redo: boolean) {
    const snapshot = (redo ? future : past).pop()
    if (!snapshot) return
    history.current.group = undefined
    ;(redo ? past : future).push({ schema, id })
    publish(snapshot)
  }

  function panel(side: 'left' | 'right', show: boolean) {
    if (compact(root.current)) setDrawer(show ? side : null)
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
    edit(remove(schema, selected.field.fieldId), key)
    announce('Field removed. Undo to restore it.')
    requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>('.fb-cell[data-selected="true"] > button, .fb-add-row')?.focus())
  }

  function copy() {
    if (!selected) return
    const next = duplicate(schema, selected)
    edit(next.schema, next.id)
  }

  function switchMode(next: Mode) {
    if (next === mode) return
    if (dirty) { setCodeError('Apply or discard your JSON edits first.'); return }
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

  async function save() {
    if (saving || !onSave) return
    setSaving(true)
    try { await onSave(schema); announce('Form saved') }
    catch { announce('Could not save your form. Please try again.') }
    finally { setSaving(false) }
  }

  function exportFile() {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([serialize(schema)], { type: 'application/json' }))
    link.download = (schema.formId.replace(/[^\p{L}\p{N}_-]/gu, '_') || 'form') + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 500)
    onExport?.(schema)
  }

  function shortcuts(e: KeyboardEvent) {
    if (e.key === 'Escape') { setDrawer(null); setRenaming(false); return }
    if ((e.target as HTMLElement).closest('input,textarea,select,dialog,[role=menu], [contenteditable=true]')) return
    const mod = e.metaKey || e.ctrlKey
    if (mod && e.key.toLowerCase() === 'z' && !dirty) { e.preventDefault(); travel(e.shiftKey); return }
    if (!build) return
    if (e.key === '/') { e.preventDefault(); focusToolbox() }
    if (selected && !formTab) {
      if (e.key === 'Delete') erase()
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); copy() }
      if (e.altKey && ['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1) }
    }
  }

  const match = (t: { type: string; name: string }) => (t.name + ' ' + t.type).toLowerCase().includes(query.trim().toLowerCase())
  const showArt = schema.title || schema.description ? headerArt : undefined
  return <div ref={root} className={'fb-root ' + className} onKeyDown={shortcuts} onDragEnd={() => setDragging(undefined)}>
    <header className="fb-top">
      <div className="fb-identity">
        {brand ?? <Logo />}<span className="fb-sep" />
        {renaming ? <Input autoFocus aria-label="Form title" value={schema.title ?? ''} onFocus={e => e.currentTarget.select()}
          onBlur={() => setRenaming(false)} onKeyDown={e => { if (e.key === 'Enter') setRenaming(false) }}
          onChange={e => edit({ ...schema, title: e.target.value }, undefined, 'form.title')} /> :
          <Button className="fb-name" variant="ghost" disabled={dirty} title="Rename form" onClick={() => setRenaming(true)}>
            <span>{schema.title || 'Untitled form'}</span><Pencil />
          </Button>}
        {saveStatus && <span className="fb-saved" title={saveStatus}><CloudCheck size={17} />{saveStatus}</span>}
      </div>
      <nav className="fb-tabs" aria-label="Editor mode">
        {(Object.keys(modes) as Mode[]).map(name => {
          const Icon = modes[name]
          return <Button key={name} variant="ghost" aria-pressed={name === mode} onClick={() => switchMode(name)}><Icon />{name}</Button>
        })}
      </nav>
      <div className="fb-buttons">
        <IconButton title="Undo" disabled={!past.length || dirty} onClick={() => travel(false)}><Undo2 /></IconButton>
        <IconButton title="Redo" disabled={!future.length || dirty} onClick={() => travel(true)}><Redo2 /></IconButton>
        <span className="fb-sep" />
        {onSave && <Button variant="outline" aria-label="Save" disabled={dirty || saving || !!errors.length} onClick={save}><Save /><span>{saving ? 'Saving…' : 'Save'}</span></Button>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button className="fb-export" disabled={dirty}><Download /> Export <ChevronDown size={14} /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem disabled={!!errors.length} onSelect={exportFile}><FileJson />Download JSON</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => copyJson(serialize(schema))}><Copy />Copy JSON</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => file.current?.click()}><Upload />Import JSON</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => reset.current?.showModal()}><FilePlus2 />New form</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input hidden ref={file} type="file" accept=".json,application/json" aria-label="Import JSON" onChange={async e => {
          const source = e.target.files?.[0]
          e.target.value = ''
          if (!source) return
          try { setDraft(await source.text()); setMode('Code'); setCodeError('') }
          catch { announce('Could not open this file.') }
        }} />
      </div>
    </header>
    <div className="fb-work" data-left={build && left} data-right={build && right} data-drawer={drawer}>
      {build && <aside className="fb-left" aria-label="Toolbox">
        <div className="fb-panel-head"><h2>Toolbox</h2>
          <IconButton title="Hide toolbox" onClick={() => panel('left', false)}><PanelLeftClose /></IconButton>
        </div>
        <div className="fb-search"><Search size={16} />
          <Input type="search" ref={search} aria-label="Search fields" placeholder="Search fields" value={query} onChange={e => setQuery(e.target.value)} />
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
          {!tools.some(match) && <p>No matching fields.</p>}
        </div>
      </aside>}
      <div className="fb-stage" data-mode={mode}>
        {build && <>
          <IconButton title="Show toolbox" className="fb-show-left" onClick={() => panel('left', true)}><PanelLeftOpen /></IconButton>
          <IconButton title="Show properties" className="fb-show-right" onClick={() => panel('right', true)}><PanelRightOpen /></IconButton>
        </>}
        {mode !== 'Code' && <div className="fb-stage-tools">
          <div className="fb-float">
            {(Object.keys(devices) as (keyof typeof devices)[]).map(name => {
              const Icon = devices[name]
              return <IconButton key={name} title={name} aria-pressed={device === name} onClick={() => setDevice(name)}><Icon /></IconButton>
            })}
            <span className="fb-sep" />
            <IconButton title="Zoom out" disabled={zoom <= 50} onClick={() => setZoom(zoom - 10)}><Minus /></IconButton>
            <button type="button" title="Reset zoom" onClick={() => setZoom(100)}>{zoom}%</button>
            <IconButton title="Zoom in" disabled={zoom >= 150} onClick={() => setZoom(zoom + 10)}><Plus /></IconButton>
            {build && <><span className="fb-sep" />
              <IconButton title={'Grid guides (' + columnsOf(schema) + ' columns)'} aria-pressed={guides} onClick={() => setGuides(!guides)}><Grid3X3 /></IconButton>
            </>}
          </div>
        </div>}
        {mode === 'Code' ? <div className="fb-code">
          <div className="fb-line"><h2>Form JSON</h2><IconButton title="Copy JSON" onClick={() => copyJson(draft)}><Copy /></IconButton></div>
          <Textarea dir="ltr" spellCheck={false} aria-label="Form JSON" value={draft} onChange={e => { setDraft(e.target.value); setCodeError('') }} />
          {codeError && <p role="alert">{codeError}</p>}
          {!dirty && issues.map(i => <p role="status" key={i.path + i.message}>{i.path} – {i.message}</p>)}
          <div className="fb-actions">
            <Button variant="outline" disabled={!dirty} onClick={() => { setDraft(serialize(schema)); setCodeError('') }}>Discard edits</Button>
            <Button onClick={() => {
              try {
                const next = readSchema(draft, registered)
                edit(next, null); setMode('Build'); setCodeError(''); announce('Schema applied')
              } catch (e) { setCodeError(e instanceof Error ? e.message : 'Invalid JSON') }
            }}>Apply JSON</Button>
          </div>
        </div> : <div className="fb-scroll" onClick={e => { if (e.target === e.currentTarget && build) { setFormTab(true); setId(null) } }}
          onDragOver={e => { if (dragging) e.preventDefault() }} onDrop={e => { e.preventDefault(); if (dragging) drop({ parent: null, index: schema.fields.length }) }}>
          {errors.length > 0 && <button className="fb-warning" type="button" onClick={() => switchMode('Code')}>{errors[0].path} – {errors[0].message} Edit JSON</button>}
          {!build && hasRequests && !enablePreviewRequests && <p className="fb-warning">API requests are disabled in this preview.</p>}
          <div className="fb-sheet" data-device={device} style={{ zoom: zoom / 100 }}>
            {build ? <Canvas schema={schema} art={showArt} selected={formTab ? undefined : selected} select={select}
              drag={(e, id) => drag(e, { id })} drop={drop} dragging={!!dragging} resizeField={edit} duplicate={copy} erase={erase}
              row={n => add('container', { parent: null, index: schema.fields.length }, n)} chooseTool={focusToolbox} guides={guides} /> :
              errors.length ? <p>Correct the schema before previewing it.</p> :
              <Preview key={schema.formId} schema={schema} art={showArt} enabled={enablePreviewRequests} previewProps={previewProps} showValues={showPreviewValues} />}
          </div>
        </div>}
      </div>
      {build && <aside className="fb-right" aria-label="Properties">
        <div className="fb-panel-head"><h2>Properties</h2>
          <IconButton title="Hide properties" onClick={() => panel('right', false)}><PanelRightClose /></IconButton>
        </div>
        <div className="fb-tabs">
          <Button variant="ghost" aria-pressed={!formTab && !!selected} disabled={!all.length} onClick={() => {
            if (!selected) setId(all[0]?.field.fieldId); setFormTab(false)
          }}><SlidersHorizontal />Field</Button>
          <Button variant="ghost" aria-pressed={formTab || !selected} onClick={() => setFormTab(true)}><Settings2 />Form</Button>
        </div>
        <div className="fb-inspect" key={formTab ? 'form' : 'field-' + id}>
          <Inspector schema={schema} selected={formTab ? undefined : selected} tools={tools} edit={edit} move={move}
            copy={copy} erase={erase} code={() => switchMode('Code')} />
        </div>
      </aside>}
      {drawer && <button type="button" className="fb-backdrop" aria-label="Close panel" onClick={() => setDrawer(null)} />}
    </div>
    <div className="fb-toast" role="status">{notice}</div>
    <dialog ref={reset} className="fb-dialog">
      <div className="fb-line"><h2>Start a new form?</h2><IconButton title="Close" onClick={() => reset.current?.close()}><X /></IconButton></div>
      <p>The current form will be replaced. You can undo this change.</p>
      <div className="fb-actions"><Button variant="outline" onClick={() => reset.current?.close()}>Cancel</Button>
        <Button onClick={() => { edit(createForm(), null); reset.current?.close(); setMode('Build') }}>New form</Button></div>
    </dialog>
  </div>
}
