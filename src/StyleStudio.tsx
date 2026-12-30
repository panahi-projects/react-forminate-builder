import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { CodeXml, Eye, FileCode2, FilePlus2, Plus, Trash2, Upload, X } from 'lucide-react'
import { Button, IconButton, Input, Switch } from './ui.js'
import { useI18n } from './i18n.js'
import { analyzeSheet, type StyleFile, type StyleLibrary } from './styleLibrary.js'

const Editor = lazy(() => import('./CssEditor.js'))
export function CssInput(props: { label: string; value: string; change: (text: string) => void }) {
  return <Suspense fallback={<p>{props.label}…</p>}><Editor {...props} /></Suspense>
}

type Scope = keyof StyleLibrary
const scopes: Scope[] = ['project', 'form']

function uniqueName(files: StyleFile[], name: string) {
  const stem = name.trim().replace(/\.css$/i, '') || 'style'
  let candidate = stem + '.css', i = 1
  while (files.some(f => f.name === candidate)) candidate = stem + '-' + ++i + '.css'
  return candidate
}

export function StyleStudio({ library, change, children }: {
  library: StyleLibrary; change: (next: StyleLibrary) => void; children: ReactNode
}) {
  const { t, number } = useI18n()
  const [scope, setScope] = useState<Scope>(library.project.length || !library.form.length ? 'project' : 'form')
  const [index, setIndex] = useState(0)
  const [preview, setPreview] = useState(false)
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const files = library[scope]
  const current = files[index]
  const analysis = useMemo(() => analyzeSheet(current?.css ?? ''), [current?.css])
  const version = useRef(0)
  useEffect(() => () => { version.current++ }, [])
  function choose(next: Scope, i: number) {
    setScope(next); setIndex(i); setConfirm(false); setError(''); setPreview(false)
    version.current++
  }
  function patch(value: Partial<StyleFile>) {
    change({ ...library, [scope]: files.map((file, i) => index === i ? { ...file, ...value } : file) })
  }
  function append(additions: StyleFile[]) {
    const next = [...files]
    for (const file of additions) next.push({ ...file, name: uniqueName(next, file.name) })
    change({ ...library, [scope]: next })
    choose(scope, files.length)
  }
  async function upload(items: File[]) {
    if (!items.length) return
    const id = ++version.current
    try {
      if (items.some(item => !/\.css$/i.test(item.name))) throw Error()
      const additions = await Promise.all(items.map(async item => ({ name: item.name, css: await item.text() })))
      if (version.current === id) append(additions)
    } catch { if (version.current === id) setError(t('Could not read the CSS files.')) }
  }
  return <div className="fb-studio" data-preview={preview}>
    <div className="fb-files">
      <h2>{t('Style sheets')}</h2>
      <div className="fb-tabs">
        {scopes.map(s => <Button key={s} variant="ghost" aria-pressed={scope === s} onClick={() => choose(s, 0)}>
          {t(s === 'project' ? 'Project' : 'This form')} <small>{number(library[s].length)}</small>
        </Button>)}
      </div>
      <p>{t(scope === 'project' ? 'Shared by forms in this project.' : 'Applied after the shared styles, only to this form.')}</p>
      <div className="fb-file-actions">
        <Button variant="outline" size="sm" onClick={() => append([{ name: 'style.css', css: '' }])}><Plus />{t('New file')}</Button>
        <Button size="sm" onClick={() => picker.current?.click()}><Upload />{t('Import CSS')}</Button>
      </div>
      <input type="file" hidden ref={picker} accept=".css,text/css" multiple aria-label={t('CSS files')} onChange={e => {
        void upload(Array.from(e.target.files ?? [])); e.target.value = ''
      }} />
      {error && <p role="alert">{error}</p>}
      <div className="fb-file-list">
        {files.map((file, i) => <Button key={i} variant="ghost" size="sm" aria-pressed={i === index}
          onClick={() => choose(scope, i)}><FileCode2 /><bdi>{file.name}</bdi>{file.disabled && <Eye size={12} />}</Button>)}
      </div>
    </div>
    <div className="fb-studio-edit">
      <div className="fb-line">
        <h2>{t('CSS editor')}</h2>
        <Button size="sm" variant="outline" className="fb-studio-toggle" onClick={() => setPreview(!preview)}>
          {preview ? <CodeXml /> : <Eye />}{t(preview ? 'Edit CSS' : 'Preview')}
        </Button>
      </div>
      {current ? <>
        <div className="fb-file-actions">
          <Input dir="ltr" aria-label={t('File name')} key={scope + index} defaultValue={current.name}
            onBlur={e => {
              const name = uniqueName(files.filter((_, i) => i !== index), e.target.value)
              e.target.value = name
              if (name !== current.name) patch({ name })
            }} />
          <Switch aria-label={t('Enable stylesheet')} checked={!current.disabled} onCheckedChange={b => patch({ disabled: !b })} />
          <IconButton title={t('Delete file')} onClick={() => setConfirm(true)}><Trash2 /></IconButton>
        </div>
        {confirm && <div className="fb-line">
          <Button size="xs" variant="destructive" onClick={() => {
            change({ ...library, [scope]: files.filter((_, i) => i !== index) })
            choose(scope, 0)
          }}>{t('Confirm deletion')}</Button>
          <IconButton title={t('Cancel')} onClick={() => setConfirm(false)}><X /></IconButton>
        </div>}
        <CssInput key={scope + index} label={t('CSS editor')} value={current.css} change={css => patch({ css })} />
        {analysis.error ? <p role="alert" dir="ltr">{analysis.error}</p> :
          <p>{t('{count} CSS classes', { count: analysis.classes.length })}</p>}
        {!!analysis.skipped && <p>{t('External resources and unsupported rules are skipped.')}</p>}
      </> : <div className="fb-css-empty"><FilePlus2 />{t('Create a stylesheet or import CSS files to start.')}</div>}
    </div>
    <div className="fb-studio-preview">
      <div className="fb-line"><h2>{t('Preview')}</h2>
        <Button className="fb-studio-toggle" size="sm" variant="outline" onClick={() => setPreview(false)}>{t('Edit CSS')}</Button>
      </div>
      <div className="fb-sheet">{children}</div>
    </div>
  </div>
}
