import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUpRight, Braces, ChevronDown, Monitor, Smartphone, Tablet } from 'lucide-react'
import { FormBuilder, createForm, readSchema, type Locale, type Schema } from '../src/index.js'
import '@fontsource-variable/inter/index.css'
import 'react-forminate/styles.css'
import '../src/styles.css'
import '../src/history.css'
import '../src/i18n.css'
import '../src/canvas.css'
import '../src/compact.css'
import '../src/studio.css'
import './compact.css'
import { useDemoStyles } from './styles.js'

const storageKey = 'forminate-demo-compact-v1'
const sizes = { 1024: Monitor, 760: Tablet, 390: Smartphone }

function initialForm(): Schema {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved) return readSchema(saved)
  } catch { /* The example also works with storage disabled. */ }
  const form = createForm()
  return {
    ...form, formId: 'access-request', title: 'Access request',
    description: 'Tell us which workspace you need access to.',
    fields: [
      { type: 'text', fieldId: 'name', label: 'Full name', placeholder: 'Your name', required: true, gridColumn: 6 },
      { type: 'email', fieldId: 'email', label: 'Work email', placeholder: 'you@company.com', required: true, gridColumn: 6 },
      { type: 'select', fieldId: 'workspace', label: 'Workspace', placeholder: 'Select a workspace', options: ['Design', 'Engineering', 'Marketing'], gridColumn: 12 },
      { type: 'textarea', fieldId: 'reason', label: 'Reason for access', placeholder: 'What will you be working on?', rows: 2, gridColumn: 12 },
    ],
    options: { ...form.options, submit: { text: 'Request access' } },
  }
}

function CompactDemo() {
  const [locale, setLocale] = useState<Locale>('en')
  const [width, setWidth] = useState(1024)
  const [saved, setSaved] = useState(initialForm)
  const [draft, setDraft] = useState(saved)
  const styles = useDemoStyles(draft.formId)
  const fa = locale === 'fa'
  return <section className="compact-demo" lang={locale} dir={fa ? 'rtl' : 'ltr'}>
    <header>
      <h1><svg viewBox="0 0 34 36" aria-hidden="true"><path fill="currentColor" d="M3 3h28l-6 8H3zm0 11h20l-6 8H3zm0 11h12l-6 7H3z" /></svg>
        {fa ? 'فرم‌ساز فشرده' : 'Compact builder'}</h1>
      <a href="./">{fa ? 'فرم‌ساز کامل' : 'Full builder'}<ArrowUpRight size={16} /></a>
    </header>
    <div className="demo-sizes" aria-label={fa ? 'عرض ویرایشگر' : 'Editor width'} role="group">
      {Object.entries(sizes).reverse().map(([size, Icon]) =>
        <button key={size} type="button" aria-pressed={width === +size} onClick={() => setWidth(+size)}>
          <Icon size={16} /><bdi dir="ltr">{size} px</bdi>
        </button>)}
    </div>
    <div className="demo-host" style={{ maxWidth: width }}>
      <FormBuilder {...styles} compact locale={locale} onLocaleChange={setLocale} value={draft} onChange={setDraft}
        onSave={schema => {
          localStorage.setItem(storageKey, JSON.stringify(schema))
          setSaved(schema)
        }} />
    </div>
    <details className="demo-output">
      <summary><Braces size={16} />{fa ? 'خروجی ذخیره‌شده' : 'Saved JSON'}<ChevronDown size={14} />
        {draft !== saved && <span>{fa ? 'تغییرات ذخیره نشده' : 'Unsaved changes'}</span>}
      </summary>
      <pre dir="ltr">{JSON.stringify(saved, null, 2)}</pre>
    </details>
  </section>
}

createRoot(document.getElementById('root')!).render(<CompactDemo />)
