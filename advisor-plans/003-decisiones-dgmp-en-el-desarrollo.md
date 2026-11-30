# Plan 003: El desarrollo del DGMP explica sobretensiones, canalización y conductor

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `advisor-plans/README.md`.

> **Drift check (run first)**:
> `git diff --stat 4390e1b..HEAD -- lib/calculation-explanations.mjs components/interior-panel.tsx tests/interior-explanations.test.mjs`
> On a mismatch with "Current state", STOP.

## Status

- **Priority**: P2
- **Effort**: S
- **Risk**: LOW
- **Depends on**: `advisor-plans/001-unidades-y-modo-didactico.md`
- **Category**: bug
- **Planned at**: commit `4390e1b`, 2026-11-30

## Why this matters

La tarjeta de Cuadros pide cinco datos de diseño —tipo de protector de
sobretensiones, tipo de canalización, profundidad de enterramiento, aislamiento
de la instalación y tipo de conductor— y los imprime en la hoja 1 del ELEC-3. El
modo didáctico, que existe para justificar cada número de la memoria, los ignora
casi por completo: reduce las sobretensiones a «Sí/No» y no menciona ninguno de
los otros cuatro. Quien estudia el desarrollo no puede saber por qué el ELEC-3
sale con «Tipo 2» o con «H07V-K», ni qué consecuencias tiene cambiarlo.

## Current state

- `lib/calculation-explanations.mjs:548` — `explainInterior(state, evaluation, meta = {})`.
  Hoy las únicas referencias a estos datos son:
  ```js
  { label: 'Sobretensiones', value: state.hasSurge ? 'Sí' : 'No' },   // :580
  ```
  y nada más. El paso `interior-inputs` es el único que los toca.
- `components/interior-panel.tsx:546-569` — bloque «Protección contra
  sobretensiones». Valores posibles (`:59-63`):
  `tipo1 · descargas atmosféricas`, `tipo2 · sobretensiones por maniobras`,
  `tipo3 · protección en el punto de utilización`.
- `components/interior-panel.tsx:50-55` — valores de canalización:
  `sinTubo`, `tuboEncastrado`, `tuboSinEncastrar`, `enterrado`, con rótulos
  `Sin tubo protector (sistema)`, `Bajo tubo · encastrado`,
  `Bajo tubo · sin encastrar`, `Conductor enterrado`.
- `components/interior-panel.tsx:588-622` — profundidad de enterramiento (solo
  con `enterrado`) y aislamiento en kΩ.
- `lib/interior-conductors.mjs:1-30` — `INTERIOR_CONDUCTORS = ['H07V-U','H07V-R','H07V-K']`,
  `DEFAULT_INTERIOR_CONDUCTOR = 'H07V-K'`, `interiorConductorCableType(type)`
  devuelve `'H07V-K 450/750 V'`. La cabecera del módulo ya cita **ITC-BT-26**.
- `lib/elec3.mjs:365-370` — los tipos de protector se imprimen con el rótulo
  `Tipo 1 / Tipo 2 / Tipo 3`, y el comentario cita **ITC-BT-23**.
- `lib/interior-installation.mjs:171` — el requisito ya emitido:
  `'Protección contra sobretensiones conforme a la ITC-BT-23.'`
- El conductor interior llega al panel como prop `interiorConductor`
  (`components/interior-panel.tsx:311`), no está dentro de `dwelling.interior`.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Typecheck | `pnpm typecheck` | exit 0 |
| Suites afectadas | `node --test tests/interior-explanations.test.mjs tests/interior-installation.test.mjs` | todas pasan |
| Suite completa | `pnpm test` | todas pasan |

## Scope

**In scope**:
- `lib/calculation-explanations.mjs`
- `components/interior-panel.tsx`
- `tests/interior-explanations.test.mjs`

**Out of scope**:
- `lib/elec3*.mjs` — el documento ya imprime los datos; este plan no toca el
  ELEC-3.
- `lib/interior-installation.mjs` — los requisitos ya existen; no se reescriben.
- `components/interior-circuits-panel.tsx` — los cuadros de locales no tienen
  estos campos.
- Introducir validaciones nuevas (por ejemplo, exigir protector Tipo 2 con
  cierta potencia). Este plan **explica** lo declarado, no decide.

## Git workflow

- Rama: `advisor/003-dgmp-declarado-didactico`
- Commits: `docs(didactico): …` o `feat(didactico): …`
- No push, no PR.

## Steps

### Step 1: paso `interior-surge`

En `explainInterior`, insertar un paso después de `interior-differential` y antes
del bloque de C4:

```js
{
  id: 'interior-surge',
  title: 'Protección contra sobretensiones',
  kind: 'text',
  text: state.hasSurge
    ? `Se declara protección contra sobretensiones ${SURGE_LABEL[state.surgeType] ?? 'sin tipo definido'}. La ITC-BT-25 §2.1 la exige cuando la ITC-BT-23 la determina; el tipo describe qué sobretensión atenúa —descargas atmosféricas (Tipo 1), maniobras (Tipo 2) o el punto de utilización (Tipo 3)—. El protector no cambia el IGA, el ICP ni la sección de los circuitos: se imprime en la hoja 1 del ELEC-3 junto a los demás datos de la instalación.`
    : 'No se declara protección contra sobretensiones. La ITC-BT-25 §2.1 la exige cuando la ITC-BT-23 lo determina; si el proyecto la omite, el ELEC-3 se imprime sin protector y el cálculo del cuadro no cambia.',
},
```

Con un mapa local al principio del archivo (no lo dupliques dentro de la
función):

```js
const SURGE_LABEL = {
  tipo1: 'de Tipo 1 · descargas atmosféricas',
  tipo2: 'de Tipo 2 · sobretensiones por maniobras',
  tipo3: 'de Tipo 3 · protección en el punto de utilización',
}
```

**No inventes citas normativas nuevas.** Las únicas que este plan autoriza son
las que ya existen en el código: ITC-BT-25 §2.1, ITC-BT-23 e ITC-BT-26.

**Verify**: `pnpm typecheck` → exit 0

### Step 2: paso `interior-declared` con los datos de la hoja 1

Después de `interior-surge`:

```js
{
  id: 'interior-declared',
  title: 'Datos declarados de la instalación',
  kind: 'table',
  rows: [
    { label: 'Canalización', value: CONDUIT_LABEL[state.installationType] ?? 'Sin declarar' },
    ...(state.installationType === 'enterrado'
      ? [{ label: 'Profundidad de enterramiento', value: state.buriedDepthM == null ? 'Sin declarar' : `${fmt(state.buriedDepthM, 2)} m` }]
      : []),
    { label: 'Aislamiento de la instalación', value: state.insulationKohm == null ? 'Sin declarar' : `${fmt(state.insulationKohm, 2)} kΩ` },
    { label: 'Tipo de conductor', value: meta.conductorType == null ? 'Sin declarar' : interiorConductorCableType(meta.conductorType) },
    { label: 'Diferenciales instalados', value: `${differentialDevices.length} · mínimo ${evaluation.differentials}` },
  ],
  note: 'Estos cinco datos no cambian el cálculo: el IGA sale del escalón de potencia (tabla A de la ITC-BT-25), el ICP de la potencia contratada (ITC-BT-17) y la sección de cada circuito de la tabla 1 más la caída del 3 %. Se declaran porque la hoja 1 del ELEC-3 los imprime tal cual, y el tipo de conductor de los circuitos interiores se elige de la tabla de la ITC-BT-26.',
},
```

Mapa local:

```js
const CONDUIT_LABEL = {
  sinTubo: 'Sin tubo protector (sistema)',
  tuboEncastrado: 'Bajo tubo · encastrado',
  tuboSinEncastrar: 'Bajo tubo · sin encastrar',
  enterrado: 'Conductor enterrado',
}
```

Importá `interiorConductorCableType` desde `'./interior-conductors.mjs'`
(agregalo al bloque de imports del módulo; hoy no está).

Dejá el `differentialDevices` que ya recibís por `meta` — no lo recalcules.

**Verify**: `pnpm typecheck` → exit 0

### Step 3: el panel pasa el tipo de conductor

`components/interior-panel.tsx:467-471`, agregar `conductorType` al objeto
`meta`:

```tsx
const interiorExplanation = explainInterior(
  { igaA: dwelling.housingIgaA ?? null, powerW: dwelling.powerW, ...inputs },
  evaluation,
  { grade, circuits, differentialDevices, conductorType: interiorConductor, powerUnit },
)
```

(`powerUnit` llega del plan 001; si el plan 001 no está aplicado, omitilo y
avisá, porque este plan asume su firma.)

**Verify**: `pnpm typecheck` → exit 0

### Step 4: tests

Agregar a `tests/interior-explanations.test.mjs`:

```js
test('el desarrollo del DGMP explica las sobretensiones declaradas y su tipo', () => {
  const withSurge = { ...state, hasSurge: true, surgeType: 'tipo2' }
  const surge = explainInterior(withSurge, evaluateInterior(withSurge), { grade: 'basic', circuits, differentialDevices, conductorType: 'H07V-K' })
    .steps.find(step => step.id === 'interior-surge')
  assert.ok(surge, 'hay un paso de sobretensiones')
  assert.match(surge.text, /Tipo 2/)
  assert.match(surge.text, /ITC-BT-23/)
  assert.match(surge.text, /no cambia el IGA/)

  const without = explainInterior(state, evaluateInterior(state), { grade: 'basic', circuits, differentialDevices })
    .steps.find(step => step.id === 'interior-surge')
  assert.match(without.text, /No se declara/)
})

test('el desarrollo del DGMP lista los datos que imprime la hoja 1 del ELEC-3', () => {
  const declared = { ...state, installationType: 'enterrado', buriedDepthM: 0.8, insulationKohm: 1.5 }
  const step = explainInterior(declared, evaluateInterior(declared), { grade: 'basic', circuits, differentialDevices, conductorType: 'H07V-R' })
    .steps.find(candidate => candidate.id === 'interior-declared')
  const value = label => step.rows.find(row => row.label === label)?.value

  assert.equal(value('Canalización'), 'Conductor enterrado')
  assert.equal(value('Profundidad de enterramiento'), '0,80 m')
  assert.equal(value('Aislamiento de la instalación'), '1,50 kΩ')
  assert.equal(value('Tipo de conductor'), 'H07V-R 450/750 V')
  assert.match(step.note, /ITC-BT-26/)

  const noBuried = explainInterior(state, evaluateInterior(state), { grade: 'basic', circuits, differentialDevices })
    .steps.find(candidate => candidate.id === 'interior-declared').rows
  assert.equal(noBuried.some(row => row.label === 'Profundidad de enterramiento'), false, 'sin enterramiento no se pide la profundidad')
})
```

Si algún literal no coincide, ajustá **el test** a la salida real de `fmt`
(que es el mismo formateador del resto de la app); no cambies el formateador.

**Verify**: `node --test tests/interior-explanations.test.mjs` → todas pasan.

### Step 5: suite completa

**Verify**: `pnpm test` → todas pasan.

## Test plan

- `tests/interior-explanations.test.mjs`: dos casos nuevos (sobretensiones con
  y sin tipo; datos declarados con y sin enterramiento).
- Patrón: los tres tests existentes de ese archivo, que leen pasos por `id`.
- No-regresión: `tests/interior-installation.test.mjs` sigue verde.

## Done criteria

- [ ] `pnpm typecheck` exit 0
- [ ] `pnpm test` exit 0
- [ ] Existe el paso `interior-surge` y el paso `interior-declared`
- [ ] `grep -n "ITC-BT-26" lib/calculation-explanations.mjs` devuelve al menos una ocurrencia
- [ ] `git status` sin archivos fuera del Scope
- [ ] Fila del `advisor-plans/README.md` actualizada

## STOP conditions

- `state.installationType`, `state.buriedDepthM`, `state.insulationKohm` o
  `state.surgeType` no llegan a `explainInterior` (sería un cambio en
  `resolveInterior`); parar y reportar: significaría que el panel no puede
  explicar lo que no recibe.
- `interiorConductorCableType` no existe o su firma difiere.
- El plan 001 no está aplicado y `explainInterior` no acepta `powerUnit` en
  `meta`.
- Aparece una cita normativa que no esté ya en el repositorio (ITC-BT-23,
  ITC-BT-25 §2.1, ITC-BT-26, ITC-BT-17): no inventes una nueva.

## Maintenance notes

- El texto de `interior-declared` afirma que estos datos «no cambian el
  cálculo». Eso es cierto hoy y es la línea que un revisor tiene que vigilar: el
  día que la app empiece a validar el aislamiento o la profundidad (por ejemplo,
  contra la ITC-BT-19 para enterramientos), el paso deja de ser descriptivo y
  pasa a explicar una decisión, y hay que reescribirlo.
- `SURGE_LABEL` y `CONDUIT_LABEL` duplican rótulos que hoy viven en
  `components/interior-panel.tsx`. Es duplicación consciente: `lib/` no puede
  importar un componente. Si aparece un tercer consumidor, mover los mapas a
  `lib/installation-config.mjs` y que el panel los importe de ahí.
- Diferido: enlazar cada fila de `interior-declared` con su tabla o su hoja del
  ELEC-3 (requiere el `tableKey` del plan de dirección D3, no planificado).
