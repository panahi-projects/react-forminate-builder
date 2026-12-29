import { Star } from 'lucide-react'
import { useField } from 'react-forminate'
import { registerBuilderField, type Field } from '../src/index.js'

function Rating(field: Field) {
  const { fieldValue, setValue, isDisable } = useField(field)
  return <div role="group" aria-label={String(field.label || field.fieldId)}>
    {[1, 2, 3, 4, 5].map(score =>
      <button key={score} type="button" disabled={!!isDisable} aria-label={String(score)}
        aria-pressed={score === fieldValue} onClick={() => setValue(field.fieldId, score)}
        style={{ border: 0, padding: 5, background: 'transparent', color: 'var(--fb-accent)', cursor: 'pointer' }}>
        <Star size={24} fill={Number(fieldValue) >= score ? 'currentColor' : 'none'} />
      </button>)}
  </div>
}

export const rating = registerBuilderField({
  type: 'rating', name: 'Rating', icon: Star,
  designPreview: <span style={{ color: 'var(--fb-accent)' }}>
    {[1, 2, 3, 4, 5].map(score => <Star key={score} size={24} />)}
  </span>,
}, Rating)
