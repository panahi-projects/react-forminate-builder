import {
  Type, AlignLeft, Mail, Hash, Phone, CalendarDays, Link2, LockKeyhole, Search, ListFilter,
  ChevronDownSquare, CircleDot, SquareCheck, ListChecks, Upload, Table2, MousePointerClick,
  Group, Columns2, Text, MoveVertical, Puzzle, type LucideIcon,
} from 'lucide-react'
import type { Field, Patch } from './schema.js'
import type { ReactNode } from 'react'
import type { Translate } from './i18n.js'

export interface CustomTool {
  type: string
  name: string
  icon?: LucideIcon
  designPreview?: ReactNode
  defaults?: Patch
}

export type Tool = CustomTool & { icon: LucideIcon }
const options = ['Option 1', 'Option 2', 'Option 3']
export const choices = ['select', 'multiSelect', 'radio', 'checkbox']
export const inputs = ['text', 'textarea', 'email', 'number', 'tel', 'url', 'password', 'search', 'date']

export const groups: { name: string; tools: Tool[] }[] = [
  { name: 'Basic fields', tools: [
    { type: 'text', name: 'Short text', icon: Type, defaults: { placeholder: 'Enter text' } },
    { type: 'textarea', name: 'Long text', icon: AlignLeft, defaults: { placeholder: 'Enter your answer', rows: 4 } },
    { type: 'email', name: 'Email', icon: Mail, defaults: { placeholder: 'you@example.com', validation: [{ type: 'email' }] } },
    { type: 'number', name: 'Number', icon: Hash, defaults: { placeholder: 'Enter a number' } },
    { type: 'tel', name: 'Phone', icon: Phone, defaults: { placeholder: 'Enter phone number' } },
    { type: 'date', name: 'Date', icon: CalendarDays },
    { type: 'password', name: 'Password', icon: LockKeyhole, defaults: { placeholder: 'Enter password' } },
    { type: 'url', name: 'Website', icon: Link2, defaults: { placeholder: 'https://', validation: [{ type: 'url' }] } },
  ] },
  { name: 'Choice fields', tools: [
    { type: 'select', name: 'Dropdown', icon: ChevronDownSquare, defaults: { options, placeholder: 'Select an option' } },
    { type: 'radio', name: 'Radio', icon: CircleDot, defaults: { options, layout: 'inline' } },
    { type: 'checkbox', name: 'Checkbox', icon: SquareCheck, defaults: { description: 'I agree', singlePositiveAnswerValue: true, singleNegativeAnswerValue: false } },
    { type: 'multiSelect', name: 'Multi-select', icon: ListChecks, defaults: { options, placeholder: 'Select options' } },
  ] },
  { name: 'Advanced', tools: [
    { type: 'file', name: 'File upload', icon: Upload, defaults: { preview: true } },
    { type: 'search', name: 'Search', icon: Search },
    { type: 'gridview', name: 'Grid view', icon: Table2 },
    { type: 'button', name: 'Button', icon: MousePointerClick, defaults: { text: 'Submit', buttonType: 'submit', variant: 'primary' } },
  ] },
  { name: 'Layout', tools: [
    { type: 'group', name: 'Group', icon: Group, defaults: { fields: [], as: 'fieldset' } },
    { type: 'container', name: 'Container', icon: Columns2, defaults: { fields: [], columns: 2, gap: 16, as: 'div' } },
    { type: 'content', name: 'Content', icon: Text, defaults: { content: 'Add your content here', as: 'p' } },
    { type: 'spacer', name: 'Spacer', icon: MoveVertical, defaults: { height: 24, as: 'div' } },
  ] },
]

export function catalog(custom: CustomTool[], t?: Translate) {
  const localized = t ? groups.map(group => ({
    name: t(group.name),
    tools: group.tools.map(tool => {
      const defaults = { ...tool.defaults }
      for (const key of ['placeholder', 'description', 'text', 'content']) {
        if (typeof defaults[key] === 'string') defaults[key] = t(defaults[key])
      }
      if (defaults.options === options) {
        defaults.options = options.map((_, i) => t('Option {number}', { number: i + 1 }))
      }
      return { ...tool, name: t(tool.name), defaults }
    }),
  })) : groups
  if (!custom.length) return localized
  const tools = custom.map(tool => ({ ...tool, icon: tool.icon ?? Puzzle }))
  return [...localized, { name: t ? t('Custom') : 'Custom', tools }]
}

export function toolFor(type: string, tools: Tool[]): Tool {
  return tools.find(tool => tool.type === type) ?? { name: type, type, icon: ListFilter }
}

export function makeField(tool: Tool, id: string): Field {
  const hideLabel = ['container', 'content', 'spacer', 'button'].includes(tool.type)
  return { ...(!hideLabel && { label: tool.name }), ...tool.defaults, fieldId: id, type: tool.type }
}
