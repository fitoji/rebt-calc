# Plan 008: La guía `/ayuda` dice la verdad sobre diferenciales y puesta a tierra

> **Executor instructions**: Follow this plan step by step. Run every
> verification command and confirm the expected result before moving to the
> next step. If anything in the "STOP conditions" section occurs, stop and
> report — do not improvise. When done, update the status row for this plan
> in `advisor-plans/README.md`.

> **Drift check (run first)**:
> `git diff --stat 4390e1b..HEAD -- components/help-doc.tsx tests/help-page.test.mjs`
> On a mismatch with "Current state", STOP.

## Status

- **Priority**: P3
- **Effort**: S
- **Risk**: LOW
- **Depends on**: none
- **Category**: docs
- **Planned at**: commit `4390e1b`, 2026-11-30

## Why this matters

La guía es el único lugar donde el usuario aprende qué hace y qué no hace la
app. Hoy afirma que quedan fuera del alcance «puesta a tierra, diferenciales y
protección contra contactos indirectos», cuando la app modela los diferenciales
por completo —cantidad exigida, tipo de onda, sensibilidad, selectividad,
RDC-DD y asignación de circuitos— y la protección contra contactos indirectos es
justamente lo que esa modelización resuelve. Un técnico que lea esa lista va a
buscar los diferenciales en otra herramienta, o va a desconfiar de los que la
app ya le propuso. Y una memoria firmada se apoya en esta guía: una afirmación
falsa sobre el alcance es peor que una omisión.

La segunda afirmación, menor: el desarrollo de contadores «sale en la página 6.1
del PDF». Es un apartado, no una página, y el número de página depende de cuántas
tables haya antes.

## Current state

`components/help-doc.tsx`, sección `id="explicacion"` (líneas 556-577):

```tsx
<p>
  En <strong>formas de contadores</strong> desarrolla la colocación elegida, el conjunto de medida, el supuesto de enlace que se deriva con sus caídas, las comprobaciones de la ITC-BT-16 y los requisitos del cuarto. Es el mismo texto que sale en la página 6.1 del PDF.
</p>
```

Sección `id="limites"` (líneas 623-645), la lista que hay que corregir:

```tsx
<SubHeading>Lo que queda fuera del alcance</SubHeading>
<Bullets items={[
  'Cortocircuito y poder de corte de las protecciones.',
  'Selectividad entre la protección general y las de cada derivación.',
  'Puesta a tierra, diferenciales y protección contra contactos indirectos.',
  'Cualquier comprobación que dependa de la empresa distribuidora: la app calcula, no tramita.',
]} />
<Note title="El resultado es una propuesta">
```

Lo que la app **sí** hace hoy, con evidencia en el código:

- `components/interior-panel.tsx:769-878` — tabla de diferenciales: tipo
  (AC/A/F/B), corriente asignada, sensibilidad (30 mA / 300 mA de cabecera
  selectiva), carácter selectivo, RDC-DD para C13 y asignación de circuitos por
  arrastre o selector.
- `lib/interior-installation.mjs:77-94` — cantidad exigida:
  `CIRCUITS_PER_DIFFERENTIAL = 5` y la excepción de C4 subdividido.
- `lib/differentials.mjs` — normalización, asignación y avisos.
- `components/interior-administrative-card.tsx:134` — la resistencia de tierra
  es un **dato declarado** que se imprime (`resistenciaTierraOhm`), no un
  cálculo del electrodo.
- `lib/elec3.mjs:365-370` y `lib/elec3-dwelling.mjs:215` — el tipo de protector
  de sobretensiones (ITC-BT-23) viaja al ELEC-3.

Convención del repo: la guía usa tokens (`text-ink`, `text-ink-subtle`), nunca
colores crudos ni hexadecimales; `tests/help-page.test.mjs:106-112` lo verifica.

## Commands you will need

| Purpose | Command | Expected on success |
|---|---|---|
| Tests de la guía | `node --test tests/help-page.test.mjs` | todas pasan |
| Typecheck | `pnpm typecheck` | exit 0 |
| Suite completa | `pnpm test` | todas pasan |

## Scope

**In scope**:
- `components/help-doc.tsx`
- `tests/help-page.test.mjs`

**Out of scope**:
- Capturas (`public/ayuda/*.png`, `scripts/capture-help-shots.mjs`,
  `lib/help-shots.mjs`): este plan no cambia ninguna imagen ni su manifiesto.
- `app/requisitos/page.tsx` y `/ayuda` como ruta: no cambian.
- El texto normativo de las instrucciones: no se reescribe ninguna cita.
- Afirmar que el PDF trae el desarrollo de Cuadros: eso depende del plan 007 y
  **no** se menciona aquí.

## Git workflow

- Rama: `advisor/008-guia-ayuda-alcance`
- Commits: `docs(ayuda): …`
- No push, no PR.

## Steps

### Step 1: apartado 6.1 es un apartado, no una página

En `components/help-doc.tsx:567`, cambiar la última oración:

```
Es el mismo texto que sale en el apartado 6.1 del PDF.
```

**Verify**: `grep -n "página 6.1" components/help-doc.tsx` → sin resultados.

### Step 2: la lista de lo que queda fuera dice la verdad

Reemplazar el `Bullets` de la sección `limites` (líneas 636-641) por:

```tsx
<Bullets items={[
  'Cortocircuito y poder de corte de las protecciones.',
  'Selectividad entre la protección general y las de cada derivación.',
  'El dimensionado del sistema de puesta a tierra: la app imprime la resistencia declarada en la hoja 2 del ELEC-3, pero no calcula el electrodo ni la resistividad del terreno.',
  'Cualquier comprobación que dependa de la empresa distribuidora: la app calcula, no tramita.',
]} />
```

### Step 3: decir lo que sí se calcula de diferenciales

Inmediatamente después de ese `Bullets`, antes del `<Note title="El resultado es
una propuesta">` (línea 642), insertar:

```tsx
<Note title="Diferenciales: qué sí calcula la app">
  <p>
    El cuadro de la vivienda calcula cuántos diferenciales exige la ITC-BT-25 §2.1 —uno por cada cinco circuitos instalados, sin contar las ramas de C4 subdividido— y permite declarar cada dispositivo con su tipo de onda (AC, A, F o B), su sensibilidad, su carácter selectivo y el RDC-DD cuando el circuito C13 lo exige, además de asignarle los circuitos que protege. El ELEC-2 y la hoja 1 del ELEC-3 se arman con esos datos. Lo que queda fuera es el poder de corte y la selectividad entre protecciones, que están en la lista de arriba.
  </p>
</Note>
```

No agregues enlaces al BOE: la sección `fuentes` (línea 647) ya los tiene y
duplicarlos rompe la estructura de la guía.

**Verify**: `pnpm typecheck` → exit 0

### Step 4: tests

En `tests/help-page.test.mjs`, agregar:

```js
test('la guía no afirma que los diferenciales estén fuera del alcance', () => {
  assert.doesNotMatch(helpDoc, /Puesta a tierra, diferenciales y protección contra contactos indirectos/, 'la lista vieja se retiró')
  assert.match(helpDoc, /resistencia declarada en la hoja 2 del ELEC-3/, 'la puesta a tierra queda descripta como dato declarado')
  assert.match(helpDoc, /Diferenciales: qué sí calcula la app/, 'la guía explica lo que sí modela')
  assert.match(helpDoc, /uno por cada cinco circuitos instalados/, 'la regla de la ITC-BT-25 §2.1 se nombra')
  assert.match(helpDoc, /RDC-DD/, 'los diferenciales de C13 se nombran')
})

test('el desarrollo de contadores se cita como apartado, no como página', () => {
  assert.doesNotMatch(helpDoc, /página 6\.1 del PDF/, 'no se promete un número de página')
  assert.match(helpDoc, /apartado 6\.1 del PDF/, 'se cita la sección del informe')
})
```

**Verify**: `node --test tests/help-page.test.mjs` → todas pasan. En particular
deben seguir verdes los tests de tokens (líneas 106-112) y de fuentes
(122-128).

### Step 5: suite completa

**Verify**: `pnpm test` → todas pasan.

## Test plan

- `tests/help-page.test.mjs`: dos casos nuevos, sobre el texto de la guía.
- Patrón: los tests existentes del mismo archivo, que leen `helpDoc` y afirman
  con `assert.match` / `assert.doesNotMatch`.

## Done criteria

- [ ] `pnpm typecheck` exit 0
- [ ] `pnpm test` exit 0
- [ ] `grep -n "Puesta a tierra, diferenciales" components/help-doc.tsx` sin resultados
- [ ] `grep -n "página 6.1" components/help-doc.tsx` sin resultados
- [ ] No se modificó ningún archivo de `public/ayuda/` ni `lib/help-shots.mjs`
- [ ] `git status` sin archivos fuera del Scope
- [ ] Fila del `advisor-plans/README.md` actualizada

## STOP conditions

- La sección `limites` ya no contiene la lista citada (la guía derivó).
- La afirmación «un diferencial por cada cinco circuitos» ya no es cierta en el
  código (`CIRCUITS_PER_DIFFERENTIAL` distinto de 5): parar y reportar, porque
  el texto nuevo quedaría tan desactualizado como el viejo.
- El test de colores crudos de `tests/help-page.test.mjs:106` falla: significa
  que el texto nuevo trajo una clase de Tailwind de paleta cruda; usar tokens.
- Si el plan 007 se aplicó antes que este: agregar la mención al desarrollo de
  Cuadros en el PDF es un cambio aparte; no lo hagas acá sin verificarlo.

## Maintenance notes

- La regla de la guía es que describa el alcance **actual**, no el planeado. Si
  un plan futuro agrega cortocircuito o selectividad, este apartado y su test
  tienen que cambiar juntos.
- Lo que un revisor mira: que la lista nueva no prometa nada que la app no haga.
  «Imprime la resistencia declarada» es verificable en
  `lib/elec3-dwelling.mjs:209`; «calcula el electrodo» no existe en ningún lado.
- Diferido: las capturas de `/ayuda` siguen siendo las de hoy. No hace falta
  regenerarlas porque este plan no cambia ninguna pantalla de la app, solo el
  texto de la guía.
