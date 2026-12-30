import { readSchema, type Schema } from './schema.js'
import type { StyleFile, StyleLibrary } from './styleLibrary.js'
import type { Locale } from './i18n.js'

export type FormBundle = {
  format: 'react-forminate-builder/1'
  schema: Schema
  styleSheets: StyleLibrary
  locale: Locale
  headerArtId?: string
}

function enabled(files: StyleFile[]) {
  return files.filter(f => !f.disabled).map(({ name, css }) => ({ name, css }))
}

export function createFormBundle(schema: Schema, styles: StyleLibrary, locale: Locale, headerArtId?: string): FormBundle {
  return {
    format: 'react-forminate-builder/1', schema, locale, headerArtId,
    styleSheets: { project: enabled(styles.project), form: enabled(styles.form) },
  }
}

export function readFormBundle(json: string, customTypes: string[] = []): FormBundle {
  const data = JSON.parse(json)
  if (data?.format !== 'react-forminate-builder/1' || !['en','fa'].includes(data.locale) ||
    (data.headerArtId !== undefined && typeof data.headerArtId !== 'string')) throw Error('Invalid form package')
  for (const scope of ['project', 'form']) {
    const files = data.styleSheets?.[scope]
    if (!Array.isArray(files) || !files.every(f => typeof f?.name === 'string' && typeof f.css === 'string')) {
      throw Error('Invalid form stylesheets')
    }
  }
  return createFormBundle(readSchema(JSON.stringify(data.schema), customTypes), data.styleSheets, data.locale, data.headerArtId)
}
