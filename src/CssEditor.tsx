import { useEffect, useRef } from 'react'
import { basicSetup } from 'codemirror'
import { EditorView } from '@codemirror/view'
import { EditorState } from '@codemirror/state'
import { css, cssLanguage } from '@codemirror/lang-css'

export default function CssEditor({ label, value, change, inline }: {
  inline?: boolean; label: string; value: string; change: (text: string) => void
}) {
  const parent = useRef<HTMLDivElement>(null)
  const editor = useRef<EditorView | null>(null)
  const update = useRef(change)
  const initial = useRef(value)
  useEffect(() => { update.current = change; initial.current = value }, [change, value])
  useEffect(() => {
    const view = new EditorView({
      parent: parent.current!,
      state: EditorState.create({
        doc: initial.current,
        extensions: [
          basicSetup, inline ? cssLanguage.configure({ top: 'Styles' }) : css(), EditorView.lineWrapping,
          EditorView.contentAttributes.of({ 'aria-label': label, spellcheck: 'false' }),
          EditorView.updateListener.of(event => {
            if (event.docChanged) update.current(event.state.doc.toString())
          }),
        ],
      }),
    })
    editor.current = view
    return () => { editor.current = null; view.destroy() }
  }, [label, inline])
  useEffect(() => {
    const view = editor.current
    if (view && view.state.doc.toString() !== value) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } })
    }
  }, [value, label])
  return <div dir="ltr" className="fb-css-editor" ref={parent} onKeyDown={e => e.stopPropagation()} />
}
