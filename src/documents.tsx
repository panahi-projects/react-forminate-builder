import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, Files, FileText, X } from 'lucide-react'
import { readSchema, type Schema } from './schema.js'
import { useI18n } from './i18n.js'
import { Button, IconButton, Input } from './ui.js'

export type FormLoader = (signal: AbortSignal) => Promise<unknown>

export type GalleryForm = {
  id: string
  title: string
  status: 'draft' | 'saved'
} & ({ schema: Schema; load?: never } | { load: FormLoader; schema?: never })

async function loadSchema(load: FormLoader, signal: AbortSignal, types: string[]) {
  const data = await load(signal)
  signal.throwIfAborted()
  return readSchema(typeof data === 'string' ? data : JSON.stringify(data), types)
}

interface SourceProps {
  compact?: boolean
  load: FormLoader
  types: string[]
  onLoad?: (schema: Schema) => void
  children: (schema: Schema) => ReactNode
}

export function FormSource({ compact, load, types, onLoad, children }: SourceProps) {
  const { t, dir, locale } = useI18n()
  const [schema, setSchema] = useState<Schema>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const source = useRef({ load, types, onLoad })
  useEffect(() => {
    source.current = { load, types, onLoad }
  })
  useEffect(() => {
    const controller = new AbortController()
    const { load, types } = source.current
    loadSchema(load, controller.signal, types).then(next => {
      if (controller.signal.aborted) return
      setSchema(next)
      source.current.onLoad?.(next)
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true)
    })
    return () => controller.abort()
  }, [attempt])
  if (schema) return children(schema)
  return <div className="fb-root fb-source" data-compact={compact || undefined} lang={locale} dir={dir}>
    {failed ? <>
      <p role="alert">{t('Could not load form.')}</p>
      <Button onClick={() => { setFailed(false); setAttempt(attempt + 1) }}>{t('Retry')}</Button>
    </> : <p role="status">{t('Loading form…')}</p>}
  </div>
}

interface GalleryProps {
  forms: readonly GalleryForm[]
  types: string[]
  disabled: boolean
  onOpen: (schema: Schema) => void
}

export function Gallery({ forms, types, disabled, onOpen }: GalleryProps) {
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  const request = useRef<AbortController | null>(null)
  const [search, setSearch] = useState('')
  const [pending, setPending] = useState<string>()
  const [failed, setFailed] = useState(false)
  useEffect(() => () => request.current?.abort(), [])

  function cancel() {
    request.current?.abort()
    setPending(undefined)
    setFailed(false)
    setSearch('')
  }

  async function open(item: GalleryForm) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setFailed(false)
    setPending(item.id)
    try {
      const load = item.load ?? (async () => item.schema)
      const next = await loadSchema(load, controller.signal, types)
      if (!controller.signal.aborted && dialog.current?.open) {
        onOpen(next)
        dialog.current.close()
      }
    } catch {
      if (!controller.signal.aborted) setFailed(true)
    } finally {
      if (!controller.signal.aborted) setPending(undefined)
    }
  }

  const filtered = forms.filter(item => item.title.toLowerCase().includes(search.trim().toLowerCase()))
  return <>
    <IconButton title={t('Form gallery')} disabled={disabled} onClick={() => dialog.current?.showModal()}><Files /></IconButton>
    <dialog ref={dialog} onClose={cancel} aria-label={t('Form gallery')} className="fb-dialog fb-gallery">
      <div className="fb-line"><h2>{t('Form gallery')}</h2>
        <IconButton title={t('Close')} onClick={() => dialog.current?.close()}><X /></IconButton>
      </div>
      <Input type="search" aria-label={t('Search forms')} placeholder={t('Search forms')}
        value={search} onChange={event => setSearch(event.target.value)} />
      {failed && <p role="alert">{t('Could not load form.')}</p>}
      <div className="fb-documents">
        {filtered.map(item => <button type="button" className="fb-document" key={item.id}
          onClick={() => open(item)} disabled={pending !== undefined}>
          <FileText size={18} />
          <bdi>{item.title}</bdi>
          <span className="fb-badge" data-status={item.status}>
            {pending === item.id ? t('Loading form…') : t(item.status === 'saved' ? 'Saved' : 'Draft')}
          </span>
          <ChevronRight size={16} />
        </button>)}
        {!filtered.length && <p>{t('No forms found.')}</p>}
      </div>
      <p>{t('Opening a form replaces the current document and its history.')}</p>
    </dialog>
  </>
}
