import { Row } from './parts'

export function ModelRow({
  name,
  desc,
  value,
  models,
  label,
  disabled,
  onChange,
}: {
  name: string
  desc: string
  value: string
  models: string[]
  label: (m: string) => string
  disabled: boolean
  onChange: (m: string) => void
}) {
  return (
    <Row
      name={name}
      desc={desc}
      right={
        <select
          aria-label={name}
          className="field w-[130px] shrink-0 text-sm disabled:opacity-50"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
        >
          {models.map((m) => (
            <option key={m} value={m}>
              {label(m)}
            </option>
          ))}
        </select>
      }
    />
  )
}
