import type { ReactNode } from 'react'
import { BSA_METHODS, VOLUME_METHODS } from './bodyFormulas'
import { conversionNote, FIELDS, fieldError, visibleFields, type FieldName, type Form, type HeightUnit, type WeightUnit } from './form'

interface SelectProps<T extends string> {
  label: string
  value: T
  options: Record<T, string>
  hint?: string
  onChange: (value: T) => void
}

function Select<T extends string>({ label, value, options, hint, onChange }: SelectProps<T>) {
  return (
    <label className="field">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value as T)}>
        {(Object.keys(options) as T[]).map((key) => <option key={key} value={key}>{options[key]}</option>)}
      </select>
      {hint && <small>{hint}</small>}
    </label>
  )
}

function labelsOf<T extends string>(methods: Record<T, { label: string }>) {
  return Object.fromEntries(Object.entries<{ label: string }>(methods).map(([key, { label }]) => [key, label])) as Record<T, string>
}

const VOLUME_OPTIONS = { ...labelsOf(VOLUME_METHODS), known: 'Enter a known value' }
const BSA_OPTIONS = labelsOf(BSA_METHODS)

function UnitPicker<T extends string>({ label, value, units, onChange }: { label: string; value: T; units: T[]; onChange: (unit: T) => void }) {
  return (
    <select className="unit-picker" aria-label={label} value={value} onChange={(event) => onChange(event.target.value as T)}>
      {units.map((unit) => <option key={unit}>{unit}</option>)}
    </select>
  )
}

interface Props {
  form: Form
  onChange: (changes: Partial<Form>) => void
}

export function InputForm({ form, onChange }: Props) {
  const visible = visibleFields(form)

  const unitPickers: Partial<Record<FieldName, ReactNode>> = {
    height: (
      <UnitPicker<HeightUnit> label="Height unit" value={form.heightUnit} units={['cm', 'in']} onChange={(heightUnit) => onChange({ heightUnit })} />
    ),
    weight: (
      <UnitPicker<WeightUnit> label="Weight unit" value={form.weightUnit} units={['kg', 'lb']} onChange={(weightUnit) => onChange({ weightUnit })} />
    ),
  }

  const numbers = (...names: FieldName[]) =>
    names.filter((name) => visible.has(name)).map((name) => {
      const { label, unit, hint }: { label: string; unit: string; hint?: string } = FIELDS[name]
      const error = fieldError(form, name)
      const conversion = conversionNote(form, name)
      return (
        <label className="field" key={name}>
          <span>{label}</span>
          <div className="number">
            <input
              name={name}
              inputMode="decimal"
              autoComplete="off"
              value={form[name]}
              aria-invalid={Boolean(error)}
              onChange={(event) => onChange({ [name]: event.target.value })}
            />
            {unitPickers[name] ?? (unit && <span className="unit">{unit}</span>)}
          </div>
          {conversion && <small>{conversion}</small>}
          {error ? <small className="error">{error}</small> : hint && <small>{hint}</small>}
        </label>
      )
    })

  return (
    <form className="inputs" onSubmit={(event) => event.preventDefault()}>
      <fieldset className="card patient">
        <legend>Patient</legend>
        <Select label="Sex" value={form.sex} options={{ male: 'Male', female: 'Female' }} onChange={(sex) => onChange({ sex })} />
        {numbers('age', 'height', 'weight')}
      </fieldset>

      <fieldset className="card">
        <legend>Schedule and goal</legend>
        {numbers('daysPerWeek', 'target')}
      </fieldset>

      <fieldset className="card">
        <legend>Dialysis fluid</legend>
        <Select
          label="Starting point"
          value={form.source}
          options={{ measured: 'I have a 24-hour collection', estimate: 'New patient, no collection yet' }}
          onChange={(source) => onChange({ source })}
        />
        {numbers('estimatedDp', 'drainVolume', 'dialysateUrea', 'serumUrea')}
      </fieldset>

      <fieldset className="card">
        <legend>Remaining kidney function</legend>
        {numbers('urineVolume', 'urineHours', 'urineUrea')}
      </fieldset>

      <fieldset className="card">
        <legend>Planned exchanges</legend>
        {numbers('exchanges', 'lastFill', 'ultrafiltration')}
      </fieldset>

      <fieldset className="card">
        <legend>Calculation methods</legend>
        <Select
          label="Body water (V)"
          value={form.volumeMethod}
          options={VOLUME_OPTIONS}
          hint={form.volumeMethod === 'known' ? undefined : VOLUME_METHODS[form.volumeMethod].note}
          onChange={(volumeMethod) => onChange({ volumeMethod })}
        />
        {numbers('knownVolume')}
        <Select label="Body surface area" value={form.bsaMethod} options={BSA_OPTIONS} onChange={(bsaMethod) => onChange({ bsaMethod })} />
        {form.source === 'measured' && (
          <label className="check">
            <input
              type="checkbox"
              checked={form.includeCreatinine}
              onChange={(event) => onChange({ includeCreatinine: event.target.checked })}
            />
            Also calculate creatinine clearance
          </label>
        )}
        {visible.has('serumCreatinine') && (
          <Select
            label="Kidney creatinine clearance"
            value={form.renalCreatinineMethod}
            options={{ mean: 'Average of creatinine and urea', creatinine: 'Creatinine only' }}
            onChange={(renalCreatinineMethod) => onChange({ renalCreatinineMethod })}
          />
        )}
        {numbers('serumCreatinine', 'dialysateCreatinine', 'urineCreatinine')}
      </fieldset>
    </form>
  )
}
