# Plan 004: Trazabilidad por circuito en los cuadros de locales y servicios generales

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `advisor-plans/README.md`.

> **Drift check (run first)**:
> `git diff --stat 4390e1b..HEAD -- lib/calculation-explanations.mjs components/interior-circuits-panel.tsx tests/interior-circuits.test.mjs`
> On a mismatch with "Current state", STOP.

## Status

- **Priority**: P2
- **Effort**: M
- **Risk**: LOW
- **Depends on**: `advisor-plans/001-unidades-y-modo-didactico.md`
- **Category**: bug
- **Planned at**: commit `4390e1b`, 2026-11-30

## Why this matters

Los cuadros de locales y servicios generales no tienen circuitos fijos como la
vivienda: cada fila es libre y se dimensiona con el motor compartido. El modo
didáctico de esa card muestra, por circuito, una sola línea con
`W · m · mm² · A · %` y nada más: no dice qué intensidad de cálculo tiene, qué
`Iz` salió de tabla, cuánta sección pide la caída, ni qué criterio decidió la
sección adoptada. Tampoco muestra los avisos del cuadro —por ejemplo, que la
suma de circuitos supera la potencia prevista del suministro—, que sí aparecen
en rojo arriba. Para un local con diez circuitos libres, el desarrollo didáctico
es hoy una tabla de resultados disfrazada de explicación.

## Current state

- `lib/calculation-explanations.mjs:715` — firma actual y el único lugar donde
  se usa `size`:
  ```js
  export function explainInteriorCircuits(supply, board, circuits, size) {
    ...
    const result = size(circuit)                                         // :754
    value: `${fmt(circuit.powerW, 0)} W · ${fmt(circuit.lengthM, 1)} m · ${result.section == null ? '—' : `${result.section} mm²`} · ${result.protection == null ? '—' : `${result.protection} A`} · ${result.dropPercent == null ? '—' : `${fmt(result.dropPercent, 2)} %`}`, // :757
  ```
- `components/interior-circuits-panel.tsx:89-92` — el panel descarta todo menos
  tres campos:
  ```tsx
  const explanation = explainInteriorCircuits(supply, board, supply.circuits, circuit => {
    const result = sizeInteriorCircuit(circuit as CircuitRow, supply)
    return { section: result.finalSection, protection: result.protection, dropPercent: result.dropPercent }
  })
  ```
- `lib/line-sizing.mjs:368-403` — `sizeLine` devuelve, entre otros:
  `ratedCurrent`, `sectionByDrop`, `minimumSection`, `finalSection`,
  `tableCurrent`, `correctedCurrent`, `protection`, `dropPercent`, `problems`,
  `issues`, `voltageV`, `maxDropPercent`.
- `lib/interior-circuits.mjs:94-131` — `evaluateBoard` devuelve `problems`
  (cuadro sin circuitos, suma que supera la potencia del suministro, intensidad
  fuera de serie) y `requirements`.
- `tests/interior-circuits.test.mjs:108` — test de wiring que exige
  `explanationMode === 'didactic' && <CalculationSteps`; no debe romperse.
- Convención: el modo didáctico **nunca recalcula** — formatea lo que el motor
  devolvió (ver la cabecera de `lib/calculation-explanations.mjs:1-8`).

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm typecheck` | exit 0 |
| Suites afectadas | `node --test tests/interior-circuits.test.mjs tests/interior-explanations.test.mjs` | todas pasan |
| Suite completa | `pnpm test` | todas pasan |

## Scope

**In scope**:
- `lib/calculation-explanations.mjs`
- `components/interior-circuits-panel.tsx`
- `tests/interior-explanations.test.mjs`

**Out of scope**:
- `lib/line-sizing.mjs` — el motor ya devuelve todo; no se toca.
- `lib/interior-circuits.mjs` — `evaluateBoard` no cambia.
- El cálculo de la sección o de la protección: este plan solo lee.
- `components/interior-panel.tsx` — el DGMP de vivienda es otro plan (003).

## Git workflow

- Rama: `advisor/004-trazabilidad-cuadros-locales`
- Commits: `feat(didactico): …`
- No push, no PR.

## Steps

### Step 1: el callback `size` devuelve el resultado completo del motor

Cambiar el contrato documentándolo con JSDoc en la función, y aceptar las dos
formas para no romper llamadas existentes:

```js
/**
 * @param {(circuit: object) => object} size resultado de `sizeLine` (o el
 *   subconjunto histórico `{ section, protection, dropPercent }`).
 */
const sectionOf = result => result.finalSection ?? result.section ?? null
```

**Ojo, el paso `board-circuits` que ya existe también lee `result.section`**
(`lib/calculation-explanations.mjs:757`). Con el contrato nuevo ese campo ya no
llega: cambiá esa fila para que use `sectionOf(result)`. Es el único cambio que
necesita el paso existente; `result.protection` y `result.dropPercent` siguen
existiendo en el resultado de `sizeLine`.

En `components/interior-circuits-panel.tsx:89-92`:

```tsx
const explanation = explainInteriorCircuits(supply, board, supply.circuits, circuit =>
  sizeInteriorCircuit(circuit as CircuitRow, supply),
  { powerUnit },
)
```

(`powerUnit` viene del plan 001.)

**Verify**: `pnpm typecheck` → exit 0

### Step 2: paso `board-circuits-trace` con las cifras del motor

Agregar después de `board-circuits` y antes de `board-rules`. Dos filas por
circuito, para que cada columna quede legible sin inventar un tipo de paso
nuevo (`ExplanationStep.kind` no tiene una tabla multicolumna y este plan no la
agrega):

```js
...(circuits.length === 0 ? [] : [{
  id: 'board-circuits-trace',
  title: 'Trazabilidad de cada circuito',
  kind: 'table',
  rows: circuits.flatMap(circuit => {
    const result = size(circuit)
    const label = circuit.description || 'Circuito'
    const section = sectionOf(result)
    return [
      {
        label: `${label} · corrientes`,
        value: `Ib ${result.ratedCurrent == null ? '—' : `${fmt(result.ratedCurrent, 2)} A`} · Iz ${result.correctedCurrent == null ? '—' : `${fmt(result.correctedCurrent, 1)} A`} · In ${result.protection == null ? '—' : `${fmt(result.protection, 0)} A`}`,
      },
      {
        label: `${label} · sección`,
        value: `caída pide ${result.sectionByDrop == null ? '—' : `${fmt(result.sectionByDrop, 2)} mm²`} · mínimo ${result.minimumSection == null ? '—' : `${fmt(result.minimumSection, 0)} mm²`} · adoptada ${section == null ? 'sin sección admisible' : `${fmt(section, 1)} mm²`} · e ${result.dropPercent == null ? '—' : `${fmt(result.dropPercent, 2)} %`}`,
      },
    ]
  }),
  note: 'Cada circuito se dimensiona con el mismo motor que la LGA y la DI: sección por caída, sección mínima de la ITC-BT-19 y la intensidad admisible de la tabla corregida por agrupamiento. Adoptar la sección es cumplir las tres a la vez.',
}]),
```

**Verify**: `pnpm typecheck` → exit 0

### Step 3: paso `board-governing` — qué criterio decidió cada sección

Solo con circuitos. Una fila por circuito, con el criterio nombrado:

```js
...(circuits.length === 0 ? [] : [{
  id: 'board-governing',
  title: 'Qué decide la sección',
  kind: 'table',
  rows: circuits.map(circuit => {
    const result = size(circuit)
    const section = sectionOf(result)
    const drop = result.sectionByDrop ?? 0
    const minimum = result.minimumSection ?? 0
    const floor = Math.max(drop, minimum)
    const governing = section == null
      ? 'ninguna sección comercial cumple la caída y la corriente a la vez'
      : section > floor
        ? 'la intensidad admisible: la sección que piden la caída y el mínimo no alcanza para Iz'
        : drop >= minimum
          ? 'la caída de tensión'
          : 'el mínimo de la ITC-BT-19'
    return { label: circuit.description || 'Circuito', value: governing }
  }),
  note: 'El criterio se deduce comparando la sección adoptada con la que piden la caída y el mínimo: si la adoptada es mayor que las dos, la que manda es la intensidad admisible. Es una lectura del resultado, no un segundo cálculo.',
}]),
```

**Verify**: `pnpm typecheck` → exit 0

### Step 4: avisos del cuadro dentro del desarrollo

Después de `board-governing`:

```js
...(board.problems?.length ? [{
  id: 'board-problems',
  title: 'Avisos del cuadro',
  kind: 'list',
  items: board.problems,
}] : []),
```

`board.problems` ya los emite `evaluateBoard` y la card los pinta en rojo arriba
(`components/interior-circuits-panel.tsx:177-181`). No los reformules: pasalos
tal cual, para que el desarrollo y la card digan exactamente lo mismo.

**Verify**: `pnpm typecheck` → exit 0

### Step 5: tests

En `tests/interior-explanations.test.mjs`, importar también
`explainInteriorCircuits` (si el plan 001 ya lo hizo, reutilizá el import) y
agregar un fixture con un circuito real dimensionado:

```js
import { sizeInteriorCircuit } from '../lib/interior-circuits.mjs'

const supply = {
  id: 's1',
  label: 'Servicios generales',
  system: 'single-phase',
  powerW: 20000,
  method: 'B1',
  insulation: 'PVC',
  installation: 'air',
  layout: 'embedded',
  circuits: [
    { id: 'c1', description: 'Alumbrado portal', use: 'alumbrado', powerW: 800, lengthM: 30 },
    { id: 'c2', description: 'Motor ascensor', use: 'otros', powerW: 9000, lengthM: 25 },
  ],
}
const board = { totalPowerW: 9800, ib: 42.6, switchA: 50, supplyIb: 86.96, supplySwitchA: 100, supplyMaxPowerW: 23000, sensitivityMa: 30, problems: [], requirements: [] }
const size = circuit => sizeInteriorCircuit(circuit, supply)

test('el desarrollo del cuadro de locales traza Ib, Iz e In de cada circuito', () => {
  const steps = explainInteriorCircuits(supply, board, supply.circuits, size).steps
  const trace = steps.find(step => step.id === 'board-circuits-trace')
  assert.ok(trace, 'hay un paso de trazabilidad')
  assert.equal(trace.rows.length, 4, 'dos filas por circuito')
  assert.match(trace.rows[0].label, /Alumbrado portal · corrientes/)
  assert.match(trace.rows[0].value, /Ib /)
  assert.match(trace.rows[0].value, /Iz /)
  assert.match(trace.rows[0].value, /In /)
  assert.match(trace.rows[1].value, /caída pide /)
  assert.match(trace.rows[1].value, /mínimo /)
})

test('el desarrollo del cuadro nombra el criterio que decide cada sección', () => {
  const rows = explainInteriorCircuits(supply, board, supply.circuits, size).steps
    .find(step => step.id === 'board-governing').rows
  assert.equal(rows.length, 2)
  for (const row of rows) {
    assert.match(row.value, /caída de tensión|mínimo de la ITC-BT-19|intensidad admisible|ninguna sección comercial/)
  }
})

test('los avisos del cuadro entran al desarrollo sin reformularse', () => {
  const withProblem = { ...board, problems: ['La suma de circuitos (20000 W) supera la potencia prevista del suministro (20000 W).'] }
  const step = explainInteriorCircuits(supply, withProblem, supply.circuits, size).steps
    .find(candidate => candidate.id === 'board-problems')
  assert.deepEqual(step.items, withProblem.problems)
})
```

**Verify**: `node --test tests/interior-explanations.test.mjs` → todas pasan.

### Step 6: suite completa

**Verify**: `pnpm test` → todas pasan, en particular
`tests/interior-circuits.test.mjs:108` (el wiring del modo didáctico).

## Test plan

- `tests/interior-explanations.test.mjs`: tres casos nuevos (trazabilidad,
  criterio, avisos), con dos circuitos reales dimensionados por el motor.
- Patrón: `tests/calculation-explanations.test.mjs`, que arma un `sizeLine` real
  y lee pasos por `id` en lugar de fabricar resultados a mano.

## Done criteria

- [ ] `pnpm typecheck` exit 0
- [ ] `pnpm test` exit 0
- [ ] Existen los pasos `board-circuits-trace`, `board-governing` y
      `board-problems` (el último, condicional)
- [ ] `grep -n "sectionOf" lib/calculation-explanations.mjs` devuelve la
      definición y al menos un uso
- [ ] `git status` sin archivos fuera del Scope
- [ ] Fila del `advisor-plans/README.md` actualizada

## STOP conditions

- El panel no puede pasar el resultado completo porque `sizeInteriorCircuit` no
  devuelve `ratedCurrent`/`correctedCurrent`/`sectionByDrop`.
- `board.problems` no existe (sería otro `evaluateBoard`).
- Los tests de `tests/interior-circuits.test.mjs` fallan por el wiring: parar y
  reportar, porque significaría que el panel cambió de forma inesperada.
- Aparece la tentación de agregar un `kind` nuevo a `ExplanationStep`: eso toca
  `components/calculation-steps.tsx` y el plan 005 lo tiene reservado. Parar.

## Maintenance notes

- `sectionOf` es el único punto que tolera el contrato viejo del callback. Cuando
  no quede ninguna llamada con `{ section, protection, dropPercent }`, borralo
  junto con el `?? result.section` y dejá `result.finalSection`.
- La deducción del criterio (`section > floor`) es una **lectura**, no una
  decisión del motor. Si algún día el motor empieza a devolver el criterio que
  gobernó (por ejemplo `governingCriterion` en `sizeLine`), reemplazá esta lógica
  por ese campo y borrá el comentario que la justifica.
- Lo que un revisor mira: que ninguna fila del desarrollo introduzca un número
  que el motor no haya producido. La regla de la cabecera del módulo es la que
  se rompe con más facilidad en una tabla nueva.
