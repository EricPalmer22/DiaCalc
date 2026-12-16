import { useState } from 'react'
import { calculate } from './calc'
import { EMPTY_FORM, EXAMPLE_FORM, FIELDS, parseForm } from './form'
import { InputForm } from './InputForm'
import { ResultsView } from './ResultsView'
import { Sources } from './Sources'

export function App() {
  const [form, setForm] = useState(EMPTY_FORM)
  const { heightUnit, weightUnit } = form
  const parsed = parseForm(form)

  return (
    <>
      <header>
        <div>
          <h1>DiaCalc</h1>
          <p>Peritoneal dialysis dose for any number of days per week</p>
        </div>
        <div className="actions">
          <button type="button" onClick={() => setForm(EXAMPLE_FORM)}>Load example</button>
          <button type="button" onClick={() => setForm({ ...EMPTY_FORM, heightUnit, weightUnit })}>Clear</button>
        </div>
      </header>
      <main>
        <InputForm form={form} onChange={(changes) => setForm({ ...form, ...changes })} />
        <div className="output">
          {'inputs' in parsed ? (
            <ResultsView inputs={parsed.inputs} results={calculate(parsed.inputs)} />
          ) : (
            <section className="card">
              <h2>Results</h2>
              <p>Still needed or out of range:</p>
              <ul>
                {parsed.incomplete.map((name) => <li key={name}>{FIELDS[name].label}</li>)}
              </ul>
            </section>
          )}
          <Sources />
        </div>
      </main>
      <footer>
        For checking work, not for prescribing. A clinician must confirm every result. Nothing you enter is saved or sent anywhere.
      </footer>
    </>
  )
}
