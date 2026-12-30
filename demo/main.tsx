import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import { FormBuilder, createForm, readSchema, type FieldActions, type Schema, type GalleryForm, type Locale } from '../src/index.js'
import { rating } from './rating.js'
import { useDemoStyles } from './styles.js'
import 'react-forminate/styles.css'
import '../src/styles.css'
import '../src/history.css'
import '../src/i18n.css'
import '../src/canvas.css'
import '../src/studio.css'

const fieldActions: FieldActions = {
  selectText: {
    onCustomFocus: e => e.target.select?.(),
    onCustomClick: e => e.target.select?.(),
  },
  highlightChange: {
    onCustomChange: e => {
      if (e.target instanceof HTMLElement) e.target.style.backgroundColor = 'var(--fb-lilac)'
    },
  },
}

const example: Schema = {
  ...createForm(),
  title: 'Contact form',
  description: "Have a question? We'd love to hear from you.",
  formId: 'contact',
  fields: [
    { fieldId: 'firstName', type: 'text', label: 'First name', required: true, placeholder: 'Enter first name', gridColumn: 6 },
    { fieldId: 'lastName', type: 'text', label: 'Last name', required: true, placeholder: 'Enter last name', gridColumn: 6 },
    { fieldId: 'email', type: 'email', label: 'Email address', required: true, placeholder: 'you@example.com', gridColumn: 12, validation: [{ type: 'email' }] },
    { fieldId: 'subject', type: 'select', label: 'Subject', placeholder: 'Select a subject', gridColumn: 12, options: ['General inquiry', 'Support', 'Partnership', 'Feedback', 'Other'] },
    { fieldId: 'message', type: 'textarea', label: 'Message', required: true, placeholder: 'Type your message here…', gridColumn: 12, rows: 4 },
  ],
  options: { ...createForm().options, submit: { text: 'Send message' } },
}

const key = 'forminate-demo-v1'
function initial() {
  try {
    const saved = localStorage.getItem(key)
    if (saved) return readSchema(saved)
  } catch { return example }
  return example
}

const libraryKey = 'forminate-demo-library-v1'

function readLibrary(): GalleryForm[] {
  try {
    const stored = JSON.parse(localStorage.getItem(libraryKey) ?? '[]')
    if (!Array.isArray(stored)) return []
    return stored.filter(item => item && typeof item.title === 'string' && item.schema)
  } catch { return [] }
}

async function loadFeedback(signal: AbortSignal) {
  const response = await fetch('/feedback.json', { signal })
  if (!response.ok) throw new Error('Unable to fetch feedback form')
  return response.json()
}

function Demo() {
  const [schema, setSchema] = useState(initial)
  const styles = useDemoStyles(schema.formId)
  const [locale, setLocale] = useState<Locale>('en')
  const [library, setLibrary] = useState(readLibrary)
  const [status, setStatus] = useState('Draft')
  const gallery: GalleryForm[] = [
    ...library,
    { id: 'template', title: 'Contact form', status: 'saved', schema: example },
    { id: 'feedback', title: 'Product feedback', status: 'saved', load: loadFeedback },
  ]

  function storeForm(next: Schema, status: 'draft' | 'saved') {
    const id = status + '-' + next.formId
    const item = { id, title: next.title || next.formId, status, schema: next }
    const entries = [item, ...library.filter(entry => entry.id !== id)]
    localStorage.setItem(libraryKey, JSON.stringify(entries))
    localStorage.setItem(key, JSON.stringify(next))
    setLibrary(entries)
    setStatus(status === 'saved' ? 'Saved' : 'Draft')
  }

  return <FormBuilder {...styles} className="demo" value={schema} defaultSelectedField="email" saveStatus={status} showPreviewValues
    locale={locale} onLocaleChange={setLocale} gallery={gallery} fieldActions={fieldActions}
    customTools={[locale === 'fa' ? { ...rating, name: 'امتیاز' } : rating]}
    headerArtId={schema.formId === 'contact' ? 'paper-plane' : undefined}
    onSave={(next, bundle) => {
      localStorage.setItem('forminate-demo-bundle-v1', JSON.stringify(bundle))
      storeForm(next, 'saved')
    }}
    onChange={next => {
      setSchema(next)
      try { storeForm(next, 'draft') }
      catch { setStatus('Unsaved') }
    }} />
}

createRoot(document.getElementById('root')!).render(<Demo />)
