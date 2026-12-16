const SOURCES = [
  {
    title: 'ISPD expert answer: Kt/V when PD is not done 7 days a week',
    url: 'https://ispd.org/question/i-would-like-to-know-how-best-to-calculate-a-pd-kt-v-when-the-patient-is-prescribed-incremental-therapy-and-not-performing-pd-treatments-7-days-a-week-most-esrd-labs-do-not-calculate-this-for-us-bu/',
  },
  {
    title: 'ISPD nurse committee answer: dialysate × PD days, kidneys × 7',
    url: 'https://ispd.org/question/im-working-as-a-nurse-and-i-have-a-patient-doing-pd-dialysis-5-days-per-week-and-im-preparing-for-kt-v-for-this-patient-my-question-is-do-i-need-to-calculate-the-dialysate-for-5-days-and-renal-for/',
  },
  { title: 'Teitelbaum 2018: estimating a starting prescription', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5967680' },
  { title: 'NKF-DOQI 1997: body formulas and collection rules', url: 'https://www.kidney.org/sites/default/files/1997%20PD.pdf' },
  { title: 'World J Nephrol 2018: body water formulas', url: 'https://www.wjgnet.com/2220-6124/tables/v7/i1/1.htm' },
  { title: 'Morgenstern 2006: body water in children on PD', url: 'https://pubmed.ncbi.nlm.nih.gov/16319190/' },
  { title: 'Pai & Paloucek 2000: origin of the ideal body weight formulas', url: 'https://pubmed.ncbi.nlm.nih.gov/10981254/' },
  { title: 'Summary of the ISPD 2020 recommendations', url: 'https://www.nephjc.com/news/ispd2020adequacy' },
]

export function Sources() {
  return (
    <details className="card">
      <summary>Collection tips and sources</summary>
      <ul>
        <li>Collect urine and dialysis fluid on the same day, with PD done as usual.</li>
        <li>If the patient voids fewer than 3 times a day, use a 48-hour urine collection.</li>
        <li>On a cycler, draw blood midway through the daytime period. For CAPD done daily, any time is fine.</li>
        <li>Wait at least 4 weeks after peritonitis before measuring.</li>
        <li>Kidney function falls over time. Recheck it regularly, especially with days off.</li>
        <li>Kt/V is one measure. Symptoms, fluid status and nutrition matter too.</li>
      </ul>
      <ul>
        {SOURCES.map(({ title, url }) => <li key={url}><a href={url} target="_blank" rel="noreferrer">{title}</a></li>)}
      </ul>
    </details>
  )
}
