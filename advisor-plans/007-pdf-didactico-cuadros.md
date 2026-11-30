# Plan 007: El PDF imprime el desarrollo didáctico de Cuadros

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `advisor-plans/README.md`.

> **Drift check (run first)**:
> `git diff --stat 4390e1b..HEAD -- components/interior-panel.tsx components/load-calculator.tsx lib/calculation-explanations.mjs`
> On a mismatch with "Current state", STOP. Este plan asume aplicados los planes
> 001 (unidades), 003 (pasos nuevos del DGMP) y 005 (título propio de
> `CalculationSteps`).

## Status

- **Priority**: P3
- **Effort**: M
- **Risk**: MED
- **Depends on**: `advisor-plans/001-…`, `advisor-plans/003-…`, `advisor-plans/005-…`
- **Category**: bug
- **Planned at**: commit `4390e1b`, 2026-11-30

## Why this matters

El PDF de la memoria ya lleva el desarrollo didáctico de la previsión (2.1), los
contadores (6.1), la LGA (7.1) y la DI (8.1). De Cuadros —la parte que la
ITC-BT-25 hace más difícil de justificar: IGA, ICP, diferenciales, subdivisión
de C4, secciones por circuito y puntos por estancia— no lleva nada. El técnico
que firma la memoria tiene que explicar a mano justo lo que la app ya sabe
explicar en pantalla. Además, si mañana alguien cambia el panel, el PDF y la
pantalla no tienen forma de detectar que se separaron: hoy ni siquiera comparten
la entrada.

Este plan resuelve las dos cosas: un único punto de entrada
(`explainDwelling`) para las explicaciones de una vivienda y, con él, las
páginas nuevas del informe.

## Current state

- `components/interior-panel.tsx:178-202` — `resolveInteriorInputs(dwelling)`
  normaliza el interior guardado. Es una función pura; **vive en un componente**
  y por eso el informe no puede usarla sin importar React.
- `components/interior-panel.tsx:325-355` — el panel arma el estado derivado:
  ```tsx
  const inputs = resolveInteriorInputs(dwelling)
  const { c4Mode, c4Pair } = resolveC4Split(inputs)
  const evaluation = evaluateInterior({ igaA: dwelling.housingIgaA ?? null, powerW: dwelling.powerW, ...inputs, circuits: defaultCircuitsFor(dwelling.powerW) + (c4Mode - 1), c4Mode })
  const grade = housingGradeFor(dwelling.powerW)
  const circuits = housingCircuitsFor(dwelling.powerW, { hasIrve, c4Mode, c4Pair })
  const circuitIds = circuits.map(circuit => circuit.id)
  const { devices: differentialDevices } = normalizeDifferentials({ differentials: inputs.differentials, differentialType: inputs.differentialType, circuitIds, minimum: evaluation.differentials })
  ```
- `components/interior-panel.tsx:423-436` — banderas y puntos:
  ```tsx
  const foreseen = (circuitId, stored) => { const declared = inputs.pointsOverride?.[circuitId]; return declared == null ? stored : declared > 0 }
  const pointFlags = { hasHeating: foreseen('C8', inputs.hasHeating), hasCooling: foreseen('C9', inputs.hasCooling), hasDryer: foreseen('C10', inputs.hasDryer), hasIrve }
  const points = totalPoints(rooms, pointFlags)
  const effectivePoints = applyPointOverrides(points, inputs.pointsOverride)
  ```
- `components/interior-panel.tsx:467-474` — las dos explicaciones:
  ```tsx
  const interiorExplanation = explainInterior({ igaA: dwelling.housingIgaA ?? null, powerW: dwelling.powerW, ...inputs }, evaluation, { grade, circuits, differentialDevices, powerUnit })
  const pointsExplanation = explainHousingPoints(rooms, points, pointFlags)
  ```
  (con `powerUnit` del plan 001 y `installed`/`area` del plan 002; `conductorType`
  del plan 003).
- `components/load-calculator.tsx:1287-1301` — las páginas del PDF de Cuadros:
  `'10. Instalaciones interiores · ITC-BT-25'`,
  `'11. Cuadros interiores de locales y servicios generales · ITC-BT-19'`,
  `'12. Circuitos de vivienda · ITC-BT-25'`,
  `'13. Estancias de vivienda · ITC-BT-25 §4'`,
  `'14. Puntos por vivienda · mínimos y declarados · ITC-BT-25 §4'`.
  Ninguna tiene página `.1` de desarrollo.
- `components/load-calculator.tsx:1194-1222` — `addExplanationPage(title, explanation)`
  ya sabe imprimir cualquier `{ steps }`: tablas, fórmulas, selección, texto y
  listas. **No hay que tocarlo.**
- El informe se arma dentro de `downloadReport()` (líneas 1125-1304) y el bucle
  de pies de página recorre todas las páginas al final, así que agregar páginas
  intermedias es seguro.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm typecheck` | exit 0 |
| Test nuevo | `node --test tests/dwelling-explanation.test.mjs` | todas pasan |
| Suites afectadas | `node --test tests/interior-explanations.test.mjs tests/interior-panel-order.test.mjs tests/housing-points-overrides.test.mjs tests/explanation-mode.test.mjs` | todas pasan |
| Suite completa | `pnpm test` | todas pasan |
| Build | `pnpm build` | exit 0 |

## Scope

**In scope**:
- `lib/dwelling-explanation.mjs` (crear)
- `components/interior-panel.tsx`
- `components/load-calculator.tsx`
- `tests/dwelling-explanation.test.mjs` (crear)

**Out of scope**:
- `lib/calculation-explanations.mjs`: los explicadores no cambian.
- `components/calculation-steps.tsx`: el plan 005 lo cubre.
- El contenido de las tablas 10–14 del PDF: no se reordenan ni se reescriben.
- Agregar desarrollo didáctico para los cuadros de locales (sección 11): tienen
  su propia explicación en pantalla, pero su forma es otra y merece su plan.
- Decidir si las páginas salen solo en modo didáctico. Este plan las emite
  **siempre**, igual que 2.1 / 6.1 / 7.1 / 8.1.

## Git workflow

- Rama: `advisor/007-pdf-didactico-cuadros`
- Commits: `feat(informe): …` separados por paso lógico (módulo, panel, PDF).
- No push, no PR.

## Steps

### Step 1: el módulo compartido

Crear `lib/dwelling-explanation.mjs`. Debe ser JS puro (sin React) y exportar
dos cosas: la normalización del interior y la función que devuelve las dos
explicaciones de una vivienda.

```js
import { defaultCircuitsFor, evaluateInterior, resolveInterior } from './interior-installation.mjs'
import { housingCircuitsFor, housingGradeFor, resolveC4Split } from './housing-circuits.mjs'
import { normalizeDifferentials } from './differentials.mjs'
import { applyPointOverrides, totalPoints } from './housing-points.mjs'
import { explainHousingPoints, explainInterior } from './calculation-explanations.mjs'

/**
 * El interior de una vivienda, normalizado. Vive en lib/ desde este plan:
 * el informe también lo necesita y no puede importar un componente.
 *
 * @param {{ powerW: number, interior?: object | null }} dwelling
 * @returns {object}
 */
export function resolveInteriorInputs(dwelling) { /* movido tal cual desde interior-panel.tsx:178-202 */ }

/**
 * Estado derivado de una vivienda + sus dos explicaciones didácticas.
 *
 * @param {{ powerW: number, housingIgaA?: number | null, housingAreaM2?: number, interior?: object | null }} dwelling
 * @param {{ hasIrve?: boolean, powerUnit?: 'W' | 'kW', conductorType?: string | null }} [options]
 * @returns {{ interior: { title: string, steps: object[] }, points: { title: string, steps: object[] } }}
 */
export function explainDwelling(dwelling, { hasIrve = false, powerUnit = 'W', conductorType = null } = {}) {
  const inputs = resolveInteriorInputs(dwelling)
  const { c4Mode, c4Pair } = resolveC4Split(inputs)
  const grade = housingGradeFor(dwelling.powerW)
  const circuits = housingCircuitsFor(dwelling.powerW, { hasIrve, c4Mode, c4Pair })
  const evaluation = evaluateInterior({
    igaA: dwelling.housingIgaA ?? null,
    powerW: dwelling.powerW,
    ...inputs,
    circuits: defaultCircuitsFor(dwelling.powerW) + (c4Mode - 1),
    c4Mode,
  })
  const { devices: differentialDevices } = normalizeDifferentials({
    differentials: inputs.differentials,
    differentialType: inputs.differentialType,
    circuitIds: circuits.map(circuit => circuit.id),
    minimum: evaluation.differentials,
  })
  const rooms = inputs.rooms ?? []
  const foreseen = (circuitId, stored) => {
    const declared = inputs.pointsOverride?.[circuitId]
    return declared == null ? stored : declared > 0
  }
  const pointFlags = {
    hasHeating: foreseen('C8', inputs.hasHeating),
    hasCooling: foreseen('C9', inputs.hasCooling),
    hasDryer: foreseen('C10', inputs.hasDryer),
    hasIrve,
  }
  const points = totalPoints(rooms, pointFlags)
  const effectivePoints = applyPointOverrides(points, inputs.pointsOverride)
  const roomsArea = rooms.reduce((sum, room) => sum + Math.max(0, room.area || 0), 0)
  const dwellingArea = dwelling.housingAreaM2 ?? 0

  return {
    interior: explainInterior(
      { igaA: dwelling.housingIgaA ?? null, powerW: dwelling.powerW, ...inputs },
      evaluation,
      { grade, circuits, differentialDevices, powerUnit, conductorType },
    ),
    points: explainHousingPoints(rooms, points, pointFlags, { installed: effectivePoints, area: { dwellingArea, roomsArea } }),
  }
}
```

Requisitos:

- Copiá `resolveInteriorInputs` **sin cambios de comportamiento**. Los tipos
  `InteriorDwelling`, `InstallationType`, `SurgeType`, `DifferentialType` viven
  en componentes; usá JSDoc estructural para no importar React ni crear ciclos.
- **No muevas los tipos TS.** `InteriorInputsState` se queda declarado en
  `components/interior-panel.tsx`; el módulo de `lib/` no exporta tipos.
- `housingGradeFor` sale de `./housing-circuits.mjs` (ahí vive; el panel ya lo
  importa de ahí en la línea 25).
- Si el plan 001 no está aplicado, `explainInterior` no acepta `powerUnit`:
  parar (ver STOP conditions).

**Verify**: `pnpm typecheck` → exit 0

### Step 2: el panel delega en el módulo sin perder el tipo

En `components/interior-panel.tsx`:

1. Reemplazar el **cuerpo** de `resolveInteriorInputs` (178-202) por una
   delegación que conserva la firma tipada que ya consumen otros archivos:
   ```tsx
   export function resolveInteriorInputs(dwelling: InteriorDwelling): InteriorInputsState {
     return resolveInteriorInputsBase(dwelling) as InteriorInputsState
   }
   ```
   con `import { explainDwelling, resolveInteriorInputs as resolveInteriorInputsBase } from '@/lib/dwelling-explanation.mjs'`
   en el bloque de imports. El `type InteriorInputsState` **se queda donde está**.
   Esto mantiene intacto a `components/interior-administrative-card.tsx:11`, que
   importa `resolveInteriorInputs` desde `interior-panel`.
2. Reemplazar las llamadas de las líneas 467-474 por:
   ```tsx
   const { interior: interiorExplanation, points: pointsExplanation } = explainDwelling(dwelling, { hasIrve, powerUnit, conductorType: interiorConductor })
   ```
3. **No toques** el resto del estado derivado (`circuits`, `evaluation`,
   `pointFlags`, `points`, `effectivePoints`): la tabla de la card los sigue
   usando y su cálculo ya está cubierto por tests. La duplicación de las
   funciones puras no puede divergir porque es la misma función con la misma
   entrada.
4. Borrar los imports que quedaron sin uso (`explainInterior`,
   `explainHousingPoints` de `lib/calculation-explanations.mjs`).

**Verify**: `pnpm typecheck` → exit 0 y
`node --test tests/interior-explanations.test.mjs tests/interior-panel-order.test.mjs tests/housing-points-overrides.test.mjs` → todas pasan.

### Step 3: el PDF emite las páginas de Cuadros

En `components/load-calculator.tsx`:

1. Importar `explainDwelling` desde `'../lib/dwelling-explanation.mjs'`.
2. Después de `addDetailPage('10. Instalaciones interiores · ITC-BT-25', …)`
   (línea 1287-1291), agregar:
   ```tsx
   for (const dwelling of interiorDwellings) {
     const explained = explainDwelling(dwelling, { hasIrve: parking > 0, powerUnit, conductorType: interiorConductor })
     addExplanationPage(`10.1 Desarrollo del cálculo · ${dwelling.label}`, explained.interior as { steps: PdfExplanationStep[] })
   }
   ```
3. Después de `addDetailPage('14. Puntos por vivienda · mínimos y declarados · ITC-BT-25 §4', …)`
   (línea 1301), agregar:
   ```tsx
   for (const dwelling of interiorDwellings) {
     const explained = explainDwelling(dwelling, { hasIrve: parking > 0, powerUnit, conductorType: interiorConductor })
     addExplanationPage(`14.1 Desarrollo del cálculo · ${dwelling.label}`, explained.points as { steps: PdfExplanationStep[] })
   }
   ```
4. `addExplanationPage` ya omite el paso `inputs`; dejalo así.

Ojo con el orden: el bucle de pies de página (línea 1302) va después de todas
las páginas, así que las nuevas entran automáticamente.

**Verify**: `pnpm typecheck` → exit 0 y `pnpm build` → exit 0

### Step 4: tests

Crear `tests/dwelling-explanation.test.mjs`. El repo prueba lógica en `lib/`
directamente (ver `tests/interior-explanations.test.mjs`).

```js
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { explainDwelling, resolveInteriorInputs } from '../lib/dwelling-explanation.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

const dwelling = (overrides = {}) => ({
  id: 'd1',
  label: 'Vivienda 1',
  powerW: 5750,
  housingIgaA: 25,
  housingAreaM2: 90,
  interior: null,
  ...overrides,
})

test('resolveInteriorInputs normaliza el interior igual que la card', () => {
  const inputs = resolveInteriorInputs(dwelling())
  assert.equal(inputs.c4Mode, 1)
  assert.equal(inputs.c4Pair, 'lavadora-lavavajillas')
  assert.deepEqual(inputs.rooms, [])
})

test('explainDwelling devuelve las dos explicaciones de la vivienda', () => {
  const explained = explainDwelling(dwelling(), { powerUnit: 'kW', conductorType: 'H07V-K' })
  assert.ok(explained.interior.steps.length > 0, 'hay desarrollo del DGMP')
  assert.equal(explained.interior.title, 'Instalaciones interiores')
  assert.ok(explained.points.steps.length > 0, 'hay desarrollo de puntos')
  assert.equal(explained.points.title, 'Puntos de utilización')
  const inputs = explained.interior.steps.find(step => step.id === 'interior-inputs')
  assert.match(inputs.rows.find(row => row.label === 'Potencia prevista').value, /kW$/, 'respeta la unidad pedida')
})

test('el panel y el informe entran por el mismo módulo', () => {
  const panel = read('components/interior-panel.tsx')
  const calc = read('components/load-calculator.tsx')
  assert.match(panel, /explainDwelling\(dwelling, \{/, 'la card usa el módulo compartido')
  assert.doesNotMatch(panel, /explainInterior\(/, 'la card no llama al explicador directamente')
  assert.doesNotMatch(panel, /explainHousingPoints\(/, 'ni al de puntos')
  assert.match(calc, /explainDwelling\(dwelling, \{ hasIrve: parking > 0/, 'el informe usa el mismo módulo')
  assert.match(calc, /10\.1 Desarrollo del cálculo · \$\{dwelling\.label\}/, 'hay página 10.1 por vivienda')
  assert.match(calc, /14\.1 Desarrollo del cálculo · \$\{dwelling\.label\}/, 'hay página 14.1 por vivienda')
})
```

**Verify**: `node --test tests/dwelling-explanation.test.mjs` → todas pasan.

### Step 5: suites y build

**Verify**: `pnpm test` → todas pasan; `pnpm build` → exit 0.

Además, abrí la app con `pnpm dev`, modo didáctico, un proyecto con al menos una
vivienda y descargá el PDF: el apartado 10 tiene que ir seguido de
«10.1 Desarrollo del cálculo · Vivienda 1» y el 14 de «14.1 …». Esto es una
verificación **manual**; si no podés abrir el navegador, reportalo en el
resultado en lugar de darlo por hecho.

## Test plan

- `tests/dwelling-explanation.test.mjs`: tres casos (normalización, las dos
  explicaciones con unidad, y el wiring panel/PDF).
- Patrón: `tests/interior-explanations.test.mjs` para la lógica y
  `tests/explanation-mode.test.mjs` para las aserciones de fuente.

## Done criteria

- [ ] `pnpm typecheck` exit 0
- [ ] `pnpm test` exit 0
- [ ] `pnpm build` exit 0
- [ ] `grep -n "explainInterior(" components/interior-panel.tsx` no devuelve nada
- [ ] `grep -n "explainHousingPoints(" components/interior-panel.tsx` no devuelve nada
- [ ] `components/interior-administrative-card.tsx` sigue compilando sin cambios
      (importa `resolveInteriorInputs` desde `interior-panel`)
- [ ] `git status` sin archivos fuera del Scope
- [ ] Fila del `advisor-plans/README.md` actualizada

## STOP conditions

- `resolveInteriorInputs` no es pura (toca hooks, `useState` o `window`).
- Los planes 001/003/005 no están aplicados: `explainInterior` no acepta
  `powerUnit`/`conductorType` en `meta`, o `explainHousingPoints` no acepta
  `installed`/`area`. Parar y reportar el orden.
- `tests/interior-panel-order.test.mjs` falla por el orden de las secciones: el
  refactor movió más de lo que este plan autoriza.
- El PDF generado no compila en `pnpm build` por el cast
  `as { steps: PdfExplanationStep[] }`: revisá que `PdfExplanationStep` sea el
  mismo tipo que usa `addExplanationPage` (línea 1194) y no inventes un tipo
  nuevo.
- Aparece la tentación de tocar el contenido de los explicadores: eso es otro
  plan.

## Maintenance notes

- **El nuevo punto de entrada es `explainDwelling`.** Toda pantalla o documento
  que necesite explicar una vivienda tiene que pasar por ahí. Un revisor debe
  rechazar cualquier `explainInterior(` nuevo fuera de
  `lib/calculation-explanations.mjs`.
- Duplicación consciente: el panel sigue calculando `points`, `effectivePoints`
  y `pointFlags` para su tabla, y `explainDwelling` los recalcula para el
  desarrollo. Son funciones puras con la misma entrada, así que no pueden
  divergir; el día que `totalPoints` deje de ser pura, esta decisión hay que
  revisarla.
- Costo de PDF: cada vivienda suma dos páginas. Un edificio de 40 viviendas pasa
  de ~20 a ~100 páginas. Si eso molesta, la alternativa es emitir el desarrollo
  solo de la primera vivienda de cada grado y decirlo en el título — es una
  decisión de producto, no un bug, y merece su propio plan.
- Diferido: sección 11 (cuadros de locales y servicios generales) sin página de
  desarrollo. Su explicación existe en pantalla desde el plan 004 y se puede
  reutilizar con el mismo patrón de aquí.
