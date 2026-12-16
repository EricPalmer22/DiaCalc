import type { Inputs, Plan, Results, Step } from './calc'
import { fmt } from './format'
import { CM_PER_INCH, KG_PER_POUND } from './units'

const roundUp = (ml: number) => fmt(Math.ceil(Math.round(ml) / 100) * 100, 0)
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

function CurrentDose({ current, inputs, renalWeekly }: { current: NonNullable<Results['current']>; inputs: Inputs; renalWeekly: number }) {
  const { target, daysPerWeek } = inputs
  const met = current.total >= target
  return (
    <section className="card">
      <h2>Current dose, {plural(daysPerWeek, 'day')} a week</h2>
      <p className="headline">
        <strong>{fmt(current.total, 2)}</strong> total weekly Kt/V
        <span className={met ? 'badge met' : 'badge below'}>{met ? 'Meets' : 'Below'} target of {target}</span>
      </p>
      <p>
        Dialysis {fmt(current.peritoneal, 2)} + kidneys {fmt(renalWeekly, 2)}.
        {daysPerWeek < 7 && ` Software that assumes 7 days would show ${fmt(current.sevenDayTotal, 2)}.`}
      </p>
    </section>
  )
}

function PlanTable({ plans, maxFill, selectedDays }: { plans: Plan[]; maxFill: number; selectedDays: number }) {
  return (
    <table>
      <thead>
        <tr><th>PD days</th><th>Drained per day (mL)</th><th>Filled per day (mL)</th><th>Per exchange (mL)</th></tr>
      </thead>
      <tbody>
        {plans.map(({ days, drainPerDay, fillPerDay, fillPerExchange }) => (
          <tr key={days} className={days === selectedDays ? 'selected' : undefined}>
            <td>{days}</td>
            <td>{fmt(drainPerDay, 0)}</td>
            <td>{fmt(fillPerDay, 0)}</td>
            <td className={fillPerExchange > maxFill ? 'too-high' : undefined}>
              {fmt(fillPerExchange, 0)}{fillPerExchange > maxFill && ' ⚠'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function NeededDose({ inputs, plans, maxFill }: { inputs: Inputs; plans: Plan[]; maxFill: number }) {
  const { daysPerWeek, exchanges, lastFill, target } = inputs
  const plan = plans.find(({ days }) => days === daysPerWeek)
  if (!plan) {
    return (
      <section className="card">
        <h2>Dose needed to reach {target}</h2>
        <p>The kidneys alone already reach the target, so no minimum dialysis volume was calculated.</p>
      </section>
    )
  }
  return (
    <section className="card">
      <h2>Dose needed to reach {target}</h2>
      <p className="headline">
        <strong>{exchanges} × {roundUp(plan.fillPerExchange)} mL</strong>
        {lastFill > 0 && ` + ${fmt(lastFill, 0)} mL last fill`}, {plural(daysPerWeek, 'day')} a week
        {plan.fillPerExchange > maxFill && <span className="badge below">Above usual fill limit</span>}
      </p>
      <p>
        Rounded up to the next 100 mL. The table shows the same goal spread over other schedules. ⚠ marks fills above
        the usual limit for this body size ({fmt(maxFill, 0)} mL).
      </p>
      <PlanTable plans={plans} maxFill={maxFill} selectedDays={daysPerWeek} />
      <p className="note">
        This assumes D/P and ultrafiltration stay the same. Both can change with the prescription, so repeat the collection after any change.
      </p>
    </section>
  )
}

function IdealWeight({ idealWeight, inputs }: { idealWeight: number | undefined; inputs: Inputs }) {
  if (idealWeight === undefined) {
    return (
      <section className="card">
        <h2>Ideal body weight</h2>
        <p>Not calculated. The Devine formula is for adults only.</p>
      </section>
    )
  }
  return (
    <section className="card">
      <h2>Ideal body weight</h2>
      <p className="headline">
        <strong>{fmt(idealWeight, 1)} kg</strong> ({fmt(idealWeight / KG_PER_POUND, 1)} lb)
      </p>
      <p>
        The weight entered, {inputs.weight} kg, is {fmt((inputs.weight / idealWeight) * 100, 0)}% of ideal. For reference only; the dose
        above uses the weight entered.
      </p>
      {inputs.height < 60 * CM_PER_INCH && (
        <p className="note">This patient is under 5 feet tall. The Devine formula starts at 5 feet, so treat this as a rough figure.</p>
      )}
    </section>
  )
}

function WorkedMath({ steps }: { steps: Step[] }) {
  return (
    <section className="card">
      <h2>How this was calculated</h2>
      <p>Steps show rounded numbers, but the calculator keeps full precision. Checking by hand may differ slightly in the last digit.</p>
      <ol className="steps">
        {steps.map(({ title, why, formula, work, result }) => (
          <li key={title}>
            <h3>{title}</h3>
            <p>{why}</p>
            <div className="math">
              <div>{formula}</div>
              <div>= {work}</div>
              <div><strong>= {result}</strong></div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function ResultsView({ inputs, results }: { inputs: Inputs; results: Results }) {
  const { current, plans, maxFill, renalWeekly, creatinineClearance, idealWeight, steps, warnings } = results
  return (
    <>
      {warnings.length > 0 && (
        <section className="card warnings">
          <h2>Check these</h2>
          <ul>{warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
        </section>
      )}
      {current && <CurrentDose current={current} inputs={inputs} renalWeekly={renalWeekly} />}
      <NeededDose inputs={inputs} plans={plans} maxFill={maxFill} />
      {creatinineClearance !== undefined && (
        <section className="card">
          <h2>Creatinine clearance</h2>
          <p className="headline"><strong>{fmt(creatinineClearance, 1)}</strong> L/week/1.73 m²</p>
          <p>A second way to look at clearance. Older guidelines aimed for about 60; newer ones no longer set a target.</p>
        </section>
      )}
      <IdealWeight idealWeight={idealWeight} inputs={inputs} />
      <WorkedMath steps={steps} />
    </>
  )
}
