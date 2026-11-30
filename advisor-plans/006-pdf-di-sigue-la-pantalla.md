# Plan 006: El PDF explica la derivación que el usuario ve, no la DI base

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `advisor-plans/README.md`.

> **Drift check (run first)**:
> `git diff --stat 4390e1b..HEAD -- components/load-calculator.tsx`
> On a mismatch with "Current state", STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: MED
- **Depends on**: none
- **Category**: bug
- **Planned at**: commit `4390e1b`, 2026-11-30

## Why this matters

Cuando el proyecto tiene derivaciones generadas, la pestaña DI deja de mostrar
la DI base y muestra la derivación seleccionada: el usuario edita longitud,
método, protección y potencia de *esa* derivación. El informe —PDF, Markdown y
texto— sigue armando su apartado 8 con la DI base suelta, que en ese momento no
es parte del proyecto. El resultado es una memoria firmable que imprime una
línea que nadie dimensionó para el edificio y, a la vez, explica paso a paso una
sección y una caída que no son las de la derivación que el técnico acaba de
revisar. Es el hallazgo con más consecuencia práctica de toda la auditoría:
afecta a un documento que se firma.

## Current state

`components/load-calculator.tsx`, todo en un archivo:

- Línea 726-727 — la pantalla ya resolvió la ambigüedad:
  ```tsx
  const selectedState = selectedDerivation ?? di
  const selectedSystem = selectedDerivation?.system ?? 'single-phase'
  ```
- Línea 842 — el informe, en cambio, congela la DI base:
  ```tsx
  const diResult = useMemo(() => computeLine(di, 'single-phase', 'di'), [di])
  ```
- Línea 871 — y explica la base:
  ```tsx
  const diExplanation = useMemo(() => explainLineCalculation(di, diResult, { system: 'single-phase', line: 'di', powerUnit }), [di, diResult, powerUnit])
  ```
- Líneas 1026-1039 — apartado del informe Markdown/TXT:
  `['Potencia prevista', `${power(di.powerW)}`]`, `diResult.ratedCurrent`,
  `di.peSection`, `di.controlSection`, `di.tubeDiameter`, `di.method`,
  `di.insulation`.
- Líneas 1264-1285 — la misma tabla para el PDF, más
  `addExplanationPage('8.1 Desarrollo del cálculo · DI', diExplanation as …)`.
- Línea 1110 — **queda como está**: `di: { inputs: di, result: diResult }`
  dentro del JSON exportado. Ese payload es el contrato de importación y no
  cambia en este plan.
- El panel de pantalla usa exactamente `computeLine(state, system, 'di')`
  (`components/line-modules.tsx:695`), así que el informe puede reutilizar la
  misma llamada sin inventar un segundo cálculo.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm typecheck` | exit 0 |
| Test nuevo | `node --test tests/di-report-selection.test.mjs` | todas pasan |
| Suites afectadas | `node --test tests/explanation-mode.test.mjs tests/export-formats.test.mjs tests/lga-di-trazabilidad.test.mjs` | todas pasan |
| Suite completa | `pnpm test` | todas pasan |
| Build | `pnpm build` | exit 0 |

## Scope

**In scope** (los únicos archivos que se modifican):
- `components/load-calculator.tsx`
- `tests/di-report-selection.test.mjs` (crear)
- `tests/lga-di-wiring.test.mjs` y `tests/line-section-override.test.mjs` — solo
  las tres aserciones que fijaban el identificador `diResult.` en el informe de
  la DI. Agregados al ejecutar: son tests de wiring del cambio, no del motor.

**Out of scope**:
- `lib/export-formats.mjs`: recibe tablas ya armadas y no sabe de derivaciones.
- El JSON exportado (línea 1110) y `readProjectExport`: contrato de importación.
- El apartado 9 («Derivaciones individuales · resumen»), que ya lista todas.
- La pestaña DI en pantalla: ya funciona y es la referencia.
- Emitir una página de desarrollo por cada derivación. Es una decisión de
  producto (ver Maintenance notes), no parte de este plan.

## Git workflow

- Rama: `advisor/006-informe-di-seleccionada`
- Commits: `fix(informe): …`
- No push, no PR.

## Steps

### Step 1: una sola fuente para la DI del informe

Inmediatamente después de `diResult` (línea 842), agregar:

```tsx
// El informe imprime la misma derivación que la pantalla: con derivaciones
// generadas, `di` es una plantilla que el proyecto ya no usa.
const diReportState = selectedDerivation ?? di
const diReportSystem = selectedDerivation?.system ?? 'single-phase'
const diReportResult = useMemo(() => computeLine(diReportState, diReportSystem, 'di'), [diReportState, diReportSystem])
const diReportLabel = selectedDerivation?.label ?? null
```

`selectedDerivation` y `selectedState` están definidos en 725-727, así que
`diReportState` es equivalente a `selectedState`; se declara con nombre propio
para que el informe no dependa de un alias pensado para la pantalla. Si preferís
reutilizar `selectedState`, es aceptable siempre que la línea 726 no cambie.

**Verify**: `pnpm typecheck` → exit 0

### Step 2: el desarrollo del PDF sale de la derivación del informe

Línea 871:

```tsx
const diExplanation = useMemo(
  () => explainLineCalculation(diReportState, diReportResult, { system: diReportSystem, line: 'di', powerUnit }),
  [diReportState, diReportResult, diReportSystem, powerUnit],
)
```

**Verify**: `pnpm typecheck` → exit 0

### Step 3: apartado 8 del informe Markdown/TXT (líneas 1026-1039)

Reemplazar cada `di.` por `diReportState.` y cada `diResult.` por
`diReportResult.` **solo dentro de este bloque**. La primera fila pasa a incluir
el rótulo cuando hay derivación seleccionada:

```tsx
['Derivación explicada', diReportLabel ?? 'Derivación individual base (sin derivaciones generadas)'],
['Potencia prevista', `${power(diReportState.powerW)}`],
```

Mantener el resto de las filas con los mismos rótulos.

**Verify**: `pnpm typecheck` → exit 0

### Step 4: apartado 8 del PDF (líneas 1264-1285)

Mismo reemplazo dentro del bloque, y el título pasa a nombrar la derivación:

```tsx
addDetailPage(
  diReportLabel == null ? '8. Derivación Individual · ITC-BT-15' : `8. Derivación Individual · ${diReportLabel} · ITC-BT-15`,
  ['Concepto', 'Valor'],
  [ … ],
)
addExplanationPage(
  diReportLabel == null ? '8.1 Desarrollo del cálculo · DI' : `8.1 Desarrollo del cálculo · ${diReportLabel}`,
  diExplanation as { steps: PdfExplanationStep[] },
)
```

Nota: `tests/explanation-mode.test.mjs:86` afirma
`calc.includes("'8.1 Desarrollo del cálculo · DI'")`. Con el título condicional
el literal sigue apareciendo en el archivo (en la rama sin derivaciones), así
que el test se mantiene verde sin tocarlo. **No lo borres del código.**

**Verify**: `pnpm typecheck` → exit 0

### Step 5: test nuevo

Crear `tests/di-report-selection.test.mjs`. El repo no renderiza React; el patrón
es leer la fuente (ver `tests/explanation-mode.test.mjs:81-88`).

```js
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const calc = readFileSync(path.join(root, 'components/load-calculator.tsx'), 'utf8')

const block = (start, end) => calc.slice(calc.indexOf(start), calc.indexOf(end))

test('el informe arma la DI con la derivación seleccionada, no con la plantilla', () => {
  assert.match(calc, /const diReportState = selectedDerivation \?\? di/, 'la fuente del informe sigue a la selección')
  assert.match(calc, /const diReportResult = useMemo\(\(\) => computeLine\(diReportState, diReportSystem, 'di'\)/, 'el resultado se recalcula sobre esa fuente')
})

test('el desarrollo didáctico del PDF usa la misma fuente', () => {
  const explanation = block('const diExplanation = useMemo', 'const downloadFile')
  assert.match(explanation, /explainLineCalculation\(diReportState, diReportResult/, 'la explicación no vuelve a la DI base')
  assert.doesNotMatch(explanation, /explainLineCalculation\(di, diResult/, 'la plantilla quedó fuera')
})

test('el apartado 8 del informe nombra la derivación explicada', () => {
  assert.match(calc, /'Derivación explicada'/, 'el informe declara qué derivación explica')
  assert.match(calc, /8\.1 Desarrollo del cálculo · \$\{diReportLabel\}/, 'la página 8.1 lleva el rótulo')
  assert.match(calc, /'8\.1 Desarrollo del cálculo · DI'/, 'sin derivaciones conserva el título histórico')
})

test('el JSON exportado sigue publicando la DI base', () => {
  assert.match(calc, /di: \{ inputs: di, result: diResult \}/, 'el contrato de importación no cambia')
})
```

**Verify**: `node --test tests/di-report-selection.test.mjs` → todas pasan.

### Step 6: suites y build

**Verify**:
- `node --test tests/explanation-mode.test.mjs tests/export-formats.test.mjs tests/lga-di-trazabilidad.test.mjs` → todas pasan
- `pnpm test` → todas pasan
- `pnpm build` → exit 0

## Test plan

- Archivo nuevo `tests/di-report-selection.test.mjs`, cuatro casos: fuente del
  informe, fuente de la explicación, rótulo del título, y el JSON intacto.
- Patrón: `tests/explanation-mode.test.mjs` (aserción sobre la fuente del
  componente en lugar de render).

## Done criteria

- [ ] `pnpm typecheck` exit 0
- [ ] `pnpm test` exit 0
- [ ] `pnpm build` exit 0
- [ ] Dentro de los bloques de `addDetailPage('8.` y `addExplanationPage('8.1`
      no queda ninguna referencia a `di.` ni a `diResult.`:
      `git diff components/load-calculator.tsx` lo muestra
- [ ] La línea del JSON (`di: { inputs: di, result: diResult }`) sigue intacta
- [ ] `git status` sin archivos fuera del Scope
- [ ] Fila del `advisor-plans/README.md` actualizada

## STOP conditions

- `selectedDerivation` no está definido antes de la línea 842 (orden de
  declaraciones distinto).
- `Derivation` no extiende `LineState` y por eso `diReportState.peSection` no
  existe.
- `tests/explanation-mode.test.mjs:86` falla porque el literal
  `'8.1 Desarrollo del cálculo · DI'` desapareció del archivo: significa que el
  título condicional se escribió de otra forma; recuperá el literal en la rama
  sin derivaciones en lugar de cambiar el test.
- Aparece la tentación de emitir una página por derivación: eso es el plan
  diferido; parar y reportar.

## Maintenance notes

- **Decisión de producto diferida, explícita**: hoy el informe explica *una*
  derivación (la seleccionada) y lista el resto en el apartado 9 sin desarrollo.
  Emitir una página `9.x` por derivación con su desarrollo es defendible para una
  memoria de edificio grande, pero multiplica páginas y hace el PDF dependiente
  del número de viviendas. Si se decide hacerlo, el lugar es
  `addDetailPage`/`addExplanationPage` sobre `calculatedDerivations` y merece su
  propio plan con su propio criterio de tamaño de PDF.
- Lo que un revisor debe mirar: que la única diferencia entre la pantalla y el
  informe sea el formato. Los números del apartado 8 y de 8.1 tienen que
  coincidir con la tarjeta de la pestaña DI para la derivación seleccionada.
- `diReportState` y `selectedState` son hoy el mismo valor por dos caminos. Si
  mañana el informe necesita explicar *otra* derivación distinta de la
  seleccionada, este es el único punto que cambia.

## Resultado de ejecución

Ejecutado el 2026-11-30 sobre `4390e1b`, sin commits (el usuario no los pidió).

- `components/load-calculator.tsx`: `diReportState` / `diReportSystem` /
  `diReportResult` / `diReportLabel` antes de `diExplanation`; el apartado 8 del
  informe Markdown/TXT, el del PDF y la página 8.1 leen esa fuente. El título
  lleva el rótulo de la derivación cuando hay una seleccionada.
- El JSON exportado sigue publicando `di: { inputs: di, result: diResult }`.
- Tests: `tests/di-report-selection.test.mjs` (6 casos). Además se actualizaron
  tres aserciones de wiring que fijaban `diResult.` en el informe:
  `tests/lga-di-wiring.test.mjs:28,30` y `tests/line-section-override.test.mjs:119`.
- Evidencia: `pnpm typecheck` limpio, `pnpm test` 846/846, `pnpm build` OK.
