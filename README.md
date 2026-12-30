# React Forminate Builder

![A contact form being designed on a laptop, previewed on a tablet and filled out on a phone](https://raw.githubusercontent.com/panahi-projects/react-forminate-builder/01d8792c5cd15d3a09a9ffb350d54e69a290e672/assets/readme/devices.png)

Build forms visually in React or Next.js, save the layout and rules as JSON, and render the same form for your users. `FormBuilder` edits the form definition. `FormRenderer` collects answers using [React Forminate](https://react-forminate.netlify.app/).

[Install](#install) · [Quick start](#quick-start) · [Collect responses](#collect-responses) · [Compact mode](#compact-mode) · [Persian and RTL](#persian-and-rtl) · [Run the demos](#run-the-demos)

## Install

In a project with React and React DOM 18 or later, install the [builder](https://www.npmjs.com/package/react-forminate-builder) and its form engine.

```bash
npm install react-forminate-builder react-forminate@^1.3.1
```

Import `react-forminate-builder/styles.css` once. It includes the editor and scoped form styles. No Tailwind or shadcn CLI setup is required.

## Quick start

Create a page such as `app/forms/page.tsx` in the Next.js App Router, or use this component in a React app. The editor fills the viewport by default.

```tsx
"use client"

import { FormBuilder, createForm } from "react-forminate-builder"
import "react-forminate-builder/styles.css"

const key = "support-form"

export default function FormEditor() {
  return (
    <FormBuilder
      loadForm={async () => localStorage.getItem(key) ?? createForm()}
      onSave={schema => localStorage.setItem(key, JSON.stringify(schema))}
    />
  )
}
```

Click **Email** in the toolbox, edit its label, then click **Save** and reload the page. The form reopens from this browser's local storage. Providing `onSave` adds the Save button. For a blank editor without persistence, render `<FormBuilder />`.

### Show a field only when it applies

In this support form, **Steps to reproduce** appears only for bug reports.

1. Add a **Dropdown** with field ID `category` and an option whose value is `Bug report`.
2. Add **Long text** and set its label to **Steps to reproduce**.
3. In **Field → Conditions → Show if**, click **Add**. Choose `category`, `equals` and the string `Bug report`.
4. Switch to **Preview** and change the category to test the rule. In **Build**, the branch icon marks the conditional field so you can still edit it.

![A support form with the Show if rule set to category equals Bug report in the properties panel](https://raw.githubusercontent.com/panahi-projects/react-forminate-builder/01d8792c5cd15d3a09a9ffb350d54e69a290e672/assets/readme/rules.png)

Drag a field beside another to share a row. The drop preview shows how much space it will take. Use the side handles or **Field → Layout → Column span** to resize fields, including those inside groups and containers. **Code** shows the JSON and **Export** lets you download or copy it.

You can also group conditions with **Match all**, **Match any** and **Negate**. Under **Field → Events**, choose functions registered by your app through `fieldActions`. Pass the same registry to `FormRenderer`.

## Customize the form

1. Open **Styles → Files** to import or edit CSS shared across your project or specific to the current form.
2. Choose **Element** to style the field, label, help text or error. Type a class name for suggestions, or edit CSS declarations beside the live form.
3. Open **Theme** to configure a design system. The built-in shadcn/ui, React Forminate, Material Design, Bootstrap, Tailwind CSS and Ant Design presets include scoped CSS.

Save the CSS files separately from the schema using `onStyleSheetsChange`. Pass the resulting `styleSheets` to both components. See the [integration guide](docs/integration.md#styles-files-and-design-systems) for custom presets, API callbacks and storage.

## Keep the same appearance in another app

Choose **Export → Download form package** to save the schema, active stylesheets, locale and artwork ID as one JSON file. You can also store the second argument of `onSave(schema, bundle)`. Install the same package and peer versions in the destination app. The portable renderer loads its styling independently of the page.

```tsx
"use client"

import { useMemo } from "react"
import { PortableForm, readFormBundle } from "react-forminate-builder"

export function PublishedForm({ json }: { json: string }) {
  const bundle = useMemo(() => readFormBundle(json), [json])
  return <PortableForm bundle={bundle} />
}
```

Keep custom React components, artwork and event handlers registered in the host app. See the [portable form guide](docs/integration.md#portable-form-packages) for saving, submission and custom assets.

## Collect responses

Pass the saved definition to `FormRenderer`. If your API returns JSON text, use `readSchema(text)` to parse and check it first. The example below posts the answers to an endpoint you provide.

```tsx
"use client"

import { useState } from "react"
import { FormRenderer, type Schema } from "react-forminate-builder"
import "react-forminate-builder/styles.css"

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
            setStatus(response.ok ? "Sent" : "Could not send your response")
          } catch {
            setStatus("Could not reach the server")
          }
        }}
      />
      <p role="status">{status}</p>
    </>
  )
}
```

Use field IDs as the keys in your response handler. Validate submissions on the server. Keep secrets out of form JSON and restrict who can edit schemas and configure API endpoints.

## Compact mode

Embed the editor in a panel or dialog your app already owns. The toolbox and properties share a sidebar. On narrow screens they open as drawers, leaving the full width for the form.

![Compact editor with the toolbox beside an access request form and Save in the toolbar](https://raw.githubusercontent.com/panahi-projects/react-forminate-builder/01d8792c5cd15d3a09a9ffb350d54e69a290e672/assets/readme/compact.png)

Give the parent a height. When switching between records, change the React `key` to give each form its own editing session.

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

Keep the editor outside any enclosing HTML form because Preview renders its own form. If you have npm version `0.1.1`, [run the compact demo from source](#run-the-demos) to try this feature.

## Persian and RTL

Set `locale="fa"` on either component for a right-to-left interface. Write the form's labels, placeholders and submit text in the language you want respondents to see. To let editors switch languages, supply `locale` and `onLocaleChange` together.

```tsx
"use client"

import { useState } from "react"
import { FormBuilder, type Locale } from "react-forminate-builder"
import "react-forminate-builder/styles.css"

export function BilingualEditor() {
  const [locale, setLocale] = useState<Locale>("fa")
  return <FormBuilder locale={locale} onLocaleChange={setLocale} />
}
```

![Persian appointment form with a right-to-left canvas, toolbox on the right and field properties on the left](https://raw.githubusercontent.com/panahi-projects/react-forminate-builder/01d8792c5cd15d3a09a9ffb350d54e69a290e672/assets/readme/persian.png)

## Connect your application

| Goal | API |
| --- | --- |
| Start with an existing form | Pass a `Schema` to `defaultValue`. |
| Keep a live draft in React state | Pass `value` and update it in `onChange`. |
| Load a form from an API | Return a schema or JSON string from `loadForm(signal)`. Change `loadKey` to load a different document. |
| Show saved forms and drafts | Pass an array of `GalleryForm` entries to `gallery`. |
| Add a custom toolbox item | Register a field with `registerBuilderField` and pass the result in `customTools`. |
| Test a submission in Preview | Set `showPreviewValues` or provide `previewProps.onSubmit`. |

See the [integration guide](https://github.com/panahi-projects/react-forminate-builder/blob/main/docs/integration.md) for API, gallery, custom field and localization examples.

## Run the demos

From a checkout of this repository, run the following commands.

```bash
npm ci
npm run dev
```

Open the URL Vite prints for the full editor. Append `/compact.html` for the compact demo. Try different host widths and expand **Saved JSON** to see what the host received. The two demos store forms separately. Save a form in the full editor, then open `/render.html` to see it on a separate page or open a trusted `.form.json` package there.

[Publishing guide](https://github.com/panahi-projects/react-forminate-builder/blob/main/docs/publishing.md) · [Report an issue](https://github.com/panahi-projects/react-forminate-builder/issues) · [MIT license](https://github.com/panahi-projects/react-forminate-builder/blob/main/LICENSE) · [Third-party notices](https://github.com/panahi-projects/react-forminate-builder/blob/main/THIRD-PARTY-NOTICES.md)
