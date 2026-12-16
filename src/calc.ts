import { BSA_METHODS, devineIdealWeight, VOLUME_METHODS, type BsaMethod, type Sex, type VolumeMethod } from './bodyFormulas'
import { fmt } from './format'

/** Volumes are in mL, weights in kg, height in cm. Optional values are ones the chosen options don't need. */
export interface Inputs {
  sex: Sex
  age: number
  height: number
  weight: number
  volumeMethod: VolumeMethod | 'known'
  knownVolume?: number
  bsaMethod: BsaMethod
  daysPerWeek: number
  target: number
  source: 'measured' | 'estimate'
  drainVolume?: number
  dialysateUrea?: number
  estimatedDp?: number
  serumUrea?: number
  urineVolume: number
  urineHours: number
  urineUrea?: number
  ultrafiltration: number
  exchanges: number
  lastFill: number
  renalCreatinineMethod: 'mean' | 'creatinine'
  serumCreatinine?: number
  dialysateCreatinine?: number
  urineCreatinine?: number
}

export interface Step {
  title: string
  why: string
  formula: string
  work: string
  result: string
}

export interface Plan {
  days: number
  drainPerDay: number
  fillPerDay: number
  fillPerExchange: number
}

export interface Results {
  renalWeekly: number
  neededPeritoneal: number
  current?: { daily: number; peritoneal: number; total: number; sevenDayTotal: number }
  plans: Plan[]
  maxFill: number
  creatinineClearance?: number
  /** Adults only. */
  idealWeight?: number
  steps: Step[]
  warnings: string[]
}

const WEEK = [1, 2, 3, 4, 5, 6, 7]
const MAX_FILL_PER_M2 = 1500

const liters = (ml: number) => ml / 1000

function bodyWater(inputs: Inputs): { volume: number; step: Step } {
  const title = 'Body water (V)'
  const why = 'Urea spreads through all the water in the body, so clearance is judged against that volume.'
  if (inputs.volumeMethod === 'known') {
    const volume = inputs.knownVolume!
    return { volume, step: { title, why, formula: 'Value you entered', work: `${volume}`, result: `${fmt(volume, 3)} L` } }
  }
  const { label, calc } = VOLUME_METHODS[inputs.volumeMethod]
  const { value, formula, work } = calc(inputs)
  return {
    volume: value,
    step: { title: `${title}: ${label}`, why, formula, work, result: `${fmt(value, 3)} L` },
  }
}

function dialysateRatio(inputs: Inputs): { dp: number; step: Step } {
  const title = 'Dialysate-to-blood urea ratio (D/P)'
  const why = 'How close the drained fluid got to the blood urea level. 1.0 means fully saturated.'
  if (inputs.source === 'estimate') {
    const dp = inputs.estimatedDp!
    return { dp, step: { title, why, formula: 'Estimate you entered', work: `${dp}`, result: fmt(dp, 3) } }
  }
  const dp = inputs.dialysateUrea! / inputs.serumUrea!
  return {
    dp,
    step: {
      title,
      why,
      formula: 'dialysate urea ÷ serum urea',
      work: `${inputs.dialysateUrea} ÷ ${inputs.serumUrea}`,
      result: fmt(dp, 3),
    },
  }
}

const urinePerDay = (inputs: Inputs) => (liters(inputs.urineVolume) * 24) / inputs.urineHours

function renalKtv(inputs: Inputs, volume: number): { weekly: number; steps: Step[] } {
  const title = 'Kidney Kt/V per week'
  const why = 'The kidneys work every day, so this is always multiplied by 7, even when PD is not daily.'
  if (inputs.urineVolume === 0) {
    return {
      weekly: 0,
      steps: [{ title, why: 'No urine output was entered.', formula: 'No kidney contribution', work: '0', result: '0.00' }],
    }
  }
  const urine = urinePerDay(inputs)
  const ratio = inputs.urineUrea! / inputs.serumUrea!
  const weekly = ((ratio * urine) / volume) * 7
  return {
    weekly,
    steps: [
      {
        title: 'Urine per 24 hours',
        why: 'Converts the collection to liters per day.',
        formula: 'urine volume ÷ 1000 × 24 ÷ collection hours',
        work: `${inputs.urineVolume} ÷ 1000 × 24 ÷ ${inputs.urineHours}`,
        result: `${fmt(urine, 3)} L/day`,
      },
      {
        title,
        why,
        formula: '(urine urea ÷ serum urea) × urine per day ÷ V × 7',
        work: `(${inputs.urineUrea} ÷ ${inputs.serumUrea}) × ${fmt(urine, 3)} ÷ ${fmt(volume, 3)} × 7`,
        result: fmt(weekly, 3),
      },
    ],
  }
}

function currentKtv(inputs: Inputs, dp: number, volume: number, renalWeekly: number) {
  const { daysPerWeek } = inputs
  const drain = liters(inputs.drainVolume!)
  const daily = (dp * drain) / volume
  const peritoneal = daily * daysPerWeek
  const total = peritoneal + renalWeekly
  const steps: Step[] = [
    {
      title: 'Dialysis Kt/V for one PD day',
      why: 'The share of body water cleared of urea by one day of dialysis.',
      formula: 'D/P × drained volume in L ÷ V',
      work: `${fmt(dp, 3)} × ${drain} ÷ ${fmt(volume, 3)}`,
      result: fmt(daily, 3),
    },
    {
      title: 'Dialysis Kt/V per week',
      why: 'Multiplied by the days PD is actually done. Software limited to daily PD always uses 7 here.',
      formula: 'one-day Kt/V × PD days per week',
      work: `${fmt(daily, 3)} × ${daysPerWeek}`,
      result: fmt(peritoneal, 3),
    },
    {
      title: 'Total weekly Kt/V',
      why: 'Dialysis and kidney clearance are added together.',
      formula: 'dialysis Kt/V + kidney Kt/V',
      work: `${fmt(peritoneal, 3)} + ${fmt(renalWeekly, 3)}`,
      result: fmt(total, 2),
    },
  ]
  return { current: { daily, peritoneal, total, sevenDayTotal: daily * 7 + renalWeekly }, steps }
}

function planFor(days: number, needed: number, inputs: Inputs, dp: number, volume: number): Plan {
  const drainPerDay = ((needed / days) * volume * 1000) / dp
  const fillPerDay = Math.max(0, drainPerDay - inputs.ultrafiltration)
  const fillPerExchange = Math.max(0, (fillPerDay - inputs.lastFill) / inputs.exchanges)
  return { days, drainPerDay, fillPerDay, fillPerExchange }
}

function planSteps(plan: Plan | undefined, needed: number, inputs: Inputs, dp: number, volume: number, renalWeekly: number): Step[] {
  const neededStep: Step = {
    title: 'Dialysis Kt/V needed per week',
    why: 'Whatever the kidneys do not cover has to come from dialysis.',
    formula: 'target − kidney Kt/V (not below 0)',
    work: `${inputs.target} − ${fmt(renalWeekly, 3)}`,
    result: fmt(needed, 3),
  }
  if (!plan) return [neededStep]
  return [
    neededStep,
    {
      title: 'Drained volume needed per PD day',
      why: 'The Kt/V formula turned around to solve for volume, with the weekly need split over the PD days only.',
      formula: 'needed Kt/V ÷ PD days × V ÷ D/P × 1000',
      work: `${fmt(needed, 3)} ÷ ${plan.days} × ${fmt(volume, 3)} ÷ ${fmt(dp, 3)} × 1000`,
      result: `${fmt(plan.drainPerDay, 0)} mL`,
    },
    {
      title: 'Fill volume needed per PD day',
      why: 'Extra fluid pulled from the body also carries urea out, so less has to be filled.',
      formula: 'drained volume − net ultrafiltration (not below 0)',
      work: `${fmt(plan.drainPerDay, 0)} − ${inputs.ultrafiltration}`,
      result: `${fmt(plan.fillPerDay, 0)} mL`,
    },
    {
      title: 'Fill volume per exchange',
      why: 'The last fill is set aside, then the rest is split evenly.',
      formula: '(fill per day − last fill) ÷ exchanges (not below 0)',
      work: `(${fmt(plan.fillPerDay, 0)} − ${inputs.lastFill}) ÷ ${inputs.exchanges}`,
      result: `${fmt(plan.fillPerExchange, 0)} mL`,
    },
  ]
}

function weeklyCreatinine(inputs: Inputs, bsa: number): { clearance: number; steps: Step[] } {
  const serum = inputs.serumCreatinine!
  const drain = liters(inputs.drainVolume!)
  const peritoneal = (inputs.dialysateCreatinine! / serum) * drain * inputs.daysPerWeek
  const steps: Step[] = [
    {
      title: 'Dialysis creatinine clearance per week',
      why: 'Same idea as urea: one PD day times the days PD is done.',
      formula: '(dialysate creatinine ÷ serum creatinine) × drained volume in L × PD days',
      work: `(${inputs.dialysateCreatinine} ÷ ${serum}) × ${drain} × ${inputs.daysPerWeek}`,
      result: `${fmt(peritoneal, 2)} L/week`,
    },
  ]

  let renal = 0
  if (inputs.urineVolume > 0) {
    const urine = urinePerDay(inputs)
    const creatinineOnly = (inputs.urineCreatinine! / serum) * urine * 7
    const urea = (inputs.urineUrea! / inputs.serumUrea!) * urine * 7
    const useMean = inputs.renalCreatinineMethod === 'mean'
    renal = useMean ? (creatinineOnly + urea) / 2 : creatinineOnly
    steps.push({
      title: 'Kidney creatinine clearance per week',
      why: 'Kidney creatinine clearance alone reads high, because kidneys also secrete creatinine. Averaging it with urea clearance offsets that.',
      formula: useMean
        ? '(creatinine ratio + urea ratio) ÷ 2 × urine per day × 7'
        : '(urine creatinine ÷ serum creatinine) × urine per day × 7',
      work: useMean
        ? `(${inputs.urineCreatinine} ÷ ${serum} + ${inputs.urineUrea} ÷ ${inputs.serumUrea}) ÷ 2 × ${fmt(urine, 3)} × 7`
        : `(${inputs.urineCreatinine} ÷ ${serum}) × ${fmt(urine, 3)} × 7`,
      result: `${fmt(renal, 2)} L/week`,
    })
  }

  const clearance = ((peritoneal + renal) * 1.73) / bsa
  steps.push({
    title: 'Total weekly creatinine clearance',
    why: 'Scaled to a standard body size of 1.73 m² so patients can be compared.',
    formula: '(dialysis + kidney) × 1.73 ÷ BSA',
    work: `(${fmt(peritoneal, 2)} + ${fmt(renal, 2)}) × 1.73 ÷ ${fmt(bsa, 3)}`,
    result: `${fmt(clearance, 1)} L/week/1.73 m²`,
  })
  return { clearance, steps }
}

function findWarnings(inputs: Inputs, dp: number, maxFill: number, plan: Plan | undefined): string[] {
  const warnings: string[] = []
  const audience = inputs.volumeMethod === 'known' ? 'any' : VOLUME_METHODS[inputs.volumeMethod].audience
  if (audience === 'adult' && inputs.age < 18) warnings.push('The body water formula is for adults, but the patient is under 18.')
  if (audience === 'child' && inputs.age >= 18) warnings.push('The body water formula is for children, but the patient is 18 or older.')
  const bmi = inputs.weight / (inputs.height / 100) ** 2
  if (bmi < 12 || bmi > 50) warnings.push('Height and weight are an unusual combination. Check the numbers and their units.')
  if (dp > 1) warnings.push('Dialysate urea is higher than serum urea. Check that the two values and their units are not mixed up.')
  if (inputs.urineVolume > 0 && inputs.urineVolume < 20) warnings.push('Urine volume is very low. Make sure it was entered in mL, not liters.')
  if (inputs.urineVolume > 0 && inputs.urineUrea! < inputs.serumUrea!) {
    warnings.push('Urine urea is lower than serum urea, which is unusual. Check the values.')
  }
  if (inputs.daysPerWeek < 7) {
    warnings.push('With days off, blood urea rises and falls through the week. Multiplying by PD days treats it as steady, so the result depends on when blood was drawn.')
  }
  if (plan && plan.fillPerExchange > maxFill) {
    warnings.push(
      `The fill per exchange is above ${fmt(maxFill, 0)} mL, the upper end of what patients usually tolerate at this body size (1,500 mL/m²). Consider more exchanges or more PD days.`,
    )
  }
  return warnings
}

export function calculate(inputs: Inputs): Results {
  const { volume, step: volumeStep } = bodyWater(inputs)
  const { dp, step: dpStep } = dialysateRatio(inputs)
  const renal = renalKtv(inputs, volume)
  const steps = [volumeStep, dpStep, ...renal.steps]

  let current: Results['current']
  if (inputs.source === 'measured') {
    const measured = currentKtv(inputs, dp, volume, renal.weekly)
    current = measured.current
    steps.push(...measured.steps)
  }

  const needed = Math.max(0, inputs.target - renal.weekly)
  const plans = needed > 0 ? WEEK.map((days) => planFor(days, needed, inputs, dp, volume)) : []
  const plan = plans.find(({ days }) => days === inputs.daysPerWeek)
  steps.push(...planSteps(plan, needed, inputs, dp, volume, renal.weekly))

  const bsa = BSA_METHODS[inputs.bsaMethod].calc(inputs)
  const maxFill = MAX_FILL_PER_M2 * bsa.value
  steps.push({
    title: `Body surface area (BSA): ${BSA_METHODS[inputs.bsaMethod].label}`,
    why: 'Used to check fill size and to scale creatinine clearance.',
    formula: bsa.formula,
    work: bsa.work,
    result: `${fmt(bsa.value, 3)} m²`,
  })

  let creatinineClearance: number | undefined
  if (inputs.source === 'measured' && inputs.serumCreatinine !== undefined) {
    const creatinine = weeklyCreatinine(inputs, bsa.value)
    creatinineClearance = creatinine.clearance
    steps.push(...creatinine.steps)
  }

  let idealWeight: number | undefined
  if (inputs.age >= 18) {
    const ideal = devineIdealWeight(inputs)
    idealWeight = ideal.value
    steps.push({
      title: 'Ideal body weight: Devine',
      why: 'A base weight at 5 feet tall, plus 2.3 kg for each inch above that. For reference only; the dose does not use it.',
      formula: ideal.formula,
      work: ideal.work,
      result: `${fmt(ideal.value, 1)} kg`,
    })
  }

  return {
    renalWeekly: renal.weekly,
    neededPeritoneal: needed,
    current,
    plans,
    maxFill,
    creatinineClearance,
    idealWeight,
    steps,
    warnings: findWarnings(inputs, dp, maxFill, plan),
  }
}
