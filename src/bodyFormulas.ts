import { fmt } from './format'
import { CM_PER_INCH } from './units'

export type Sex = 'male' | 'female'

export interface Body {
  sex: Sex
  age: number
  height: number
  weight: number
}

export interface Worked {
  value: number
  formula: string
  work: string
}

interface BodyMethod {
  label: string
  note: string
  audience: 'adult' | 'child' | 'any'
  calc: (body: Body) => Worked
}

type Term = [coefficient: number, name: string, value: number]

// Builds the explanation from the same coefficients used in the math, so they can't disagree.
function linear(intercept: number, terms: Term[]): Worked {
  const join = (name: (term: Term) => string | number) =>
    terms.map((term) => `${term[0] < 0 ? '−' : '+'} ${Math.abs(term[0])} × ${name(term)}`).join(' ')
  return {
    value: terms.reduce((sum, [coefficient, , value]) => sum + coefficient * value, intercept),
    formula: `${intercept} ${join((term) => term[1])}`,
    work: `${intercept} ${join((term) => term[2])}`,
  }
}

function power(coefficient: number, weightExp: number, heightExp: number, { weight, height }: Body): Worked {
  return {
    value: coefficient * weight ** weightExp * height ** heightExp,
    formula: `${coefficient} × weight^${weightExp} × height^${heightExp}`,
    work: `${coefficient} × ${weight}^${weightExp} × ${height}^${heightExp}`,
  }
}

function watson({ sex, age, height, weight }: Body) {
  return sex === 'male'
    ? linear(2.447, [[-0.09516, 'age', age], [0.1074, 'height', height], [0.3362, 'weight', weight]])
    : linear(-2.097, [[0.1069, 'height', height], [0.2466, 'weight', weight]])
}

function humeWeyers({ sex, height, weight }: Body) {
  return sex === 'male'
    ? linear(-14.012934, [[0.194786, 'height', height], [0.296785, 'weight', weight]])
    : linear(-35.270121, [[0.344547, 'height', height], [0.183809, 'weight', weight]])
}

function fixedFraction({ sex, weight }: Body): Worked {
  const fraction = sex === 'male' ? 0.6 : 0.55
  return { value: fraction * weight, formula: `${fraction} × weight`, work: `${fraction} × ${weight}` }
}

function mellitsCheek({ sex, height, weight }: Body) {
  if (sex === 'male') {
    return height <= 132.7
      ? linear(-1.927, [[0.465, 'weight', weight], [0.045, 'height', height]])
      : linear(-21.993, [[0.406, 'weight', weight], [0.209, 'height', height]])
  }
  return height <= 110.8
    ? linear(0.076, [[0.507, 'weight', weight], [0.013, 'height', height]])
    : linear(-10.313, [[0.252, 'weight', weight], [0.154, 'height', height]])
}

function morgenstern({ sex, height, weight }: Body): Worked {
  const [a, exponent, b] = sex === 'male' ? [0.1, 0.68, 0.37] : [0.14, 0.64, 0.35]
  return {
    value: a * (height * weight) ** exponent - b * weight,
    formula: `${a} × (height × weight)^${exponent} − ${b} × weight`,
    work: `${a} × (${height} × ${weight})^${exponent} − ${b} × ${weight}`,
  }
}

function mosteller({ height, weight }: Body): Worked {
  return {
    value: Math.sqrt((height * weight) / 3600),
    formula: '√(height × weight ÷ 3600)',
    work: `√(${height} × ${weight} ÷ 3600) = √${fmt((height * weight) / 3600, 4)}`,
  }
}

export function devineIdealWeight({ sex, height }: Body): Worked {
  const base = sex === 'male' ? 50 : 45.5
  return {
    value: base + 2.3 * (height / CM_PER_INCH - 60),
    formula: `${base} + 2.3 × (height ÷ ${CM_PER_INCH} − 60)`,
    work: `${base} + 2.3 × (${height} ÷ ${CM_PER_INCH} − 60)`,
  }
}

export const VOLUME_METHODS = {
  watson: {
    label: 'Watson (adults)',
    note: 'The usual choice for adults. Uses age for men only.',
    audience: 'adult',
    calc: watson,
  },
  hume: {
    label: 'Hume-Weyers (adults)',
    note: 'Guideline-accepted alternative to Watson; usually gives a similar answer.',
    audience: 'adult',
    calc: humeWeyers,
  },
  fixed: {
    label: 'Fixed % of weight (60% men, 55% women)',
    note: 'Quick estimate. NKF-DOQI advises against it because it overestimates body water.',
    audience: 'adult',
    calc: fixedFraction,
  },
  morgenstern: {
    label: 'Morgenstern (children)',
    note: 'Developed in children on PD.',
    audience: 'child',
    calc: morgenstern,
  },
  mellits: {
    label: 'Mellits-Cheek (children)',
    note: 'Older pediatric formula, developed in healthy children.',
    audience: 'child',
    calc: mellitsCheek,
  },
} satisfies Record<string, BodyMethod>

export const BSA_METHODS = {
  dubois: { label: 'Du Bois', calc: (body: Body) => power(0.007184, 0.425, 0.725, body) },
  gehan: { label: 'Gehan-George', calc: (body: Body) => power(0.0235, 0.51456, 0.42246, body) },
  haycock: { label: 'Haycock', calc: (body: Body) => power(0.024265, 0.5378, 0.3964, body) },
  mosteller: { label: 'Mosteller', calc: mosteller },
}

export type VolumeMethod = keyof typeof VOLUME_METHODS
export type BsaMethod = keyof typeof BSA_METHODS
