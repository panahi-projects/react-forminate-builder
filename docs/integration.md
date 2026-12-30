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

## Portable form packages

Use **Export → Download form package** to download a versioned `.form.json` containing the schema, locale, artwork ID and a snapshot of enabled project and form CSS. Only include CSS that can be shared with the destination. **Download JSON**, **Copy JSON** and **Code** keep the upstream schema format. The builder’s JSON importer reads that plain schema.

The first argument to `onSave` and `onExport` remains the schema. The second is a `FormBundle`. Store it alongside editable documents, or call `createFormBundle(schema, library, locale, headerArtId)` to take a snapshot yourself.

```tsx
import { FormBuilder } from "react-forminate-builder"
import "react-forminate-builder/styles.css"

export function Editor() {
  return <FormBuilder headerArtId="paper-plane" onSave={async (schema, bundle) => {
    const response = await fetch("/api/forms/" + encodeURIComponent(schema.formId), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bundle)
    })
    if (!response.ok) throw new Error("Save failed")
  }} />
}
```

On the destination page, install the same builder and peer dependency versions. Use a client component in Next.js. The portable renderer loads its own styles and Latin Inter font when mounted. It uses a Shadow DOM boundary so the page’s selectors cannot restyle the form controls. The host still controls available width and the surrounding layout. The responsive heading hides decorative art on narrow forms.

```tsx
"use client"

import { useMemo } from "react"
import { PortableForm, readFormBundle } from "react-forminate-builder"

export function PublishedForm({ json }: { json: string }) {
  const bundle = useMemo(() => readFormBundle(json), [json])
  return <PortableForm bundle={bundle} onSubmit={async (values, valid) => {
    if (!valid) return
    const response = await fetch("/api/responses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(values)
    })
    if (!response.ok) throw new Error("Submission failed")
  }} />
}
```

The package references built-in theme CSS supplied by the installed builder. It contains no executable script. Shadow DOM isolates styles and does not make untrusted schemas safe. Validate the source, permissions and endpoints before rendering a package. If your CSP requires it, pass a style `nonce` and allow the packaged font under `font-src`.

The contact demo uses the built-in `headerArtId="paper-plane"`. For your own logo, pass `headerArtId="brand"` and `headerArt={<Logo />}` to the builder, then supply `artwork={{ brand: <Logo /> }}` to `PortableForm`. React elements, functions, custom fields and external assets stay in application code. Register custom fields on both pages and pass their type names as the second argument to `readFormBundle`. Supply the same `fieldActions`, translations, fonts and custom CSS as applicable. Global CSS from a host application does not enter the shadow root. Include custom classes in **Styles → Files**.

To reopen a package programmatically, supply its `schema`, `styleSheets`, `locale` and `headerArtId` through the corresponding builder props (`value` for the schema). Keep changes to controlled props in host state. Decide explicitly whether to merge a snapshot’s shared styles into a live project.

## Styles, files and design systems

Open **Styles → Files** to create, rename, import, disable or remove CSS files. Choose **Project** for shared files and **This form** for overrides. Form files come last in the cascade. Enabled files supply class suggestions. Enter or Tab accepts a suggestion, Space adds the exact class you typed, and Backspace removes the last chip when the input is empty.

In **Build → Field → Appearance**, select a part such as the label, help text, wrapper or error. Choose classes or open **Inline CSS** and enter declarations such as `color: navy; padding-inline: 8px;`. Click **Apply CSS** before changing elements. **Edit with preview** opens the selected part in **Styles → Element**. Build keeps its selection and drag controls independent of author CSS. Styles and Preview show the real form.

The form JSON contains class names, inline styles and `options.theme`. Keep the CSS library alongside the schema. Without props the builder remembers files while mounted, keyed by form ID for local files. For persistence, provide both `styleSheets` and `onStyleSheetsChange`. Save the project list once per project and the form list separately for each stable form ID. Supply the same lists to the renderer.

```tsx
import { useState } from "react"
import { FormBuilder, FormRenderer, type Schema, type StyleLibrary } from "react-forminate-builder"

export function Designer({ initial, files }: { initial: Schema; files: StyleLibrary }) {
  const [schema, setSchema] = useState(initial)
  const [library, setLibrary] = useState(files)
  const [editing, setEditing] = useState(true)

  return <>
    <button onClick={() => setEditing(!editing)}>{editing ? "View form" : "Edit form"}</button>
    {editing
      ? <FormBuilder value={schema} onChange={setSchema} styleSheets={library}
          onStyleSheetsChange={(next, formId) => {
            setLibrary(next)
            // Persist next.project by project ID and next.form by formId in your storage.
          }}
          designSystems={{
            Storefront: { classNames: { label: "shop-label", input: "shop-input" },
              fields: { select: { input: "shop-select" } } }
          }} />
      : <FormRenderer formData={schema} styleSheets={library} />}
  </>
}
```

**Styles → Theme** applies a preset or edits individual class slots. The default shadcn/ui appearance, React Forminate, Material Design, Bootstrap, Tailwind CSS and Ant Design presets ship with the builder. The framework presets use scoped CSS for native controls. Include extra utilities or your custom theme in Files. Use the upstream `FormThemeProvider` or a custom field registry for React controls.

**Visual styles** includes text and background colors, font size, corner radius, alignment, spacing, position and offsets. Select **Required mark** to adjust the asterisk independently. The builder stores its CSS variables in the label styles. **Form → Submit button** also has visual styles. For button fields, use **Button icon** for text or a symbol such as ✦, then set size, side and colors.

In an empty stylesheet, **Insert header styles** gives you editable selectors for the title, description and existing artwork. Adjust `max-width`, `order` and `hue-rotate()` to change the illustration. Native schema support for [header artwork](https://github.com/panahi-projects/react-forminate/issues/73) and [built-in control icons](https://github.com/panahi-projects/react-forminate/issues/75) is tracked upstream.

Use trusted CSS. Files use native CSS nesting and `@scope` in modern browsers. The editor skips external URLs, imports and unsupported rules such as font faces and keyframes. Load fonts, framework resets and external assets through the host. Selector scoping is not a security boundary. Inline styles accept declarations without selectors or `!important`. File edits use the code editor’s undo history and are separate from form history.

## Events, attributes and conditions

Use **Field → HTML attributes** for supported attributes, including `data-*` and `aria-*`. For behavior, pass an allowlist of named functions in `fieldActions`. Choose a supported event and its function under **Field → Events**. The JSON stores names under `field.meta.builderActions`. Unknown actions stay inactive. Register the same actions on the builder and renderer. Preview can run registered actions even when built-in preview requests are disabled. Provide read-only mock actions to the builder when needed.

For example, register this hook’s result as `fieldActions` and select `lookupCustomer` for the `customer` field’s `onCustomChange`. The host owns the API, cancellation and display of results.

```tsx
import { useEffect, useState } from "react"
import type { FieldActions } from "react-forminate-builder"

function useCustomerActions(report: (matches: string[]) => void): FieldActions {
  const [query, setQuery] = useState("")
  useEffect(() => {
    if (query.length < 2) {
      report([])
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/customers?q=" + encodeURIComponent(query), {
          signal: controller.signal
        })
        if (!response.ok) throw new Error("Lookup failed")
        const data: unknown = await response.json()
        if (!controller.signal.aborted && Array.isArray(data)) {
          report(data.filter((name): name is string => typeof name === "string"))
        }
      } catch {
        if (!controller.signal.aborted) report([])
      }
    }, 300)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query, report])

  return {
    lookupCustomer: {
      onCustomChange(event, id) {
        if (id === "customer") setQuery(String(event.target.value).trim())
      }
    }
  }
}
```

Use a stable callback such as a React state setter for `report`. Field debounce delays revalidation and dependent option loads. It inherits the form setting, defaults to 500 ms and accepts zero. Change handlers run immediately, so the example delays the lookup separately. Native [search suggestions](https://github.com/panahi-projects/react-forminate/issues/68) and [JSON event-to-API actions](https://github.com/panahi-projects/react-forminate/issues/69) are upstream requests.

In **Conditions**, combine checks with **Match all** or **Match any**, add nested groups and use **Negate** to invert a check or group. Use Preview to test visibility, required state, disabled fields and submit availability.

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
