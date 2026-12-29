import { registerField } from 'react-forminate'
import { groups, type CustomTool } from './catalog.js'
import { validId } from './schema.js'

export function registerBuilderField(
  tool: CustomTool,
  component: Parameters<typeof registerField>[1],
): CustomTool {
  if (!validId(tool.type) || groups.some(group => group.tools.some(entry => entry.type === tool.type))) {
    throw new Error('Choose a unique custom field type without spaces')
  }
  registerField(tool.type, component)
  return tool
}
