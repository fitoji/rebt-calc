# Plan 005: `CalculationSteps` con título propio, landmark único y orden

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `advisor-plans/README.md`.

> **Drift check (run first)**:
> `git diff --stat 4390e1b..HEAD -- components/calculation-steps.tsx components/interior-panel.tsx`
> On a mismatch with "Current state", STOP.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: tech-debt
- **Planned at**: commit `4390e1b`, 2026-11-30

## Why this matters

`CalculationSteps` es el render único de todos los desarrollos didácticos, pero
ignora el título que cada explicador devuelve. En Cuadros se monta dos veces
seguidas —instalación interior y puntos de utilización— y las dos veces imprime
el mismo `<h3>Desarrollo del cálculo</h3>` dentro de dos regiones con el mismo
`aria-label`. Un lector de pantalla anuncia dos landmarks idénticos y quien
escucha la página no sabe cuál está leyendo; navegando por encabezados, los dos
bloques son indistinguibles. Además los pasos no van en una lista ordenada, así
que el «paso 3 de 11» que el texto da por supuesto no existe en el árbol de
accesibilidad.

## Current state

- `components/calculation-steps.tsx` (archivo completo, 101 líneas):
  ```tsx
  export function CalculationSteps({ steps }: { steps: ExplanationStep[] }) {
    return (
      <section className="mt-6 border-t border-line pt-5" aria-label="Desarrollo del cálculo">
        <h3 className="mb-4 text-sm font-bold text-ink-soft">Desarrollo del cálculo</h3>
        <div className="flex flex-col gap-4">
          {steps.map((step, index) => (
            <article
              key={step.id}
              className="step-reveal border-b border-line py-4 last:border-b-0"
              style={{ animationDelay: `${Math.min(index, 3) * 40}ms` }}
            >
              ...
            </article>
          ))}
        </div>
      </section>
    )
  }
  ```
- Los explicadores **sí** devuelven un título y hoy se descarta:
  - `explainInterior` → `title: 'Instalaciones interiores'` (`lib/calculation-explanations.mjs:568`)
  - `explainHousingPoints` → `title: 'Puntos de utilización'` (`:679`)
  - `explainInteriorCircuits` → `title: 'Cuadro interior del suministro'` (`:718`)
  - `explainLoadForecast` → `title: 'Previsión de cargas'` (`:446`)
  - `explainMeterCenter` → `title: 'Formas de contadores'` (`:500`)
  - `explainLineCalculation` → `title: 'Derivación Individual' | 'Línea General de Alimentación'` (`:325`)
- Doble montaje en `components/interior-panel.tsx:1014-1015`:
  ```tsx
  {explanationMode === 'didactic' && <CalculationSteps steps={interiorExplanation.steps as ExplanationStep[]} />}
  {explanationMode === 'didactic' && <CalculationSteps steps={pointsExplanation.steps as ExplanationStep[]} />}
  ```
- Otros consumidores que solo pasan `steps` y deben seguir funcionando sin
  cambios: `components/line-modules.tsx:669,769`,
  `components/meter-center-card.tsx:215`,
  `components/interior-circuits-panel.tsx:187`,
  `components/load-calculator.tsx:1632`.
- Convención del repo: los estilos salen de tokens (`border-line`, `text-ink-soft`);
  nada de colores crudos.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm typecheck` | exit 0 |
| Tests nuevos | `node --test tests/calculation-steps.test.mjs` | todas pasan |
| Suites afectadas | `node --test tests/interior-explanations.test.mjs tests/explanation-mode.test.mjs tests/interior-circuits.test.mjs` | todas pasan |
| Suite completa | `pnpm test` | todas pasan |

## Scope

**In scope**:
- `components/calculation-steps.tsx`
- `components/interior-panel.tsx` (solo las dos líneas 1014-1015)
- `tests/calculation-steps.test.mjs` (crear)

**Out of scope**:
- Los explicadores de `lib/calculation-explanations.mjs`: ya devuelven el
  título; no hay nada que agregarles.
- Los demás paneles (`line-modules`, `meter-center-card`,
  `interior-circuits-panel`, `load-calculator`): reciben los props nuevos como
  opcionales y no se tocan.
- `app/globals.css`: `.step-reveal` y `.step-chosen` no cambian.
- Cambiar el orden de los pasos o su contenido.

## Git workflow

- Rama: `advisor/005-calculation-steps-titulo`
- Commits: `refactor(a11y): …`
- No push, no PR.

## Steps

### Step 1: props nuevos, con los valores actuales como defecto

```tsx
export function CalculationSteps({ steps, title = 'Desarrollo del cálculo', id }: {
  steps: ExplanationStep[]
  /** Rótulo del bloque; los explicadores ya devuelven uno. */
  title?: string
  /** Id estable cuando hay más de un desarrollo en la misma pantalla. */
  id?: string
}) {
```

Reglas:

- Con `id`, la sección se etiqueta por su encabezado. Implementación objetivo,
  para que el test de `Step 4` tenga una forma concreta contra la cual afirmar:

```tsx
const headingId = id == null ? undefined : `${id}-title`

<section
  className="mt-6 border-t border-line pt-5"
  aria-labelledby={headingId}
  aria-label={headingId == null ? title : undefined}
>
  <h3 id={headingId} className="mb-4 text-sm font-bold text-ink-soft">{title}</h3>
```

- Sin `id`, `aria-label={title}` sigue siendo el nombre accesible (como hoy).
- El `<h3>` imprime `{title}`, no la cadena fija.

**Verify**: `pnpm typecheck` → exit 0

### Step 2: los pasos pasan a lista ordenada

Reemplazar el contenedor y el `article`:

```tsx
<div className="flex flex-col gap-4">
```
→
```tsx
<ol className="flex list-none flex-col gap-4" style={{ paddingInlineStart: 0 }}>
```

y `<article …>` → `<li …>`. Las clases y el `style` de `animationDelay` se
mantienen igual.

Motivo: la secuencia es el mensaje (paso 1 → paso 10), y una lista ordenada lo
expone al árbol de accesibilidad sin cambiar una sola palabra del texto.

**Verify**: `pnpm typecheck` → exit 0

### Step 3: los dos desarrollos de Cuadros se distinguen

`components/interior-panel.tsx:1014-1015`:

```tsx
{explanationMode === 'didactic' && <CalculationSteps id="interior-steps" title={interiorExplanation.title} steps={interiorExplanation.steps as ExplanationStep[]} />}
{explanationMode === 'didactic' && <CalculationSteps id="points-steps" title={pointsExplanation.title} steps={pointsExplanation.steps as ExplanationStep[]} />}
```

**Verify**: `pnpm typecheck` → exit 0

### Step 4: test nuevo

Crear `tests/calculation-steps.test.mjs`. El repo no renderiza React en las
pruebas; el patrón es leer el archivo y afirmar sobre el código (ver
`tests/explanation-mode.test.mjs:32-46`).

```js
import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => readFileSync(path.join(root, p), 'utf8')

const component = read('components/calculation-steps.tsx')
const panel = read('components/interior-panel.tsx')

test('el render acepta un título propio y conserva el de siempre por defecto', () => {
  assert.match(component, /title = 'Desarrollo del cálculo'/, 'el rótulo tiene un valor por defecto')
  assert.match(component, /<h3[^>]*>\{title\}<\/h3>/, 'el encabezado imprime el título recibido')
})

test('un desarrollo con id se etiqueta por su encabezado y no repite el aria-label', () => {
  assert.match(component, /const headingId = id == null \? undefined : `\$\{id\}-title`/, 'el id del encabezado sale del prop')
  assert.match(component, /<h3 id=\{headingId\}/, 'el encabezado recibe ese id')
  assert.match(component, /aria-labelledby=\{headingId\}/, 'la región se etiqueta por su encabezado')
  assert.match(component, /aria-label=\{headingId == null \? title : undefined\}/, 'sin id, el rótulo sigue siendo el nombre accesible')
})

test('los pasos son una lista ordenada', () => {
  assert.match(component, /<ol[^>]*>/, 'el contenedor es una lista ordenada')
  assert.match(component, /<li[\s\S]*key=\{step\.id\}/, 'cada paso es un elemento de la lista')
  assert.doesNotMatch(component, /<article/, 'el article se retiró')
})

test('los dos desarrollos de Cuadros se distinguen en la misma pantalla', () => {
  assert.match(panel, /<CalculationSteps id="interior-steps" title=\{interiorExplanation\.title\}/, 'el desarrollo del DGMP tiene id y título propios')
  assert.match(panel, /<CalculationSteps id="points-steps" title=\{pointsExplanation\.title\}/, 'el desarrollo de puntos también')
})
```

Si la forma real del JSX hace que una expresión regular no matchee, ajustá el
regex al código que escribiste —el requisito funcional es el de la descripción,
no el literal del regex.

**Verify**: `node --test tests/calculation-steps.test.mjs` → todas pasan.

### Step 5: suites que consumen el componente

**Verify**: `pnpm test` → todas pasan. Prestar atención a
`tests/interior-circuits.test.mjs:108` y `tests/explanation-mode.test.mjs:45`
(`'<CalculationSteps steps={explanation.steps'`): si esa segunda aserción deja de
cumplirse porque el panel de líneas también recibe título, **no cambies
`line-modules.tsx`**: en ese archivo hay un solo desarrollo por pantalla y el
título por defecto es correcto. Si el test falla, ajustá el test al código real
justificando el cambio en el mensaje del assert.

## Test plan

- Archivo nuevo `tests/calculation-steps.test.mjs`, cuatro casos: título por
  defecto, etiquetado por encabezado con `id`, lista ordenada, y los dos ids de
  Cuadros.
- Patrón: `tests/explanation-mode.test.mjs` (lectura de fuente + regex).

## Done criteria

- [ ] `pnpm typecheck` exit 0
- [ ] `pnpm test` exit 0
- [ ] `grep -c 'Desarrollo del cálculo' components/calculation-steps.tsx` = 1
      (solo el valor por defecto; el `<h3>` ya no la repite)
- [ ] `grep -n '<article' components/calculation-steps.tsx` no devuelve nada
- [ ] `git status` sin archivos fuera del Scope
- [ ] Fila del `advisor-plans/README.md` actualizada

## STOP conditions

- `interiorExplanation.title` o `pointsExplanation.title` no existen (sería un
  cambio en los explicadores).
- Alguien consume `CalculationSteps` esperando que el `article` exista (por
  ejemplo un test de CSS con `.step-reveal` sobre `article`): buscá
  `step-reveal` en `tests/` y `app/globals.css` antes de cambiar el tag.
- Aparece un tercer `CalculationSteps` sin `id` en la misma pantalla que otro:
  eso reproduce el bug que este plan cierra; agregale `id` y su título.

## Maintenance notes

- Regla que queda instalada: **un desarrollo por pantalla puede usar el título
  por defecto; dos o más necesitan `id` y `title` propios.** Un revisor debe
  rechazar un `<CalculationSteps steps={…} />` nuevo dentro de
  `interior-panel.tsx`.
- El `style={{ paddingInlineStart: 0 }}` existe porque `list-none` no quita el
  padding nativo de `<ol>` en todos los navegadores; si el proyecto agrega un
  reset global de listas, se puede borrar.
- Diferido: numerar visualmente cada paso (`1.`, `2.`…) o plegarlos. La lista
  ordenada ya lleva la cuenta para lectores de pantalla, y el diseño actual
  prefiere el texto limpio sobre el número. Es una decisión de diseño, no un bug.
