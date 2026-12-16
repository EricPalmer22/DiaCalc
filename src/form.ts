import type { Inputs } from './calc'
import { CM_PER_INCH, KG_PER_POUND } from './units'

interface NumberField {
  label: string
  unit: string
  min: number
  max: number
  hint?: string
  integer?: boolean
}

export const FIELDS = {
  age: { label: 'Age', unit: 'years', min: 0, max: 120 },
  height: { label: 'Height', unit: 'cm', min: 40, max: 250 },
  weight: { label: 'Weight', unit: 'kg', min: 2, max: 350, hint: 'Guidelines use actual weight; some clinics use standard or dry weight.' },
  knownVolume: { label: 'Body water', unit: 'L', min: 1, max: 120, hint: 'For example, from bioimpedance.' },
  daysPerWeek: { label: 'PD days per week', unit: 'days', min: 1, max: 7, integer: true },
  target: { label: 'Target weekly Kt/V', unit: '', min: 0.1, max: 5, hint: 'Commonly 1.7 for adults, 1.8 for children.' },
  drainVolume: { label: 'Total drained on a PD day', unit: 'mL', min: 100, max: 40000, hint: 'All effluent over 24 hours, including ultrafiltration.' },
  dialysateUrea: { label: 'Dialysate urea', unit: 'mg/dL', min: 0.1, max: 400 },
  serumUrea: { label: 'Serum urea (BUN)', unit: 'mg/dL', min: 0.1, max: 400, hint: 'Same test and units as the fluid samples.' },
  estimatedDp: { label: 'Estimated D/P urea', unit: '', min: 0.1, max: 1, hint: 'About 0.9 for a 4-hour dwell; lower for short cycler dwells.' },
  urineVolume: { label: 'Urine volume', unit: 'mL', min: 0, max: 20000, hint: 'Enter 0 if the patient makes no urine.' },
  urineHours: { label: 'Urine collection time', unit: 'hours', min: 1, max: 72 },
  urineUrea: { label: 'Urine urea', unit: 'mg/dL', min: 0.1, max: 5000 },
  ultrafiltration: { label: 'Net ultrafiltration per PD day', unit: 'mL', min: -3000, max: 6000, hint: 'Drained minus filled. Negative if fluid was absorbed.' },
  exchanges: { label: 'Exchanges per PD day', unit: '', min: 1, max: 12, integer: true, hint: 'Not counting a last fill.' },
  lastFill: { label: 'Last fill', unit: 'mL', min: 0, max: 5000, hint: 'Enter 0 if the patient stays dry.' },
  serumCreatinine: { label: 'Serum creatinine', unit: 'mg/dL', min: 0.1, max: 40 },
  dialysateCreatinine: { label: 'Dialysate creatinine', unit: 'mg/dL', min: 0.1, max: 40, hint: 'Ask the lab if it is already corrected for glucose.' },
  urineCreatinine: { label: 'Urine creatinine', unit: 'mg/dL', min: 0.1, max: 1000 },
} satisfies Record<string, NumberField>

export type FieldName = keyof typeof FIELDS
type Choices = Pick<Inputs, 'sex' | 'volumeMethod' | 'bsaMethod' | 'source' | 'renalCreatinineMethod'>
export type HeightUnit = 'cm' | 'in'
export type WeightUnit = 'kg' | 'lb'
export type Form = Choices &
  Record<FieldName, string> & { includeCreatinine: boolean; heightUnit: HeightUnit; weightUnit: WeightUnit }

export const EMPTY_FORM: Form = {
  sex: 'male',
  volumeMethod: 'watson',
  bsaMethod: 'dubois',
  source: 'measured',
  renalCreatinineMethod: 'mean',
  includeCreatinine: false,
  heightUnit: 'cm',
  weightUnit: 'kg',
  age: '',
  height: '',
  weight: '',
  knownVolume: '',
  daysPerWeek: '',
  target: '1.7',
  drainVolume: '',
  dialysateUrea: '',
  serumUrea: '',
  estimatedDp: '',
  urineVolume: '',
  urineHours: '24',
  urineUrea: '',
  ultrafiltration: '',
  exchanges: '',
  lastFill: '0',
  serumCreatinine: '',
  dialysateCreatinine: '',
  urineCreatinine: '',
}

export const EXAMPLE_FORM: Form = {
  ...EMPTY_FORM,
  includeCreatinine: true,
  age: '54',
  height: '168',
  weight: '65',
  daysPerWeek: '4',
  drainVolume: '10000',
  dialysateUrea: '42',
  serumUrea: '48',
  urineVolume: '500',
  urineUrea: '300',
  ultrafiltration: '1000',
  exchanges: '4',
  serumCreatinine: '8',
  dialysateCreatinine: '5.2',
  urineCreatinine: '70',
}

export function visibleFields(form: Form): Set<FieldName> {
  const measured = form.source === 'measured'
  const hasUrine = Number(form.urineVolume) > 0
  const creatinine = measured && form.includeCreatinine
  const fields: [FieldName, boolean][] = [
    ['age', true],
    ['height', true],
    ['weight', true],
    ['knownVolume', form.volumeMethod === 'known'],
    ['daysPerWeek', true],
    ['target', true],
    ['drainVolume', measured],
    ['dialysateUrea', measured],
    ['estimatedDp', !measured],
    ['serumUrea', measured || hasUrine],
    ['urineVolume', true],
    ['urineHours', hasUrine],
    ['urineUrea', hasUrine],
    ['ultrafiltration', true],
    ['exchanges', true],
    ['lastFill', true],
    ['serumCreatinine', creatinine],
    ['dialysateCreatinine', creatinine],
    ['urineCreatinine', creatinine && hasUrine],
  ]
  return new Set(fields.filter(([, visible]) => visible).map(([name]) => name))
}

function conversionFactor(form: Form, name: FieldName): number | undefined {
  if (name === 'height' && form.heightUnit === 'in') return CM_PER_INCH
  if (name === 'weight' && form.weightUnit === 'lb') return KG_PER_POUND
}

/** The entered number in the calculator's units, rounded so the worked math shows exactly what was used. */
function fieldValue(form: Form, name: FieldName): number {
  const factor = conversionFactor(form, name)
  const entered = Number(form[name])
  return factor ? Math.round(entered * factor * 100) / 100 : entered
}

export function conversionNote(form: Form, name: FieldName): string | undefined {
  const factor = conversionFactor(form, name)
  const value = fieldValue(form, name)
  if (!factor || !value) return undefined
  return `${form[name]} × ${factor} = ${value} ${FIELDS[name].unit}`
}

export function fieldError(form: Form, name: FieldName): string | undefined {
  if (form[name].trim() === '') return undefined
  const { min, max, unit, integer }: NumberField = FIELDS[name]
  const value = fieldValue(form, name)
  if (Number.isNaN(value)) return 'Enter a number'
  if (value < min || value > max) return `Must be ${min} to ${max} ${unit}`.trim()
  if (integer && !Number.isInteger(value)) return 'Must be a whole number'
}

/** Returns the calculator inputs, or the fields still blank or invalid. */
export function parseForm(form: Form): { inputs: Inputs } | { incomplete: FieldName[] } {
  const visible = [...visibleFields(form)]
  const incomplete = visible.filter((name) => form[name].trim() === '' || fieldError(form, name))
  if (incomplete.length > 0) return { incomplete }

  const numbers = Object.fromEntries(visible.map((name) => [name, fieldValue(form, name)]))
  const { sex, volumeMethod, bsaMethod, source, renalCreatinineMethod } = form
  return {
    inputs: { urineHours: 24, ...numbers, sex, volumeMethod, bsaMethod, source, renalCreatinineMethod } as Inputs,
  }
}
