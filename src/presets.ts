import type { DesignSystem } from './DesignSystem.js'

export const presets: Record<string, DesignSystem> = {
  'React Forminate': {},
  'Material Design': {
    classNames: { input: 'fb-md-input', label: 'fb-md-label', submit: 'fb-md-submit', button: 'fb-md-submit' },
  },
  Bootstrap: {
    unstyled: true,
    classNames: {
      form: 'fb-bootstrap', label: 'form-label', input: 'form-control', inputError: 'is-invalid', error: 'invalid-feedback d-block',
      optionInput: 'form-check-input', optionLabel: 'form-check-label', description: 'form-text',
      submitContainer: 'mt-3', submit: 'btn btn-primary', button: 'btn btn-secondary',
    },
    fields: { select: { input: 'form-select' } },
  },
  'Tailwind CSS': {
    unstyled: true,
    classNames: {
      form: 'fb-tailwind', label: 'block text-sm font-medium mb-2', input: 'w-full rounded-md border px-3 py-2 focus:ring-2',
      error: 'text-sm text-red-600', description: 'text-sm text-gray-500', inputError: 'border-red-500',
      submitContainer: 'mt-4', submit: 'rounded-md bg-indigo-600 px-4 py-2 text-white', button: 'rounded-md border px-4 py-2',
    },
  },
}
