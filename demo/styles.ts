import 'virtual:demo-themes.css'
import { useMemo, useState } from 'react'
import type { StyleLibrary, StyleFile } from '../src/index.js'

type Store = { project: StyleFile[]; forms: Record<string, StyleFile[]> }
const key = 'forminate-demo-styles-v1'

function read(): Store {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (Array.isArray(value?.project) && value.forms) return value
  } catch {}
  return { project: [], forms: {} }
}

export function useDemoStyles(formId: string) {
  const [store, setStore] = useState(read)
  const styleSheets = useMemo(() => ({
    project: store.project, form: Object.hasOwn(store.forms, formId) ? store.forms[formId] : [],
  }), [store, formId])
  function onStyleSheetsChange({ project, form }: StyleLibrary, id: string) {
    const next = { project, forms: { ...store.forms, [id]: form } }
    setStore(next)
    try { localStorage.setItem(key, JSON.stringify(next)) }
    catch { window.alert('CSS could not be saved in this browser.') }
  }
  return { styleSheets, onStyleSheetsChange }
}
