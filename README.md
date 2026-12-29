# react-forminate-builder

An embeddable React and Next.js editor for [React Forminate](https://react-forminate.netlify.app/). It uses the native schema for editing, preview, export, and rendering. The interface uses locally adapted shadcn/ui components and scoped CSS. Host applications do not need Tailwind or a shadcn CLI setup.

[Integration examples](docs/integration.md) · [Publishing to npm](docs/publishing.md) · [GitHub Actions](https://github.com/panahi-projects/react-forminate-builder/actions)

## Try it locally

Use Node 22.12 or newer for development.

```sh
npm ci
npm run dev
```

Open the [full editor](http://127.0.0.1:5173/) or the [compact demo](http://127.0.0.1:5173/compact.html) on the local dev server. The compact demo lets you change the host width and inspect the JSON returned by **Save**. It uses separate local storage.

The demo keeps drafts and saved versions in local storage. Open the gallery beside Undo to switch documents or try the API-loaded feedback example with a custom rating field. The فارسی switch enables the Persian editor. The library leaves storage to the host app. The paper plane is an example of a host-provided header illustration. It stays outside the JSON.

- Click or drag a toolbox item to add it. Select a field to edit it. Drag the field or the grip to move it. Drop near a side to share a row. The ghost shows the new width, using the remaining columns or splitting a full field. Drop near the top or bottom to reorder vertically. Use the side handles to resize. A branch icon marks conditional fields.
- **Add row** creates a container. Choose a column count, then drag fields inside or use **Add field**. Select the row name to adjust the column count and gap.
- To resize a field inside a group or container, select the child and drag a side handle, focus a handle and press an arrow key, or choose **Field → Layout → Column span**. On a 12-column form, you can set adjacent fields to 5 and 7 columns. The first width change expands a coarser parent grid and scales the other children to match.
- **Properties → Form** controls the overall grid, flex or block layout, submission, and behavior. **Field → Layout** controls column span, row span, and position.
- **Preview** runs the actual form. Submit valid sample data to see the JSON values in the demo. The demo omits password and file fields from that display. It does not store submissions.
- **Code** edits the native JSON. **Export** downloads, copies, imports, or starts a new form. Review imported JSON before applying it.
- While focus is in the editor, use `/` to search, `Ctrl/Cmd+Z` to undo, and `Ctrl+Y` or `Ctrl/Cmd+Shift+Z` to redo. History lets you jump through the last 30 changes. A deletion toast gives you eight seconds to restore a field. On a selected field, use `Alt+↑/↓` to move, `Ctrl/Cmd+D` to duplicate, or Delete to remove. The resize handles support arrow keys.

## Install

After publication, install with `npm install react-forminate-builder react-forminate@^1.3.1`. For local testing, use the archive below.

### Install the local package

Run `npm pack` in this repository. In a React 18+ or Next.js project, install the resulting archive and the compatible peer dependency.

```sh
npm install /path/to/react-forminate-builder-0.1.0.tgz react-forminate@^1.3.1
```

Import the CSS once, for example in a Next.js root layout or a Vite entry point. The package includes the scoped React Forminate styles. Put the editor in a client component. It fills the viewport by default. Override its height using your own class for an embedded panel.

```tsx
"use client"

import { FormBuilder } from "react-forminate-builder"
import "react-forminate-builder/styles.css"

export default function FormBuilderPage() {
  return <FormBuilder />
}
```

## Embed a compact editor

Pass `compact` to fit a panel or dialog with a defined height. The host controls opening, closing and persistence. The toolbox and properties share a sidebar and open as drawers at widths of 680px and below. Preview includes device and zoom controls. Omit `compact` to keep the full editor.

```tsx
"use client"

import { FormBuilder, type Schema } from "react-forminate-builder"
import "react-forminate-builder/styles.css"

type Props = {
  nodeId: string
  initialForm?: Schema
  saveForm: (nodeId: string, schema: Schema) => Promise<void>
}

export function NodeFormEditor({ nodeId, initialForm, saveForm }: Props) {
  return (
    <div style={{ height: "min(70dvh, 640px)" }}>
      <FormBuilder
        compact
        key={nodeId}
        defaultValue={initialForm}
        onSave={schema => saveForm(nodeId, schema)}
      />
    </div>
  )
}
```

Use `value` and `onChange` instead of `defaultValue` to keep a live draft in the host. A distinct `key` per node isolates undo history. Mount the editor outside any enclosing HTML form because Preview renders its own form.

## Load and save a form definition

The editor passes the full schema to `onChange` and `onSave`. Only providing `onSave` adds a Save button. Supply either `defaultValue` for an initial schema or `value` with `onChange` to control it. When switching to a different document, give the editor a new React key to reset its undo history.

```tsx
"use client"

import { useState } from "react"
import { FormBuilder, readSchema } from "react-forminate-builder"

export function Editor({ definition }: { definition: string }) {
  const [schema, setSchema] = useState(() => readSchema(definition))

  return (
    <FormBuilder
      value={schema}
      onChange={setSchema}
      onSave={async next => {
        const response = await fetch("/api/forms/" + encodeURIComponent(next.formId), {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(next),
        })
        if (!response.ok) throw new Error("Save failed")
      }}
    />
  )
}
```

The endpoints in these examples belong to your application. Supply its authentication and request protections. The package includes no server or API credentials.

## Collect responses

Use `FormRenderer` to display a saved schema with its title and description. It forwards React Forminate's `DynamicForm` props, including `isLoading`, `customProvider`, and `allowedOrigins`. React Forminate calls the submit handler with values and a validity flag. Only send valid values and validate again on your server.

```tsx
"use client"

import { useState } from "react"
import { FormRenderer, type Schema } from "react-forminate-builder"

export function PublicForm({ schema }: { schema: Schema }) {
  const [status, setStatus] = useState("")
  return (
    <>
      <FormRenderer
        formData={schema}
        onSubmit={async (values, valid) => {
          if (!valid) return
          try {
            const response = await fetch("/api/responses", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ formId: schema.formId, values }),
            })
            setStatus(response.ok ? "Sent" : "Please try again")
          } catch {
            setStatus("Please try again")
          }
        }}
      />
      <p role="status">{status}</p>
    </>
  )
}
```

Use multipart FormData or an upload handler for binary files. The JSON example assumes serializable field values.

## Advanced behavior

The toolbox includes the 20 built-in types in React Forminate 1.3.1. Use the inspector for common settings, conditions, options, validation, and layout. The design canvas shows editable field representations, including conditionally hidden fields. Preview renders the live schema. For settings without a dedicated control, use Code. Examples include compound conditions, per-item styles, API parameters, pagination keys, and theme classes.

To load options, add a dropdown and set **API options → Endpoint** to a trusted route such as `/api/countries` returning an array of strings or label/value objects. Configure a result path for nested responses. The design canvas never requests options. Enable preview requests explicitly for trusted schemas.

```tsx
<FormBuilder
  enablePreviewRequests
  previewProps={{ allowedOrigins: ["https://api.example.com"] }}
/>
```

A JSON schema cannot store JavaScript callbacks, React components, or regular expression objects. Keep these in trusted client code. Use `configure` on the renderer, or `previewProps.configure` on the builder, to attach computed values, event handlers, custom validation, response transforms, or a component theme. Return a new schema without mutating the saved definition.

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

Register custom components and validators in the host using the same `react-forminate` peer instance. Pass `customTools={[{ type: "rating", name: "Rating", defaults: { meta: { max: 5 } } }]}` to add a tool. Use `customTypes` for additional registered names, including custom validators. The editor accepts JSON-compatible definitions only. `readSchema(json, customTypes)` checks the native schema before loading it.

Use `registerBuilderField(tool, component)` to register a runtime component and return a toolbox entry. The [integration guide](docs/integration.md) shows how to load a form from an API, connect the gallery and register custom fields.

### Additional builder props

| Prop | Behavior |
| --- | --- |
| `gallery` | Optional saved and draft forms, each supplied inline or through a loader |
| `loadForm`, `loadKey` | Load a document asynchronously and switch by key |
| `locale`, `messages`, `onLocaleChange` | English or Persian UI, custom translations and optional language switch |
| `onExport` | Receives the schema when Download JSON runs |
| `defaultSelectedField` | Opens the inspector on the given field ID |
| `brand`, `headerArt` | Replace the editor logo or supply a decorative form heading |
| `saveStatus` | Display a host-managed save status |
| `previewProps.onSubmit` | Receives valid preview submissions when supplied |
| `showPreviewValues` | Display test values after successful preview submission, off by default |
| `className` | Style the editor root, for example with `--fb-accent` and `--fb-font` |

### Trust boundary

Use the editor with trusted form designers. Schema checks catch mistakes and do not provide a security sandbox. Review or restrict schemas before accepting them from another party. Validate the allowed fields, styles, patterns, endpoints, and HTTP methods in your application. Never put secrets into a schema, option headers, or defaults. The default origin list allows the page's own origin. Explicitly allow trusted external origins on the outermost provider. Custom fetchers are responsible for their own restrictions.

## Verification

- `npm run typecheck` checks the demo and package.
- `npm test` builds the package and runs the schema and server-rendering tests.
- `npm run test:browser` runs the editor against a temporary local server in Chrome. Set `CHROME_PATH` to override the Chrome executable.
- `npm run build:demo` generates the standalone demo in `demo-dist/`.
- `npm pack` generates an installable ESM archive with types, CSS, documentation, and third-party notices.

## License

[MIT](LICENSE) © 2026 Saeed Panahi. See [third-party notices](THIRD-PARTY-NOTICES.md) for bundled dependencies.
