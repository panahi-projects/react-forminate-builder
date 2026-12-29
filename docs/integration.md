# Integration guide

Import `react-forminate-builder/styles.css` once. In Next.js, render the editor from a client component. The component owns its history. Your application owns the forms, API authorization and storage.

## API and gallery

Supply a function that fetches a trusted schema, checks the response and returns the decoded object or JSON string. For wrapped responses return the schema inside the envelope. Changing `loadKey` discards the previous document and aborts its pending load. The loader runs on mount, retry or a key change. In controlled mode update `value` from `onChange`, including after a load.

```tsx
"use client"

import { FormBuilder, type GalleryForm } from "react-forminate-builder"

function fromApi(id: string) {
  return async (signal: AbortSignal) => {
    const response = await fetch("/api/forms/" + encodeURIComponent(id), { signal })
    if (!response.ok) throw new Error("Unable to load form")
    return response.json()
  }
}

export function Editor({ id, forms }: { id: string; forms: GalleryForm[] }) {
  return (
    <FormBuilder
      loadForm={fromApi(id)}
      loadKey={id}
      gallery={forms}
      onSave={async schema => {
        const response = await fetch("/api/forms/" + encodeURIComponent(schema.formId), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(schema),
        })
        if (!response.ok) throw new Error("Save failed")
      }}
    />
  )
}
```

Omit `gallery` to hide the gallery. To enable it, pass entries with a unique ID, title, status (`saved` or `draft`) and either a `schema` or a `load` callback.

```tsx
const forms: GalleryForm[] = [
  { id: "survey", title: "Survey", status: "saved", load: fromApi("survey") },
  { id: "contact-draft", title: "Contact", status: "draft", schema: draft },
]
```

Opening a gallery item checks the schema before switching documents. Save pending edits first or persist drafts through `onChange`. The demo stores one draft and one saved version per form ID in this browser. Give each form a distinct ID under **Properties → Form**.

## Custom components

Register each custom type once at module scope using the same React Forminate installation as the renderer. Load the registration module on pages that display saved forms too. Use a unique type name. A static, noninteractive `designPreview` is optional. The runtime component receives field props and can use native React Forminate hooks.

```tsx
"use client"

import { useField } from "react-forminate"
import { FormBuilder, registerBuilderField, type Field } from "react-forminate-builder"

function ColorPicker(field: Field) {
  const { fieldValue, setValue, isDisable } = useField(field)
  return <input type="color" id={field.fieldId} disabled={!!isDisable}
    value={String(fieldValue || "#7047eb")}
    onChange={event => setValue(field.fieldId, event.target.value)} />
}

const color = registerBuilderField({
  type: "brandColor",
  name: "Brand color",
  designPreview: <span>🎨</span>,
}, ColorPicker)

export function Designer() {
  return <FormBuilder customTools={[color]} />
}
```

The exported schema stores the type and field settings. React components stay in application code. See [the rating component](../demo/rating.tsx) for a working example.

## Localization

Set `locale="fa"` for Persian and RTL or `locale="en"` for English on either component. Supply `onLocaleChange={setLocale}` with the current locale to show the editor language switch. Override individual messages with `messages={{ Toolbox: "ابزارها" }}`. Existing form content keeps its authored language. Custom tools supply their own names. Built-in runtime messages that require additional upstream support are tracked in [React Forminate #67](https://github.com/panahi-projects/react-forminate/issues/67).

## Dynamic options and runtime configuration

For a dropdown, set **API options → Endpoint** to a trusted route such as `/api/countries` returning strings or label/value objects. Configure a result path for nested responses. Build never loads options from the network. Enable requests in Preview only for trusted definitions.

```tsx
<FormBuilder
  enablePreviewRequests
  previewProps={{ allowedOrigins: ["https://api.example.com"] }}
/>
```

By default the renderer allows the page's own origin. Allow additional origins on the outermost provider. Custom fetchers must enforce their own restrictions. Check fields, styles, patterns, endpoints and HTTP methods before accepting a schema from another party. Schema validation alone does not isolate untrusted content.

Keep functions, React components and regular expressions in application code. To attach a computed value or handler, pass a function to `FormRenderer` as `configure` and to `FormBuilder` as `previewProps.configure`. Return a new schema so the stored definition remains serializable.

```tsx
import type { Schema } from "react-forminate-builder"

export function configure(schema: Schema): Schema {
  return {
    ...schema,
    fields: schema.fields.map(field =>
      field.fieldId === "company"
        ? { ...field, visibility: ({ values }) => values.accountType === "business" }
        : field
    ),
  }
}
```

## Editor reference

| Prop | Behavior |
| --- | --- |
| `onExport` | Receives the schema when the user downloads JSON |
| `defaultSelectedField` | Opens the inspector on the specified field ID |
| `brand`, `headerArt` | Replace the full editor logo or supply a decorative form heading |
| `saveStatus` | Displays a host-managed save status in the full editor |
| `className` | Styles the editor root, including variables such as `--fb-accent` and `--fb-font` |

With focus inside the editor, press `/` to search the toolbox, `Ctrl/Cmd+Z` to undo, and `Ctrl+Y` or `Ctrl/Cmd+Shift+Z` to redo. History lists the last 30 changes. With a field selected, use `Alt+↑/↓` to move it, `Ctrl/Cmd+D` to duplicate it or Delete to remove it. The deletion toast offers undo for eight seconds.

## Test a local build

Run `npm run typecheck`, `npm test`, `npm run test:browser` and `npm run build:demo` in the repository. Set `CHROME_PATH` if the browser tests need a custom Chrome executable. Run `npm pack` to build an installable archive. In another React project, run `npm install /path/to/the-generated.tgz react-forminate@^1.3.1` with the path printed by the pack command.
