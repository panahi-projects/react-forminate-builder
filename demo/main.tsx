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

function Plane() {
  return <svg viewBox="0 0 170 82" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M2 62c22 8 52 3 55-13 3-17-20-15-17 1 4 22 47 23 69-2" stroke="#a48cf9" strokeWidth="1.7" strokeLinecap="round" strokeDasharray="4 5"/>
    <path d="M78 26 150 7l-30 60-13-24z" fill="#ab95ff"/>
    <path d="m105 35 45-28-30 60-7-25z" fill="#7350ee"/>
    <path d="m105 35 2 19 7-12 36-35z" fill="#4931ba"/>
    <path d="m107 54 7-12 6 8z" fill="#9475fe"/>
    <path d="M114 42 150 7l-19 52z" fill="#815cff"/>
    <path d="M72 4q.8 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8Zm80 46q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7Z" fill="#bba7ff"/>
    <circle cx="87" cy="49" r="2.1" fill="#9674ff"/>
    <circle cx="163" cy="29" r="2.4" fill="#d2c4ff"/>
  </svg>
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
    headerArt={schema.formId === 'contact' ? <Plane /> : undefined}
    onSave={next => storeForm(next, 'saved')}
    onChange={next => {
      setSchema(next)
      try { storeForm(next, 'draft') }
      catch { setStatus('Unsaved') }
    }} />
}

createRoot(document.getElementById('root')!).render(<Demo />)
