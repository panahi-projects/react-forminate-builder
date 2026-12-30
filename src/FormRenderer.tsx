"use client"

import { Component, useMemo, type CSSProperties, type ReactNode } from 'react'
import { DynamicForm, type DynamicFormType } from 'react-forminate'
import { bindActions, type FieldActions } from './FieldBehavior.js'
import type { Schema } from './schema.js'
import { I18nProvider, useI18n, type Locale, type Messages } from './i18n.js'

export interface FormRendererProps extends DynamicFormType {
  fieldActions?: FieldActions
  locale?: Locale
  messages?: Messages
  headerArt?: ReactNode
  configure?: (schema: Schema) => Schema
  className?: string
}

export function Heading({ schema, art }: { schema: Schema; art?: ReactNode }) {
  if (!schema.title && !schema.description && !art) return null
  return <div className="fb-heading">
    <div>{schema.title && <h2>{schema.title}</h2>}{schema.description && <p>{schema.description}</p>}</div>
    {art && <div aria-hidden="true" className="fb-art">{art}</div>}
  </div>
}

class Boundary extends Component<{ children: ReactNode; schema: Schema; errorText: string }, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() { return { error: true } }
  componentDidUpdate(prev: { schema: Schema }) {
    if (this.state.error && prev.schema !== this.props.schema) this.setState({ error: false })
  }
  render() {
    return this.state.error ? <p role="alert">{this.props.errorText}</p> : this.props.children
  }
}

export function FormRenderer({ locale, messages, ...props }: FormRendererProps) {
  const current = useI18n()
  if (!locale && !messages) return <RenderedForm {...props} />
  return <I18nProvider locale={locale ?? current.locale} messages={messages}>
    <RenderedForm {...props} />
  </I18nProvider>
}

function RenderedForm({ headerArt, className = '', configure, formData, fieldActions, allowedOrigins = [], ...props }: FormRendererProps) {
  const { t, dir, locale } = useI18n()
  const schema = useMemo(() => bindActions(configure ? configure(formData) : formData, fieldActions), [configure, formData, fieldActions])
  const layout = schema.options?.layout
  const rowGap = layout?.layoutType === 'grid' ? layout.layoutConfig?.rowGap : undefined
  const style = { '--fb-validation-gap': rowGap || '0px', '--fb-file-label': JSON.stringify(t('Choose file')) } as CSSProperties
  return <div className={'fb-renderer ' + className} style={style} lang={locale} dir={dir}>
    <Heading schema={schema} art={headerArt} />
    <Boundary schema={schema} errorText={t('This form could not render. Check the field settings and schema.')}>
      <DynamicForm {...props} allowedOrigins={allowedOrigins} formData={schema} />
    </Boundary>
  </div>
}
