# Plan 001: El desarrollo didáctico respeta la unidad de potencia elegida

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `advisor-plans/README.md`.

> **Drift check (run first)**:
> `git diff --stat 4390e1b..HEAD -- lib/calculation-explanations.mjs components/interior-panel.tsx components/interior-circuits-panel.tsx tests/interior-explanations.test.mjs`
> If any in-scope file changed since this plan was written, compare the
> "Current state" excerpts against the live code before proceeding; on a
> mismatch, treat it as a STOP condition.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `4390e1b`, 2026-11-30

## Why this matters

El usuario puede elegir entre vatios y kilovatios en *Parámetros de cálculo*, y
toda la interfaz lo respeta. Dos de los seis explicadores didácticos no: escriben
la potencia con `Intl.NumberFormat` y le pegan la cadena `W` a mano. Con la
preferencia en `kW`, la tabla de Cuadros dice `5,75 kW` y dos centímetros más
abajo el desarrollo del cálculo dice `5750 W`. Mismo número, dos unidades: el
modo didáctico —que existe justamente para que los números se puedan seguir—
contradice a la tarjeta que está explicando. Además el texto promete «misma
unidad que el resto de la interfaz» y no la cumple.

## Current state

- `lib/calculation-explanations.mjs` — los seis explicadores. Ya importa
  `formatPower` en la línea 25 (`import { formatPower } from './power-units.mjs'`),
  y `explainLoadForecast` / `explainLineCalculation` ya lo usan con `powerUnit`.
- `lib/power-units.mjs` — `formatPower(watts, unit)` devuelve `'5.750 W'` o
  `'5,75 kW'`. Es la única función que hay que usar.
- `components/interior-panel.tsx:467` — llama a `explainInterior`.
- `components/interior-circuits-panel.tsx:89` — llama a `explainInteriorCircuits`.

Estado actual exacto de las dos funciones (verificado en `4390e1b`):

```js
// lib/calculation-explanations.mjs:548
export function explainInterior(state, evaluation, meta = {}) {
  ...
  { label: 'Potencia prevista', value: `${fmt(state.powerW, 0)} W` },          // :576
  { label: 'Potencia contratada', value: state.contractedPowerW > 0 ? `${fmt(state.contractedPowerW, 0)} W` : 'Sin definir' }, // :578
  result: evaluation.maxPowerW == null ? '—' : `${fmt(evaluation.maxPowerW, 0)} W`, // :589
  substitution: evaluation.icpCurrentA == null ? 'Sin potencia contratada' : `I_ICP = ${fmt(state.contractedPowerW, 0)} W / 230 V`, // :597
}

// lib/calculation-explanations.mjs:715
export function explainInteriorCircuits(supply, board, circuits, size) {
  ...
  { label: 'Potencia prevista', value: `${fmt(supply.powerW, 0)} W` },        // :727
  { label: 'Potencia máxima con ese IGA', value: board.supplyMaxPowerW == null ? '—' : `${fmt(board.supplyMaxPowerW, 0)} W` }, // :729
  substitution: `Ib = ${fmt(board.totalPowerW, 0)} W / (${factor} · ${...} V)`, // :737
  value: `${fmt(circuit.powerW, 0)} W · ...`                                   // :757
}
```

Convención del repo: los explicadores reciben un objeto de opciones con
`powerUnit` por defecto `'W'`, y formatean con `formatPower`. Ver
`explainLineCalculation` (`lib/calculation-explanations.mjs:305`):
`{ system = 'three-phase', line = 'lga', powerUnit = 'W' } = {}`. Igualar eso.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm typecheck` | exit 0 |
| Suite completa | `pnpm test` | todas pasan |
| Suite de explicaciones | `node --test tests/interior-explanations.test.mjs tests/calculation-explanations.test.mjs tests/load-explanation.test.mjs` | todas pasan |

## Scope

**In scope** (los únicos archivos que se modifican):
- `lib/calculation-explanations.mjs`
- `components/interior-panel.tsx`
- `components/interior-circuits-panel.tsx`
- `tests/interior-explanations.test.mjs`

**Out of scope** (NO tocar aunque parezca relacionado):
- `lib/power-units.mjs` — la conversión ya es correcta; el bug está en quien no
  la usa.
- `explainMeterCenter`, `explainHousingPoints` — no imprimen potencias en W.
- `lib/export-formats.mjs` — los reportes ya reciben el valor formateado.
- Cualquier cambio de persistencia: la unidad guardada sigue siendo el vatio.

## Git workflow

- Rama: `advisor/001-unidades-didactico`
- Commits convencionales, en español como el resto del repo: `fix(didactico): …`
- No hacer push ni abrir PR.

## Steps

### Step 1: `explainInterior` acepta `powerUnit` dentro de `meta`

Cambiar las cuatro interpolaciones a `formatPower(valor, powerUnit)` y leer la
unidad de `meta`:

```js
export function explainInterior(state, evaluation, meta = {}) {
  const powerUnit = meta.powerUnit ?? 'W'
  ...
```

Las cuatro líneas de `Current state` pasan a:

```js
{ label: 'Potencia prevista', value: formatPower(state.powerW, powerUnit) },
{ label: 'Potencia contratada', value: state.contractedPowerW > 0 ? formatPower(state.contractedPowerW, powerUnit) : 'Sin definir' },
result: evaluation.maxPowerW == null ? '—' : formatPower(evaluation.maxPowerW, powerUnit),
substitution: evaluation.icpCurrentA == null ? 'Sin potencia contratada' : `I_ICP = ${formatPower(state.contractedPowerW, powerUnit)} / 230 V`,
```

Ojo: la línea de `I_ICP` divide por `230 V`. Con `kW` el texto queda
`I_ICP = 5,75 kW / 230 V`, que sigue siendo dimensionalmente correcto
(kW/V = kA/… no: kW/V = mA·1000). **No** reescribas la fórmula: deja
`I_ICP = <potencia> / 230 V` tal cual, solo cambia cómo se formatea la potencia.
Si te resulta ambiguo, el criterio es: formatear igual que la tarjeta de arriba,
no recalcular nada.

**Verify**: `pnpm typecheck` → exit 0

### Step 2: `explainInteriorCircuits` acepta un quinto argumento de opciones

```js
export function explainInteriorCircuits(supply, board, circuits, size, { powerUnit = 'W' } = {}) {
```

Y aplicar `formatPower` a las cuatro interpolaciones: `supply.powerW`,
`board.supplyMaxPowerW`, `board.totalPowerW` (dentro de `substitution`) y
`circuit.powerW` (dentro de la fila de cada circuito). El `factor` y la tensión
de la sustitución no cambian.

**Verify**: `pnpm typecheck` → exit 0

### Step 3: los dos paneles pasan la unidad

`components/interior-panel.tsx:467` — el tercer argumento hoy es
`{ grade, circuits, differentialDevices }`; agregar `powerUnit`:

```tsx
const interiorExplanation = explainInterior(
  { igaA: dwelling.housingIgaA ?? null, powerW: dwelling.powerW, ...inputs },
  evaluation,
  { grade, circuits, differentialDevices, powerUnit },
)
```

`components/interior-circuits-panel.tsx:89` — agregar el quinto argumento:

```tsx
const explanation = explainInteriorCircuits(supply, board, supply.circuits, circuit => { ... }, { powerUnit })
```

`powerUnit` ya es prop de los dos componentes (`interior-panel.tsx:311`,
`interior-circuits-panel.tsx:68`).

**Verify**: `pnpm typecheck` → exit 0

### Step 4: tests

En `tests/interior-explanations.test.mjs`, agregar dos casos. El patrón del
archivo es el que ya está: construir `state`, `evaluateInterior(state)` y leer
los pasos con `explanation.steps.find(step => step.id === id)`.

```js
import { explainInterior, explainInteriorCircuits } from '../lib/calculation-explanations.mjs'

test('el desarrollo del DGMP respeta la unidad de potencia elegida', () => {
  const kw = explainInterior(state, evaluateInterior(state), { grade: 'basic', circuits, differentialDevices, powerUnit: 'kW' })
  const inputs = kw.steps.find(step => step.id === 'interior-inputs')
  const row = label => inputs.rows.find(entry => entry.label === label)
  assert.equal(row('Potencia prevista').value, '5,75 kW')
  assert.equal(row('Potencia contratada').value, '5,75 kW')

  const w = explainInterior(state, evaluateInterior(state), { grade: 'basic', circuits, differentialDevices })
  assert.equal(w.steps.find(step => step.id === 'interior-inputs').rows.find(entry => entry.label === 'Potencia prevista').value, '5.750 W',
    'sin preferencia sigue imprimiendo vatios')
})

test('el desarrollo del cuadro de locales respeta la unidad de potencia elegida', () => {
  const supply = { id: 's1', label: 'Servicios generales', system: 'single-phase', powerW: 12000, method: 'B1', insulation: 'PVC', installation: 'air', layout: 'embedded', circuits: [] }
  const board = { totalPowerW: 0, ib: 0, switchA: null, supplyIb: 52.17, supplySwitchA: 63, supplyMaxPowerW: 14490, sensitivityMa: 30 }
  const size = () => ({ finalSection: null, protection: null, dropPercent: null })

  const kw = explainInteriorCircuits(supply, board, [], size, { powerUnit: 'kW' })
  const rows = kw.steps.find(step => step.id === 'board-inputs').rows
  assert.equal(rows.find(r => r.label === 'Potencia prevista').value, '12 kW')
  assert.equal(rows.find(r => r.label === 'Potencia máxima con ese IGA').value, '14,49 kW')

  const w = explainInteriorCircuits(supply, board, [], size)
  assert.equal(w.steps.find(step => step.id === 'board-inputs').rows.find(r => r.label === 'Potencia prevista').value, '12.000 W')
})
```

Si los valores esperados no coinciden exactamente (`12 kW` vs `12,00 kW`), NO
cambies `formatPower`: ajustá el literal del test a lo que devuelve, que es la
misma función que usa el resto de la app.

**Verify**: `node --test tests/interior-explanations.test.mjs` → todas pasan,
incluidos los dos tests nuevos.

### Step 5: suite completa

**Verify**: `pnpm test` → todas pasan. No debe romperse
`tests/interior-installation.test.mjs` (lee `interior-icp`) ni
`tests/housing-points-overrides.test.mjs`.

## Test plan

- Archivo: `tests/interior-explanations.test.mjs` (ya existe, se extiende).
- Casos: (1) `explainInterior` con `powerUnit: 'kW'` formatea prevista y
  contratada en kW; (2) `explainInterior` sin `powerUnit` sigue en W
  (no-regresión); (3) `explainInteriorCircuits` con `powerUnit: 'kW'` formatea
  prevista y máxima en kW; (4) sin opciones sigue en W.
- Patrón estructural: los tres tests que ya viven en ese archivo.

## Done criteria

Todo debe cumplirse:

- [ ] `pnpm typecheck` exit 0
- [ ] `pnpm test` exit 0; los cuatro casos nuevos existen y pasan
- [ ] `grep -n "fmt(state.powerW, 0)} W" lib/calculation-explanations.mjs` y
      `grep -n "fmt(supply.powerW, 0)} W" lib/calculation-explanations.mjs` no
      devuelven resultados
- [ ] `git status` no muestra archivos fuera del Scope
- [ ] Fila de `advisor-plans/README.md` actualizada

## STOP conditions

Parar y reportar (sin improvisar) si:

- `lib/calculation-explanations.mjs` no contiene las líneas citadas en
  "Current state" (el archivo derivó desde `4390e1b`).
- `formatPower` no está importado en el módulo, o su firma no es
  `(watts, unit)`.
- Un test existente falla con un mensaje que no sea de formato de número: eso
  significaría que el formateo arrastra un cambio de valor, y eso no es lo que
  este plan autoriza.
- Aparece un tercer consumidor de `explainInterior` que no esté en el Scope.

## Maintenance notes

- `powerUnit` ya viaja como prop desde `load-calculator.tsx` hasta los dos
  paneles; si mañana se agrega un tercer panel interior, tiene que pasarla
  también. Un test de wiring en `tests/explanation-mode.test.mjs` puede
  protegerlo si se detecta la regresión dos veces.
- Lo que un revisor debe mirar: que ningún valor haya cambiado, solo su
  presentación. El test de no-regresión con `W` es el guardarraíl.
- Diferido a propósito: unificar el formateo de `I_ICP` (hoy mezcla potencia y
  tensión en un mismo cociente). Es correcto dimensionalmente y reescribirlo
  pide revisar el texto normativo de la ITC-BT-17; fuera de este plan.

## Resultado de ejecución

Ejecutado el 2026-11-30 sobre `4390e1b`, sin commits (el usuario no los pidió).

- `lib/calculation-explanations.mjs`: `explainInterior` lee `meta.powerUnit` y
  `explainInteriorCircuits` acepta `{ powerUnit }` como quinto argumento; las
  ocho interpolaciones usan `formatPower`.
- `components/interior-panel.tsx` y `components/interior-circuits-panel.tsx`
  pasan la unidad.
- `tests/interior-explanations.test.mjs`: dos casos nuevos. El literal en W se
  ajustó a `5750 W` porque `es-ES` no agrupa cuatro dígitos — la nota ya estaba
  en `tests/calculation-explanations.test.mjs:121`.
- Evidencia: `pnpm typecheck` limpio, `pnpm test` 846/846, `pnpm build` OK.

**Consecuencia registrada**: la sustitución del ICP y la de `Ib` del cuadro de
locales también pasan a la unidad elegida, así que en modo `kW` se leen
`I_ICP = 5,75 kW / 230 V` e `Ib = 12,00 kW / (1 · 230 V)`. Es correcto
(kW/V = kA), y el resultado en amperios queda en la línea siguiente, pero un
purista puede leerlo mal. Si molesta, la corrección es dejar las **sustituciones**
siempre en vatios (`W/V` da amperios) y mantener las **filas de datos** en la
unidad del proyecto.
