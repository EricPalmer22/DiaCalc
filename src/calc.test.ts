import { describe, expect, it } from 'vitest'
import { BSA_METHODS, VOLUME_METHODS, type Body } from './bodyFormulas'
import { calculate, type Inputs } from './calc'
import { EMPTY_FORM, EXAMPLE_FORM, fieldError, parseForm } from './form'

const man: Body = { sex: 'male', age: 54, height: 168, weight: 65 }
const woman: Body = { ...man, sex: 'female' }
const boy: Body = { sex: 'male', age: 6, height: 115, weight: 20 }
const girl: Body = { ...boy, sex: 'female' }

const base: Inputs = {
  ...man,
  volumeMethod: 'known',
  knownVolume: 40,
  bsaMethod: 'dubois',
  daysPerWeek: 7,
  target: 1.7,
  source: 'measured',
  drainVolume: 10000,
  dialysateUrea: 45,
  serumUrea: 50,
  urineVolume: 0,
  urineHours: 24,
  ultrafiltration: 1000,
  exchanges: 4,
  lastFill: 0,
  renalCreatinineMethod: 'mean',
}

const planOf = (inputs: Inputs) => calculate(inputs).plans.find(({ days }) => days === inputs.daysPerWeek)!

// Expected values were worked out by hand from the published coefficients.
describe('body formulas', () => {
  it.each([
    ['watson', man, 37.205],
    ['watson', woman, 31.891],
    ['hume', man, 38.002],
    ['hume', woman, 34.561],
    ['fixed', man, 39],
    ['fixed', woman, 35.75],
    ['mellits', boy, 12.548],
    ['mellits', { ...boy, height: 140, weight: 35 }, 21.477],
    ['mellits', girl, 12.437],
    ['mellits', { ...girl, height: 100 }, 11.516],
    ['morgenstern', boy, 11.919],
    ['morgenstern', girl, 12.844],
  ] as const)('%s body water', (method, body, expected) => {
    expect(VOLUME_METHODS[method].calc(body).value).toBeCloseTo(expected, 2)
  })

  it.each([
    ['dubois', 1.739],
    ['gehan', 1.754],
    ['haycock', 1.746],
    ['mosteller', 1.742],
  ] as const)('%s BSA', (method, expected) => {
    expect(BSA_METHODS[method].calc(man).value).toBeCloseTo(expected, 3)
  })
})

describe('weekly Kt/V', () => {
  it('matches the published CAPD example (10 L drained, urea 42/48, V 37.399 L)', () => {
    const { current } = calculate({ ...base, knownVolume: 37.399, dialysateUrea: 42, serumUrea: 48 })
    expect(current!.peritoneal).toBeCloseTo(1.638, 2)
  })

  it('scales dialysis by PD days but keeps kidney clearance at 7 days', () => {
    const withUrine = { ...base, urineVolume: 1000, urineUrea: 200 }
    const seven = calculate(withUrine)
    const four = calculate({ ...withUrine, daysPerWeek: 4 })
    expect(four.current!.peritoneal).toBeCloseTo((seven.current!.peritoneal * 4) / 7)
    expect(four.renalWeekly).toBeCloseTo(0.7)
    expect(four.current!.total).toBeCloseTo(0.9 + 0.7)
    expect(four.current!.sevenDayTotal).toBeCloseTo(seven.current!.total)
  })

  it('converts a 48-hour urine collection to a daily amount', () => {
    const oneDay = calculate({ ...base, urineVolume: 500, urineUrea: 200 })
    const twoDays = calculate({ ...base, urineVolume: 1000, urineHours: 48, urineUrea: 200 })
    expect(twoDays.renalWeekly).toBeCloseTo(oneDay.renalWeekly)
  })
})

describe('prescription', () => {
  it('matches the Teitelbaum 80 kg example without kidney function (12 L drained, 11 L filled)', () => {
    const plan = planOf({ ...base, knownVolume: 48, target: 1.75, source: 'estimate', estimatedDp: 1 })
    expect(plan.drainPerDay).toBeCloseTo(12000)
    expect(plan.fillPerDay).toBeCloseTo(11000)
  })

  it('matches the Teitelbaum example with kidney function (7.2 L drained, 6.2 L filled)', () => {
    const plan = planOf({
      ...base, knownVolume: 48, target: 1.75, source: 'estimate', estimatedDp: 1, urineVolume: 1000, urineUrea: 240, exchanges: 3,
    })
    expect(plan.drainPerDay).toBeCloseTo(7200)
    expect(plan.fillPerDay).toBeCloseTo(6200)
  })

  it('reaches exactly the target when the planned volume is drained', () => {
    const inputs = { ...base, daysPerWeek: 4, urineVolume: 500, urineUrea: 300 }
    const { drainPerDay } = planOf(inputs)
    expect(calculate({ ...inputs, drainVolume: drainPerDay }).current!.total).toBeCloseTo(1.7)
  })

  it('sets the last fill aside before splitting', () => {
    const plan = planOf({ ...base, lastFill: 1000 })
    expect(plan.fillPerExchange * 4 + 1000).toBeCloseTo(plan.fillPerDay)
  })

  it('gives no plan when the kidneys alone meet the target', () => {
    const results = calculate({ ...base, urineVolume: 2000, urineUrea: 400 })
    expect(results.neededPeritoneal).toBe(0)
    expect(results.plans).toEqual([])
  })
})

describe('creatinine clearance', () => {
  const inputs = {
    ...base, daysPerWeek: 4, urineVolume: 1000, urineUrea: 200, serumCreatinine: 8, dialysateCreatinine: 4, urineCreatinine: 80,
  }
  const bsa = BSA_METHODS.dubois.calc(man).value

  it('averages kidney creatinine and urea clearance', () => {
    expect(calculate(inputs).creatinineClearance).toBeCloseTo(((20 + 49) * 1.73) / bsa)
  })

  it('can use kidney creatinine clearance alone', () => {
    const results = calculate({ ...inputs, renalCreatinineMethod: 'creatinine' })
    expect(results.creatinineClearance).toBeCloseTo(((20 + 70) * 1.73) / bsa)
  })
})

describe('ideal body weight', () => {
  it('follows Devine: 2.3 kg per inch over 5 feet', () => {
    expect(calculate({ ...base, height: 177.8 }).idealWeight).toBeCloseTo(73)
    expect(calculate({ ...base, sex: 'female', height: 162.56 }).idealWeight).toBeCloseTo(54.7)
  })

  it('is skipped for children', () => {
    expect(calculate({ ...base, age: 12 }).idealWeight).toBeUndefined()
  })
})

describe('warnings', () => {
  const unitWarning = expect.stringContaining('Height and weight')

  it('flags height or weight entered in the wrong unit', () => {
    expect(calculate(base).warnings).not.toContainEqual(unitWarning)
    expect(calculate({ ...base, height: 66 }).warnings).toContainEqual(unitWarning)
    expect(calculate({ ...base, weight: 143 }).warnings).toContainEqual(unitWarning)
  })
})

describe('form', () => {
  it('accepts the example and rejects a blank form', () => {
    expect(parseForm(EXAMPLE_FORM)).toHaveProperty('inputs')
    expect(parseForm(EMPTY_FORM)).toHaveProperty('incomplete')
  })

  it('does not require hidden fields', () => {
    expect(parseForm({ ...EXAMPLE_FORM, urineVolume: '0', urineUrea: '', urineHours: '', urineCreatinine: '' })).toHaveProperty('inputs')
  })

  it('catches liters typed into a mL field and partial days', () => {
    expect(fieldError({ ...EXAMPLE_FORM, drainVolume: '10' }, 'drainVolume')).toBeDefined()
    expect(fieldError({ ...EXAMPLE_FORM, daysPerWeek: '4.5' }, 'daysPerWeek')).toBeDefined()
  })

  it('converts inches and pounds to cm and kg', () => {
    const form = { ...EXAMPLE_FORM, height: '70', heightUnit: 'in', weight: '180', weightUnit: 'lb' } as const
    expect(parseForm(form)).toMatchObject({ inputs: { height: 177.8, weight: 81.65 } })
  })

  it('checks limits after converting', () => {
    expect(fieldError({ ...EXAMPLE_FORM, height: '30', heightUnit: 'in' }, 'height')).toBeUndefined()
    expect(fieldError({ ...EXAMPLE_FORM, height: '30' }, 'height')).toBeDefined()
  })
})
