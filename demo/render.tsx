import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { PortableForm, readFormBundle } from '../src/index.js'
import { offlineSchema } from '../src/schema.js'
import './rating.js'

function preview(json: string) {
  const bundle = readFormBundle(json, ['rating'])
  return { ...bundle, schema: offlineSchema(bundle.schema) }
}

function initial() {
  try {
    const saved = localStorage.getItem('forminate-demo-bundle-v1')
    if (saved) return preview(saved)
  } catch { return undefined }
}

function Page() {
  const [bundle, setBundle] = useState(initial)
  const [error, setError] = useState(false)
  const fa = bundle?.locale === 'fa'
  return <>
    <nav dir={fa ? 'rtl' : 'ltr'}>
      <a href="./">{fa ? 'فرم‌ساز' : 'Form builder'}</a>
      <label>{fa ? 'باز کردن بستهٔ فرم' : 'Open form package'}
        <input type="file" accept=".json" onChange={async e => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (!file) return
          try { setBundle(preview(await file.text())); setError(false) }
          catch { setError(true) }
        }} />
      </label>
    </nav>
    {error && <p role="alert">{fa ? 'بستهٔ فرم نامعتبر است.' : 'Invalid form package.'}</p>}
    {bundle ? <PortableForm bundle={bundle} /> : <p>Save a form in the builder or open a trusted .form.json file.</p>}
  </>
}

createRoot(document.getElementById('root')!).render(<Page />)
