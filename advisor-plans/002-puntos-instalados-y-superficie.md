# Plan 002: Los puntos instalados y el exceso de superficie llegan al desarrollo de Cuadros

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `advisor-plans/README.md`.

> **Drift check (run first)**:
> `git diff --stat 4390e1b..HEAD -- lib/calculation-explanations.mjs components/interior-panel.tsx tests/housing-points-overrides.test.mjs tests/load-explanation.test.mjs`
> On a mismatch with "Current state", STOP.

## Status

- **Priority**: P1
- **Effort**: S
- **Risk**: LOW
- **Depends on**: `advisor-plans/001-unidades-y-modo-didactico.md`
- **Category**: bug
- **Planned at**: commit `4390e1b`, 2026-11-30

## Why this matters

La columna «Puntos» de la tabla de circuitos arranca en el mínimo de la tabla 2
y el proyecto lo puede reemplazar por los puntos que realmente instala. Ese
número no es decorativo: decide cuántos circuitos C1–C5 hacen falta y dispara el
aviso de electrificación elevada. El modo didáctico explica los mínimos de la
tabla 2 y **se calla** sobre lo que el proyecto cambió, así que quien lee el
desarrollo ve un número que no coincide con el de la tabla de arriba y no
encuentra explicación. Lo mismo pasa con la superficie: si la suma de estancias
supera los m² de la vivienda, la card lo marca en rojo y el desarrollo no lo
menciona.

## Current state

- `lib/calculation-explanations.mjs:667` — `explainHousingPoints(rooms, points, flags = {})`.
  Usa `points.totals` y `points.requiredCircuits` (los mínimos) y
  `points.totalPoints`.
- `components/interior-panel.tsx:433-436` — `points` es el mínimo de la tabla 2 y
  `effectivePoints` es lo que el proyecto instala:
  ```tsx
  const points = totalPoints(rooms, pointFlags)
  const effectivePoints = applyPointOverrides(points, inputs.pointsOverride)
  ```
- `components/interior-panel.tsx:411-415` — superficie y exceso:
  ```tsx
  const roomsArea = rooms.reduce((sum, room) => sum + Math.max(0, room.area || 0), 0)
  const dwellingArea = dwelling.housingAreaM2 ?? 0
  const overArea = dwellingArea > 0 && roomsArea > dwellingArea + 0.001
  const remainingArea = dwellingArea > 0 ? dwellingArea - roomsArea : null
  ```
- `components/interior-panel.tsx:474` — el panel pasa **solo los mínimos**:
  ```tsx
  const pointsExplanation = explainHousingPoints(rooms, points, pointFlags)
  ```
- `lib/housing-points.mjs:184` — `applyPointOverrides` devuelve
  `{ totals, minimums, overridden, requiredCircuits, totalPoints }`;
  `overridden` es la lista de ids que el proyecto cambió.
- `tests/housing-points-overrides.test.mjs:221-224` — test que fija la llamada
  actual. **Hay que actualizarlo**, es parte del plan:
  ```js
  test('the didactic walkthrough keeps explaining the table 2 minimum', () => {
    assert.match(panel, /explainHousingPoints\(rooms, points, pointFlags\)/, '...')
  })
  ```

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm typecheck` | exit 0 |
| Suites afectadas | `node --test tests/housing-points-overrides.test.mjs tests/load-explanation.test.mjs tests/interior-explanations.test.mjs` | todas pasan |
| Suite completa | `pnpm test` | todas pasan |

## Scope

**In scope**:
- `lib/calculation-explanations.mjs`
- `components/interior-panel.tsx`
- `tests/housing-points-overrides.test.mjs`
- `tests/load-explanation.test.mjs` (solo si hace falta ajustar el caso de 2
  argumentos; no debería)

**Out of scope**:
- `lib/housing-points.mjs` — `applyPointOverrides` ya devuelve todo lo que hace
  falta; no se toca.
- `components/calculation-steps.tsx` — el plan 005 se ocupa de él.
- El cálculo de circuitos requeridos (`countsFor`): no cambia.

## Git workflow

- Rama: `advisor/002-puntos-instalados-didactico`
- Commits: `fix(didactico): …`
- No push, no PR.

## Steps

### Step 1: `explainHousingPoints` acepta un cuarto argumento de opciones

```js
export function explainHousingPoints(rooms, points, flags = {}, { installed = null, area = null } = {}) {
```

- `installed`: el resultado de `applyPointOverrides` (o `null`).
- `area`: `{ dwellingArea, roomsArea }` (o `null`).

Los dos parámetros son opcionales: las llamadas de dos y tres argumentos que ya
existen deben seguir funcionando sin cambios de comportamiento (el test de
`tests/load-explanation.test.mjs:133` lo verifica).

**Verify**: `pnpm typecheck` → exit 0

### Step 2: el paso `points-totals` muestra lo que se instala

Cuando `installed != null && installed.overridden.length > 0`, el paso
`points-totals` debe usar `installed.totals` en vez de `points.totals` y marcar
las filas cambiadas. Forma objetivo:

```js
const totals = POINT_CIRCUITS
  .filter(circuit => (installed?.totals?.[circuit] ?? points.totals[circuit]) > 0)
  .map(circuit => {
    const value = installed?.totals?.[circuit] ?? points.totals[circuit]
    const changed = installed?.overridden?.includes(circuit) ?? false
    const minimum = points.totals[circuit] ?? 0
    return {
      label: `${circuit} · ${POINT_CIRCUIT_LABELS[circuit]}`,
      value: `${value} puntos${MAX_POINTS[circuit] == null ? ' (sin tope de puntos)' : ` · ${installed?.requiredCircuits?.[circuit] ?? points.requiredCircuits[circuit]} circuito(s)`}${changed ? ` · declarado; el mínimo de la tabla 2 era ${minimum}` : ''}`,
    }
  })
```

`requiredCircuits` también debe venir de `installed` cuando exista: el número de
circuitos es lo que cambia al editar los puntos, y es la razón por la que este
paso importa.

**Verify**: `node --test tests/load-explanation.test.mjs` → todas pasan (el caso
sin overrides no cambia).

### Step 3: paso nuevo `points-installed`, solo cuando hay overrides

Agregar al array `steps` de `explainHousingPoints`, después de `points-totals` y
antes de `points-rules`, y solo si `installed?.overridden?.length`:

```js
...(installed?.overridden?.length ? [{
  id: 'points-installed',
  title: 'Puntos declarados por el proyecto',
  kind: 'table',
  rows: installed.overridden.map(circuit => ({
    label: `${circuit} · ${POINT_CIRCUIT_LABELS[circuit]}`,
    value: `${installed.totals[circuit]} puntos · mínimo de la tabla 2: ${points.totals[circuit]}`,
  })),
  note: 'La tabla 2 fija el mínimo por estancia; el proyecto declara cuántos puntos instala de verdad. El número declarado decide cuántos circuitos necesita cada C1–C5 (tabla 1, máximo de puntos por circuito) y es el que previsa la carga. Un número menor que el mínimo no es un error del cálculo: es una decisión de proyecto que la tabla de arriba permite.',
}] : []),
```

**Verify**: `pnpm typecheck` → exit 0

### Step 4: paso nuevo `points-surface`, solo cuando hay exceso

Después de `points-installed`:

```js
...(area != null && area.dwellingArea > 0 && area.roomsArea > area.dwellingArea + 0.001 ? [{
  id: 'points-surface',
  title: 'Superficie de las estancias',
  kind: 'text',
  text: `La suma de estancias (${fmt(area.roomsArea, 1)} m²) supera la superficie declarada de la vivienda (${fmt(area.dwellingArea, 1)} m²) en ${fmt(area.roomsArea - area.dwellingArea, 1)} m². La tabla 2 cuenta puntos por estancia: si una estancia no existe o está mal medida, sus puntos inflan el mínimo y el número de circuitos. La ITC-BT-25 §2.3.2 usa además la superficie para exigir electrificación elevada por encima de 160 m², así que el dato conviene corregirlo antes de firmar.`,
}] : []),
```

No inventes una cifra que el panel no calcule: el umbral de 160 m² ya está
documentado en `components/load-calculator.tsx:1570` y en
`lib/electrification-grade.mjs` (`BASIC_MAX_SURFACE_M2`).

**Verify**: `pnpm typecheck` → exit 0

### Step 5: el panel pasa los dos datos

`components/interior-panel.tsx:474`:

```tsx
const pointsExplanation = explainHousingPoints(rooms, points, pointFlags, {
  installed: effectivePoints,
  area: { dwellingArea, roomsArea },
})
```

`effectivePoints`, `dwellingArea` y `roomsArea` ya existen en el componente
(líneas 436, 413, 412). No los recalcules.

**Verify**: `pnpm typecheck` → exit 0

### Step 6: actualizar el test que fijaba la llamada vieja

`tests/housing-points-overrides.test.mjs:221-224` pasa a:

```js
test('the didactic walkthrough keeps explaining the table 2 minimum and the installed points', () => {
  const panel = read('components/interior-panel.tsx')
  assert.match(panel, /explainHousingPoints\(rooms, points, pointFlags, \{/, 'the walkthrough receives the minimum, the installed points and the surface')
  assert.match(panel, /installed: effectivePoints/, 'the installed points reach the walkthrough')
  assert.match(panel, /area: \{ dwellingArea, roomsArea \}/, 'the surface reaches the walkthrough')
})
```

**Verify**: `node --test tests/housing-points-overrides.test.mjs` → todas pasan.

### Step 7: tests de la librería

En `tests/load-explanation.test.mjs` (que ya importa `explainHousingPoints`),
agregar:

```js
test('el desarrollo de puntos distingue el mínimo de la tabla 2 de lo declarado', () => {
  const minimum = { totals: { C1: 10, C2: 6 }, requiredCircuits: { C1: 2, C2: 1 }, totalPoints: 16 }
  const installed = { ...minimum, totals: { C1: 4, C2: 6 }, requiredCircuits: { C1: 1, C2: 1 }, totalPoints: 10, overridden: ['C1'] }

  const steps = explainHousingPoints([], minimum, {}, { installed, area: null }).steps
  const declared = steps.find(step => step.id === 'points-installed')
  assert.ok(declared, 'hay un paso de puntos declarados')
  assert.deepEqual(declared.rows.map(row => row.label), ['C1 · Puntos de luz'], 'solo lista el circuito que el proyecto cambió')
  assert.match(declared.rows[0].value, /4 puntos/)
  assert.match(declared.rows[0].value, /mínimo de la tabla 2: 10/)

  assert.equal(steps.some(step => step.id === 'points-surface'), false, 'sin superficie no hay paso de superficie')
})
```

Ajustá el rótulo `'C1 · Iluminación'` a lo que devuelva
`POINT_CIRCUIT_LABELS.C1` si difiere; no cambies el mapa por el test.

Y otro para la superficie:

```js
test('el desarrollo avisa cuando las estancias superan la vivienda', () => {
  const steps = explainHousingPoints([], { totals: {}, requiredCircuits: {}, totalPoints: 0 }, {}, {
    installed: null,
    area: { dwellingArea: 90, roomsArea: 104.5 },
  }).steps
  const surface = steps.find(step => step.id === 'points-surface')
  assert.ok(surface)
  assert.match(surface.text, /14,5 m²/)
  assert.match(surface.text, /160 m²/)
})
```

**Verify**: `node --test tests/load-explanation.test.mjs` → todas pasan.

### Step 8: suite completa

**Verify**: `pnpm test` → todas pasan.

## Test plan

- `tests/load-explanation.test.mjs`: dos casos nuevos (puntos declarados +
  superficie excedida) y el caso existente de dos argumentos sin cambios.
- `tests/housing-points-overrides.test.mjs`: el test de wiring se actualiza a la
  firma nueva.
- Patrón: el resto de `tests/load-explanation.test.mjs`, que construye pasos y
  los busca por `id`.

## Done criteria

- [ ] `pnpm typecheck` exit 0
- [ ] `pnpm test` exit 0
- [ ] `grep -n "explainHousingPoints(rooms, points, pointFlags)$" components/interior-panel.tsx` no devuelve nada (la llamada ahora lleva opciones)
- [ ] `git status` sin archivos fuera del Scope
- [ ] Fila del `advisor-plans/README.md` actualizada

## STOP conditions

- Las líneas citadas de `interior-panel.tsx` no coinciden (¿derivó el archivo?).
- `effectivePoints` no tiene la propiedad `overridden` (sería un cambio en
  `lib/housing-points.mjs` que este plan no autoriza).
- Aparece otro consumidor de `explainHousingPoints` con cuatro argumentos que
  cambie de significado.
- El test existente de `tests/load-explanation.test.mjs:133` (dos argumentos)
  falla: parar, porque significaría que el argumento nuevo no es opcional de
  verdad.

## Maintenance notes

- Este paso es el primero de una serie: si mañana se agrega otro dato que la
  tabla de circuitos permite editar (por ejemplo, un override de `Fs`/`Fu`), va
  a necesitar su propio paso acá. El criterio es siempre el mismo: si la tabla
  de arriba deja editarlo y el desarrollo no lo explica, el desarrollo miente por
  omisión.
- Lo que un revisor mira: que `points-totals` con overrides siga mostrando un
  circuito por fila y que el total no se duplique entre `points-totals` y
  `points-installed`.
- Diferido: los puntos declarados no se contrastan contra el máximo de la tabla 1
  dentro del desarrollo (la card ya lo hace con `pointOverflow`). Duplicar el
  aviso en dos lugares distintos del mismo panel es ruido; si se quiere, el paso
  puede citar el aviso en una línea, pero eso es otro cambio.
