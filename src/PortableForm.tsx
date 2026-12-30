"use client"

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { FormBundle } from './bundle.js'
import { FormRenderer, type FormRendererProps } from './FormRenderer.js'
import { PaperPlane } from './PaperPlane.js'

export interface PortableFormProps extends Omit<FormRendererProps, 'formData' | 'styleSheets'> {
  bundle: FormBundle
  artwork?: Record<string, ReactNode>
  nonce?: string
}

export function PortableForm({ bundle, locale, headerArt, artwork, nonce, ...props }: PortableFormProps) {
  const host = useRef<HTMLDivElement>(null)
  const [root, setRoot] = useState<ShadowRoot>()
  const [css, setCss] = useState<typeof import('./portableStyles.js')>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const el = host.current!
    setRoot(el.shadowRoot ?? el.attachShadow({ mode: 'open' }))
    import('./portableStyles.js').then(setCss, () => setFailed(true))
  }, [])
  const id = bundle.headerArtId
  const art = headerArt ?? (id && artwork && Object.hasOwn(artwork, id) ? artwork[id] :
    id === 'paper-plane' ? <PaperPlane /> : undefined)
  const lang = locale ?? bundle.locale
  return <div ref={host} data-form-host="" aria-busy={!css && !failed}>
    {css && <style nonce={nonce}>{css.fontFace}</style>}
    {root && createPortal(failed ? <p role="alert">{lang === 'fa' ? 'بارگذاری فرم ناموفق بود.' : 'Could not load form.'}</p>
      : css && <>
        <style nonce={nonce}>{css.styles}</style>
        <div className="fb-root fb-portable" dir={lang === 'fa' ? 'rtl' : 'ltr'} lang={lang}>
          <div className="fb-sheet">
            <FormRenderer key={bundle.schema.formId} {...props} nonce={nonce} locale={lang} headerArt={art}
              formData={bundle.schema} styleSheets={bundle.styleSheets} />
          </div>
        </div>
      </>, root)}
  </div>
}
