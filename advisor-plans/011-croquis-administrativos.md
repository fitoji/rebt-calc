# Plan 011: Croquis del proyecto en la pestaña Administrativos

> **Executor instructions**: leé el plan completo antes de tocar nada. Cada fase
> (C0–C3) se cierra con su verificación al verde antes de pasar a la siguiente.
> Si aparece alguna de las "STOP conditions", parar y reportar — no improvisar.
> Antes de la primera escritura de código, crear `odd/tasks/<feature>.md` (ODD)
> con las tareas y los commits por unidad de trabajo.
> Al terminar, actualizar la fila de este plan en `advisor-plans/README.md`.

> **Drift check (correr primero)**:
> ```
> git status --short -- components/administrativos-tab.tsx components/administrative-panel.tsx components/interior-administrative-card.tsx components/load-calculator.tsx lib/meter-center.ts lib/project-model.ts lib/calculator-storage.ts app/globals.css app/styles/themes.css   # esperado: vacío
> git diff --stat origin/main -- components/administrativos-tab.tsx components/administrative-panel.tsx components/interior-administrative-card.tsx lib/meter-center.ts lib/project-model.ts lib/calculator-storage.ts app/globals.css app/styles/themes.css   # esperado: vacío
> ```
> Las ocho rutas del segundo comando son idénticas a `origin/main` (`432f53e`),
> así que desde la rama nueva `feat/croquis-administrativos` (creada en
> `origin/main`) los dos comandos tienen que dar vacío. Si algo no cuadra, leer
> el diff y STOP si cambia alguna línea citada en §3.

## Status

- **Priority**: P2
- **Effort**: M (4 fases; ~500–700 líneas autoradas, estimación sin medir)
- **Risk**: item 3 (`components/administrativos-tab.tsx` es compartido por la
  pestaña y los pines de tests; no cambia el modelo de datos)
- **Depends on**: —
- **Category**: feature
- **Planned at**: commit `432f53e` (main, 2026-12-20; el PR #24 ya está mergeado)
- **Branch recomendada**: nueva `feat/croquis-administrativos` desde `origin/main`
  (`432f53e`)

## 1. Por qué importa

Hoy la pestaña **Administrativos** muestra dos tarjetas de datos (Empresa
instaladora y Datos del proyecto) y la card por vivienda con su identidad
administrativa. No hay ninguna representación visual del edificio: el técnico
no ve, de un vistazo, cuántas viviendas y plantas tiene el proyecto, si hay
locales en planta baja, playa de aparcamiento, garaje con ventilación forzada
o recarga de vehículo eléctrico.

La referencia `data/croquis/` (app Vite + React 18 + TS, 665 líneas) genera una
**elevación principal** (SVG inline) de una vivienda a partir de seis datos:
número de casas, plantas, parking, subterráneo con ventilación forzada, locales
en planta baja y coche eléctrico. Este plan adapta esa idea a nuestros datos y
la muestra como **un cuadro con el croquis del proyecto** dentro de la pestaña
Administrativos.

## 2. Qué hace la referencia (`data/croquis/`)

- **Inputs** (`src/App.tsx:5-10`): `casas` (1–10), `plantas` (1–8, 3 m por
  planta), `parking` (bool), `underground` (bool, "Subterráneo · vent. forzada"),
  `electric` (bool, encadenado a parking), `locales` (bool).
- **Tipología** (`src/App.tsx:12`, duplicada en
  `src/components/ArchitecturalDrawing.tsx:250`): `casas >= 3` → `edificio`,
  `casas === 2` → `adosada`, `casas === 1` → `aislada`.
- **Dibujo**: un `<svg viewBox="0 0 860 560">` inline
  (`src/components/ArchitecturalDrawing.tsx:318`): línea de terreno (y=440),
  tejado a dos aguas (1–2 casas) o techo plano con caja de cubierta (edificio),
  ventanas por planta (`min(casas, 6)`), puerta ACCESO, escaparate LOCAL en
  planta baja si `locales`, playa de parking a la derecha con coches y poste EV
  con cable, fosa de subterráneo a la izquierda con 3 ventiladores + conducto +
  expulsión + rampa + 2 coches, cotas (`totalW/25 m` y `plantas*3 m`), rosa de
  los vientos y cajetín `ELEVACIÓN PRINCIPAL · ESC 1:100 · COTAS EN METROS`.
- **Lógica pura reutilizable**: ~20 líneas — `floorH` (`:14-16`), tipología
  (`:250`), anchos/posición (`:262-274`: `totalW = min(420, 220 + casas*22)`
  para edificio; `unitW` 180 aislada / 150 adosada) y ventanas
  (`nWin = min(casas, 6)` en `:391`).
  El resto es JSX con etiquetas y colores **hardcodeados** (`INK #22303c`,
  `PAPER #f8f5ec`, `ACCENT #b8562f`), fuentes Google (Work Sans, IBM Plex Mono) y
  Tailwind 3. `lucide-react` y `@supabase/supabase-js` están declarados pero no
  se importan en `src/`.
- **No copiar**: la paleta hex, las fuentes externas ni el `ESC 1:100` (no es un
  plano a escala). Se reescribe la geometría en un módulo puro propio y se
  renderiza con los tokens del sistema de diseño (`design/system.md`).

## 3. Estado actual de electro-cálculos

- Pestaña: `components/administrativos-tab.tsx:20-31` monta `<AdministrativePanel>`
  y después `<InteriorAdministrativeCard>` (orden pineado). El panel
  (`components/administrative-panel.tsx:152-182`) tiene las dos secciones
  `Empresa instaladora` y `Datos del proyecto`; la card por vivienda
  (`components/interior-administrative-card.tsx:67-128`) tiene selector, tira de
  identidad de 4 celdas, 6 campos y "Ver ELEC-3".
- **Cableado**: `AdministrativosTabProps` (`components/administrativos-tab.tsx:8-18`)
  hoy no recibe las entradas ni el resultado de la previsión, y la pestaña se
  monta en `components/load-calculator.tsx:1397`. C3 tiene que sumar las props
  del croquis y cablearlas ahí.
- Datos disponibles (`lib/calculator-storage.ts:463-487`): `housing` (filas
  `{ level, power, homes, area }`, `components/load-calculator-types.ts:1-3`),
  `locals` (`{ type: 'Comercial/oficina' | 'Industria', area }`), `garages`
  (`{ name, ventilation: 'Forzada' | 'Natural', plazas, area }`), `parking`
  (plazas ≥ 0, `:564`), `irveOption` 1–3 (`:566`; significados en
  `lib/irve-forecast.ts:17-27`: 1 todas sin SPL, 2 todas con SPL, 3 mínimo 10 %
  de plazas), `meterCenter.buildingFloors` (`lib/meter-center.ts:33`, default 1
  `:71`, UI "Plantas del edificio" en `components/meter-center-card.tsx:165-166`).
- **nº de viviendas** = Σ `housing[].homes` (`lib/project-model.ts:281-296`); no
  es `housing.length` (que son grupos).
- **No existe** campo "planta baja" ni otro de plantas: el único de edificio es
  `meterCenter.buildingFloors` (ITC-BT-16). **Decidido (D1)**: usar ese.
- Precedentes de dibujo a imitar: `lib/unifilar.ts` (geometría pura + SVG inline
  + tokens `var(--kind-*)` y `unifilarSvgTokenNames()`),
  `components/unifilar-diagram.tsx`, y `components/elec2-sheet.tsx`.
- **Pines que no se pueden romper**: `tests/administrative-panel.test.mjs:67-80`
  (orden panel antes de card, props), `:30-62` (tab y orden en `TAB_ORDER`),
  `tests/interior-administrative.test.mjs:32-50` (exactamente 6 pares
  clave/etiqueta, `:114-150` estructura de la card) y `:192-199` (texto del
  estado vacío). Los tests hacen *slicing* por marcadores
  (`const ADMINISTRATIVE_FIELDS`, `<AdministrativePanel`, etc.): insertar JSX
  dentro de esos bloques puede romperlos. Verificado: el pin de orden usa
  `indexOf('<AdministrativePanel') < indexOf('<InteriorAdministrativeCard')`
  (`tests/administrative-panel.test.mjs:71`) y los de la card
  (`tests/interior-administrative.test.mjs:84-86`) son `match`/`doesNotMatch`
  sobre el archivo, así que **agregar una card después y sumar props no los
  rompe**; lo que no se puede es tocar los bloques que se recortan.

## 4. Decisiones cerradas (2026-12-20)

- **D1 · Plantas** (revisada 2026-12-20): el croquis toma el número de plantas
  del campo **«Número de plantas»** de Datos administrativos (`ProjectInfo.floors`,
  texto entero ≥ 1 junto a la dirección de la obra), porque el croquis es
  documental y no debe depender del campo eléctrico de la ITC-BT-16. Si está
  vacío o no es un entero ≥ 1, **fallback** a `meterCenter.buildingFloors`
  ("Plantas del edificio") con `Number.isInteger(n) && n >= 1 ? n : 1`. Los
  nombres de planta no importan: el local va en la planta baja dibujada y las
  viviendas arriba (S7: mínimo 2 plantas con locales y viviendas).
- **D2 · Alcance**: **solo en pantalla**. Sin export a ELEC-3, sin SVG
  descargable ni PDF.
- **D3 · Garaje natural**: se dibuja como **playa en superficie** etiquetada
  con ventilación natural. El garaje con `ventilation === 'Forzada'` se dibuja
  como el subterráneo con ventiladores/conducto de la referencia.
- **D4 · Estilo** — **DECIDIDO (2026-12-20): A · elevación arquitectónica
  (lámina) con nuestros tokens.** Se dibuja como la lámina de la referencia
  (terreno, tejado o techo plano, ventanas, acceso, local en PB, playa de
  parking, fosa con ventiladores, garaje natural en superficie, poste EV,
  cotas, rosa de norte y cajetín) con los tokens del sistema de diseño (tinta,
  papel, línea y acento) y sin fuentes externas. **Lámina siempre clara**
  (papel y tinta claros fijos, también en modo oscuro: es un papel dentro de la
  card). No se hace el esquema de íconos (B) ni el híbrido (C).
- **D4b · Tokens de la lámina** — la lámina usa **tokens propios `--croquis-*`**
  declarados en `app/styles/themes.css`, con los **mismos valores claros en
  `:root` y en `.dark`** y fuera del remape por pestaña. Motivo (verificado):
  `--paper`/`--ink`/`--line`/`--ink-muted` cambian en oscuro
  (`themes.css:62-70` vs `:288-296`) y `--brand-line` se reapunta con
  `html[data-active-tab='administrativos']` (`themes.css:1032`, `:1048`) al
  primary de esa pestaña (#64748b), así que con los tokens genéricos la lámina se
  oscurecería en modo oscuro y el acento quedaría gris. El componente solo usa
  `var(--croquis-*)`; los hex viven en `themes.css`, nunca en el componente.
  Después se actualiza `design/system.md`.
- **D5 · Garajes sin datos** — **DECIDIDO (2026-12-20): C · `plazas > 0 ||
  area > 0`.** Un garaje se dibuja si declaró plazas o superficie; solo queda
  afuera la fila vacía (0 y 0), como el `Garaje 2` del ejemplo semilla
  (`lib/load-examples.ts:63`). El rótulo muestra `N plazas` si `plazas > 0` y,
  si no, la superficie en m².

## 5. Mapeo datos del proyecto → croquis

| Elemento del croquis | Condición / valor | Origen |
|---|---|---|
| Tipología `edificio` / `adosada` / `aislada` | Σ `housing.homes` ≥ 3 / = 2 / = 1 | `lib/project-model.ts:281-296` |
| Plantas | `projectInfo.floors` («Número de plantas», entero ≥ 1) y si está vacío/inválido `meterCenter.buildingFloors` | `components/administrative-panel.tsx`, `lib/meter-center.ts:33` |
| Playa de aparcamiento en superficie | `inputs.parking > 0` (muestra las plazas) | `lib/calculator-storage.ts:564` |
| Garaje con ventilación forzada → fosa con ventiladores | alguna fila de `garages` con `ventilation === 'Forzada'` **y (`plazas > 0` o `area > 0`)** | `components/load-calculator-types.ts` |
| Garaje natural → playa en superficie etiquetada | alguna fila de `garages` con `ventilation === 'Natural'` **y (`plazas > 0` o `area > 0`)** | ídem |
| Local en planta baja | `locals.length > 0` (nº de locales; suma de áreas) | ídem |
| Viviendas sobre el local (S7) | con locales y viviendas, el local ocupa la PB y las viviendas las plantas superiores; si `buildingFloors` = 1 → 2 niveles (PB local + 1 de viviendas) | `lib/croquis.ts` |
| Poste EV + cable | `irveOption` 1–3 (etiqueta según opción de `lib/irve-forecast.ts:17-27`); se dibuja si hay plazas | `lib/calculator-storage.ts:566` |
| Cajetín | P total (`result.total`), viviendas, plantas, plazas, garajes, locales | `lib/load-forecast.ts` |
| Estado vacío | sin viviendas, sin locales, sin garajes con datos (`plazas > 0` o `area > 0`) y `parking === 0` | — |

- **Garajes que quedan afuera**: solo la fila vacía (`plazas === 0` y `area === 0`),
  como el `Garaje 2` Natural del ejemplo semilla
  (`lib/load-examples.ts:63`). La condición es `plazas > 0 || area > 0` para los
  dos tipos (D5 C). El rótulo lleva el dato que existe: `N plazas` si
  `plazas > 0`, si no `M m²` (superficie declarada).
- **Dos playas en superficie, dos rótulos**: el aparcamiento (`inputs.parking > 0`)
  se rotula "Aparcamiento · N plazas" y el garaje natural "Garaje · vent. natural ·
  N plazas" (o `M m²` si no tiene plazas). Si coexisten, el aparcamiento va a la
  derecha y el garaje natural a la izquierda, donde la referencia pone la fosa.

Reglas de honestidad:
- El cajetín dice **"Croquis orientativo · sin escala"**; **no** se imprime
  `ESC 1:100` ni cotas de proyecto. Las cotas del croquis (si se dibujan) son
  las convenciones de la referencia: 3 m por planta y el ancho total derivado de
  las unidades — se rotulan como aproximadas.
- El croquis **no se presenta como plan de proyecto**: es un esquema de la
  elevación para leer de un vistazo la composición del edificio.

## 6. Arquitectura

```
lib/croquis.ts                 puro TS (sin JSX/Next; imports con extensión .ts):
                               CroquisInputs → CroquisSpec (tipología, geometría,
                               elementos activos, etiquetas). Testeable en node.
lib/croquis-inputs.ts          croquisInputsFromProject(inputs, result):
                               Σhomes, buildingFloors||1, parking, garages,
                               locales, irveOption, potencia total.
components/croquis-elevation.tsx   SVG inline (role="img", <title>/<desc>),
                               clases con tokens del design system; sin hex propios.
components/administrative-croquis-card.tsx   "Croquis del proyecto": envoltorio
                               (tarjeta, título, datos y estado vacío).
components/administrativos-tab.tsx   monta la card nueva.
```

- Todos los colores del croquis vía tokens propios `var(--croquis-*)` (D4b); la
  card que lo envuelve usa las clases semánticas de siempre (`text-ink`,
  `bg-paper`, `border-line`) como `lib/unifilar.ts:61-67`. Nada de `text-[#…]`
  ni paleta cruda (convención y tests de tokens del repo).
- Sin dependencias nuevas.
- La card nueva se agrega **después** de `InteriorAdministrativeCard` y sin
  tocar sus marcadores ni los del panel (los tests hacen slicing).

## 7. Fases

### C0 · Geometría pura (`lib/croquis.ts`)

Pasos:
1. Tipos `CroquisInputs` (viviendas, plantas, locales, plazas de parking,
   garajes `{ ventilation, plazas }[]`, `irveOption`, `powerW`) y `CroquisSpec`
   (tipología, `width`, `levels`, `hasSurfaceParking`, `hasForcedGarage`,
   `hasNaturalGarage`, `hasLocals`, `hasEv`, `labels`, etc.).
2. Reglas de la referencia adaptadas: `floorH` (40 px con ≥5 plantas, 56 si no;
   mostrada en el `<svg>`), anchos por tipología (edificio `min(420, 220 +
   22·viviendas)` centrado; adosada 2×150; aislada 180), ventanas y puerta por
   planta, número de ventanas `min(viviendas, 6)`.
3. Sin React, sin DOM, sin Tailwind: solo números/labels y las funciones que
   arman el spec.

Verificación: `node --test tests/croquis.test.mjs` — tipologías (1, 2, 3+),
plantas 1/5/8, anchos, elementos activos por cada dato, proyecto vacío (sin
viviendas ni garajes ni parking), `irveOption` 1–3, garaje forzado y natural,
y garaje solo con `area > 0` (se dibuja) vs fila vacía 0/0 (no se dibuja).

### C1 · Mapeo desde el proyecto (`lib/croquis-inputs.ts`)

Pasos:
1. `croquisInputsFromProject(inputs, result)`: Σ `housing[].homes`,
   `meterCenter.buildingFloors || 1`, `parking`, `garages`, `locals`, `irveOption`,
   `result.total`.

Verificación: `node --test tests/croquis-inputs.test.mjs` — ejemplo seed real,
proyecto vacío (estado vacío), sin parking, dos garajes (uno Forzada y uno
Natural), locales, `irveOption` 1/2/3, `buildingFloors` ausente → 1.

### C2 · Render SVG (`components/croquis-elevation.tsx`)

Pasos:
1. SVG inline con `viewBox` de la referencia (860×560) escalable al ancho de la
   card, `preserveAspectRatio`, `role="img"` y `<title>`/`<desc>` con el resumen
   del proyecto; `<figure>`/`<figcaption>` con la leyenda "Croquis orientativo ·
   sin escala".
2. Dibujo (lámina siempre clara): terreno con achurado, tipología (tejado a dos
   aguas o techo plano con caja de cubierta), ventanas, puerta de acceso, local
   en PB, playa de parking con coches, garaje forzado (fosa, ventiladores,
   conducto, expulsión, rampa), garaje natural (playa en superficie rotulada),
   poste EV con cable, cotas, rosa de los vientos y cajetín con los números
   reales.
3. Colores: declarar en `app/styles/themes.css` los tokens `--croquis-paper`,
   `--croquis-ink`, `--croquis-line`, `--croquis-muted` y `--croquis-accent`
   con los mismos valores claros en `:root` y en `.dark`, sin tocar el remape por
   `data-active-tab`; el componente solo usa `var(--croquis-*)`, sin hex.
   Actualizar `design/system.md` con los tokens nuevos.
4. Antes de declarar los tokens, leer la lista que recorre
   `tests/design-tokens.test.mjs:36-58` (declara cada token en `:root` y exige
   el alias `--color-*`): si un token nuevo tuviera que entrar en esa lista,
   agregar el alias o parar y consultar.

Verificación: `node --test tests/croquis-elevation.test.mjs` (pines: sin
`#[0-9a-f]{3,6}` en el componente, uso de `var(--croquis-*)`, `role="img"`/
`<title>`, presencia de `Croquis orientativo`), `pnpm typecheck`, `pnpm test`.
El guard del repo (`tests/design-tokens.test.mjs:12-31`) solo vigila nueve
archivos fijos y su regex de colores arbitrarios no cubre `fill-[#…]` ni
`stroke-[#…]`: el pin de este componente es el que protege.

### C3 · Card en Administrativos (`components/administrative-croquis-card.tsx` + `administrativos-tab.tsx`)

Pasos:
1. Card "Croquis del proyecto" con `<CroquisElevation />` y su estado vacío
   ("Sin datos del edificio todavía…") cuando `croquisInputsFromProject` da
   vacío.
2. Sumar a `AdministrativosTabProps` las props que necesita el croquis (entradas
   del proyecto y resultado de la previsión, o directamente el `CroquisInputs`)
   y cablearlas donde se monta la pestaña
   (`components/load-calculator.tsx:1397`).
3. Montar la card en `components/administrativos-tab.tsx` **después** de
   `<InteriorAdministrativeCard>` (no tocar los marcadores que los tests usan
   para hacer slicing).
4. Agregar el pin de la card nueva y, si hace falta, extender el pin de orden de
   `tests/administrative-panel.test.mjs`.

Verificación: `pnpm test` + `pnpm typecheck`; e2e: abrir la pestaña
Administrativos y ver el croquis (agregar `e2e/` sólo si el repo lo pide; como
mínimo el pin de fuente).

## 8. Consideraciones

- **Los pines mandan**: `tests/administrative-panel.test.mjs` e
  `tests/interior-administrative.test.mjs` recortan el fuente por marcadores.
  Insertar código dentro de esos bloques los rompe; agregar componente y pines nuevos.
- **Sin export (D2)**: no se toca `lib/elec3-pdf.ts`, `lib/elec3-doc.ts` ni el
  PDF de memoria. Si más adelante se decide exportar, se hace como plan aparte.
- **No hay campo "planta baja"**: `locals` se dibujan siempre en la planta baja
  del croquis (convención de la referencia: "Locales en planta baja").
- **Un plano no es un cálculo**: el croquis no valida nada normativo y no se
  etiqueta como escala ni como plano de proyecto.
- **Accesibilidad**: `role="img"`, `<title>`/`<desc>`, contraste de los tokens
  del sistema, sin animación dependiente de JS.
- **Tokens**: los colores de la lámina son tokens propios `--croquis-*` (D4b),
  declarados en `app/styles/themes.css` con valores claros en `:root` y `.dark`;
  el componente no lleva hex. Después se actualiza `design/system.md`. El guard
  del repo (`tests/design-tokens.test.mjs:12-31`) vigila nueve archivos fijos y
  no cubre `fill-[#…]`/`stroke-[#…]`: el pin del componente es el que protege.

## 9. STOP conditions

- El drift check falla → STOP.
- `pnpm typecheck` o `pnpm test` rojos en una fase → STOP y reportar (no
  debilitar pines).
- Se descubre que hace falta un campo que no existe (p. ej. plantas distintas
  a `buildingFloors`) → STOP y preguntar.
- La lista de tokens de `tests/design-tokens.test.mjs` exige un alias `--color-*`
  que no se puede declarar sin tocar el test → STOP y consultar.

## 10. Cómo ejecutar

| Propósito | Comando | Éxito |
|---|---|---|
| Instalar | `pnpm install` | exit 0 |
| Typecheck (gate real) | `pnpm typecheck` | exit 0 |
| Suite completa | `pnpm test` | todas pasan |
| Una suite | `node --test tests/<archivo>.test.mjs` | todas pasan |
| E2E | `pnpm e2e` | todas pasan |
| Build de Next | `pnpm build` | exit 0 |
