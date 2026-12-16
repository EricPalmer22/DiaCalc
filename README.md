# DiaCalc

A small calculator for peritoneal dialysis (PD) dose that works for 1 to 7 treatment days a week.

It is for double-checking work, not for prescribing. A clinician must confirm every result.

## Run it

```
npm install
npm run dev
```

`npm test` checks the math. `npm run build` makes a static site in `dist/`.

To put it on a server, see [DEPLOY.md](DEPLOY.md).

## The core calculation

```
Weekly Kt/V = (D/P urea × liters drained per PD day ÷ V) × PD days
            + (urine urea ÷ serum urea × liters of urine per day ÷ V) × 7
```

V is body water. Dialysis counts only on the days it is done; the kidneys work all 7.
To get the dose needed for a target, the same formula is solved for the drained volume.

## Choices the user can make

- Body water: Watson, Hume-Weyers, fixed % of weight, Morgenstern, Mellits-Cheek, or a known value
- Body surface area: Du Bois, Gehan-George, Haycock, Mosteller
- Creatinine clearance (optional), with the kidney part averaged with urea or not

Ideal body weight (Devine) is shown for adults as a reference. It does not affect the dose.

## Known limits

- Multiplying by PD days treats blood urea as steady. With days off it is not.
- The needed dose assumes D/P and ultrafiltration stay the same when the prescription changes.
- NKF-DOQI 1997 prints the Hume-Weyers male height coefficient as 0.192786. This app uses 0.194786,
  as other published sources do. The difference is about 0.3 L.
- Some sources print the Watson male age coefficient as 0.09156. This app uses 0.09516, as NKF-DOQI does.

Sources are linked at the bottom of the app.

## Where things are

- `src/bodyFormulas.ts`: body water and surface area formulas
- `src/calc.ts`: Kt/V, dose and creatinine math, plus the worked steps
- `src/form.ts`: input fields, limits and validation
