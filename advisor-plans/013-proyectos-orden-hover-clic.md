# Plan 013: Orden, hover y clic en las tarjetas de la pestaña Proyectos

> **Executor instructions**: leé el plan completo antes de tocar nada. Cada fase
> (F0–F5) se cierra con su verificación al verde antes de pasar a la siguiente.
> Si aparece alguna de las "STOP conditions", parar y reportar — no improvisar.
> Antes de la primera escritura de código, crear `odd/tasks/<feature>.md` (ODD)
> con las tareas y los commits por unidad de trabajo.
> Al terminar, actualizar la fila de este plan en `advisor-plans/README.md`.

> **Drift check (correr primero)**:
> ```
> git rev-parse --short HEAD    # esperado: 4f6a591 (main)
> git status --short -- components/proyectos-tab.tsx components/use-project-persistence.ts components/load-calculator.tsx lib/tab-order.ts tests/proyectos-tab.test.mjs e2e/proyectos.spec.ts   # esperado: vacío
> git diff --stat 4f6a591 -- components/proyectos-tab.tsx components/use-project-persistence.ts components/load-calculator.tsx lib/tab-order.ts tests/proyectos-tab.test.mjs e2e/proyectos.spec.ts
> ```
> Si HEAD ≠ `4f6a591`, o el diff no está vacío → leer el diff y STOP si cambia
> alguna línea citada en §3. Al planificar quedó sin trackear
> `docs/reporte-ejemplo-poligon-nord-sin-lga-di.md`, ajeno a este plan.

## Status

- **Priority**: P2
- **Effort**: S/M (6 fases; ~200–350 líneas autoradas, estimación sin medir)
- **Risk**: item 3 (la preferencia de orden toca `components/use-project-persistence.ts`
  y `components/load-calculator.tsx`, que usa toda la app)
- **Depends on**: —
- **Category**: feature (UI)
- **Planned at**: commit `4702475` (main, 2026-12-21); re-basado a `4f6a591` (2026-12-22) tras los commits de enlace, que no tocan los archivos centrales del plan
- **Branch recomendada**: nueva `feat/proyectos-orden-hover` desde `origin/main`

## 1. Por qué importa

La lista de proyectos guardados se ordena siempre por última modificación y no
hay forma de buscar uno por nombre. Con los cuatro ejemplos cargados más los
proyectos propios, encontrar una obra concreta obliga a recorrer la grilla a
ojo. Además las tarjetas no dan ninguna señal de que se pueden abrir —ni hover
ni foco visible— y el único camino es el botón «Abrir», que queda escondido al
pie de cada tarjeta.

## 2. Qué se pide

1. Ordenar el listado por **más nuevo**, **más antiguo** o **alfabético**.
2. **Hover** sobre las tarjetas de proyecto.
3. Poder **hacer clic en la tarjeta** o en el botón «Abrir» para abrir el
   proyecto.

## 3. Estado actual de electro-cálculos

- `components/proyectos-tab.tsx:408` `SavedProjectsSection`: el orden está
  fijo en `:420` → `[...projects].sort((left, right) => right.updatedAt - left.updatedAt || left.position - right.position)`,
  y el encabezado lo declara en `:428` («ordenados por última modificación»).
  La grilla es `lg:grid-cols-3` en `:435`.
- `components/proyectos-tab.tsx:455` `ProjectCard`: `<article aria-labelledby={headingId}>`
  en `:491-492`, sin clases de hover, sin `onClick` y sin `tabIndex`. El nombre
  es un `<h4 id={headingId}>` en `:510`. Las acciones viven en `:544-553`:
  «Abrir» (`:545`, `disabled={isActive || readOnly}`), «Renombrar»,
  «Duplicar», «Eliminar». El formulario de renombre en línea y la confirmación
  de borrado reemplazan esa fila (`:496-543`).
- `ProjectSummary` (`lib/projects-db.ts:63-70`) ya expone `name`, `createdAt`,
  `updatedAt` y `position`; `listProjects()` (`lib/projects-db.ts:530`) ordena
  en SQL por `position ASC, created_at ASC, id ASC` y la UI re-ordena. El orden
  de la lista es, por lo tanto, una decisión de presentación y no hace falta
  tocar la base.
- Precedente de preferencia UI persistida: `lib/tab-order.ts:4`
  `TAB_ORDER_STORAGE_KEY = 'electrocalc-tab-order'`, validador `:10-31`,
  lector `components/use-project-persistence.ts:91-93`
  (`parseStoredTabOrder`), escritor `:121-124` (efecto gateado por
  `tabOrderLoaded`) y cableado en `components/load-calculator.tsx:267-268,388-389,414`.
- Precedente de tarjeta pulsable: `components/load-calculator.tsx:1842` con
  `shadow-card transition-colors hover:border-brand-line hover:bg-brand-soft/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`;
  `design/system.md` («Componentes → Tarjeta») fija exactamente esas clases y
  el repo no usa `hover:shadow-*` en ningún componente. Tokens de movimiento:
  `--dur-fast: 160ms` / `--dur-base: 200ms`, `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`.
- Tests que fijan la UI actual: `tests/proyectos-tab.test.mjs:289`
  (`'ordenados por última modificación'`), `:290` (`'Abrir'`), `:413-425`
  (encabezado de `ProjectCard`: `Activo` antes de `<CroquisSeal>`). e2e:
  `e2e/proyectos.spec.ts:25-27` localiza la tarjeta como
  `page.locator('article').filter({ has: heading name })`, y `:91,97` cliquea
  el botón «Abrir». Ningún test clica el cuerpo de la tarjeta.

## 4. Decisiones

- **D1 — qué significa «más nuevo / más antiguo» (confirmado por el usuario).**
  Por **última modificación** (`updatedAt`), que es el dato que la tarjeta ya
  muestra (`proyectos-tab.tsx:524`) y el criterio actual de la lista: «Más
  recientes» = modificado hace menos; «Más antiguos» = modificado hace más.
- **D2 — opciones y etiqueta.** Tres opciones: «Más recientes», «Más antiguos»,
  «A–Z». Default: «Más recientes». Control: `<select>` nativo con etiqueta
  visible «Ordenar por» (patrón del repo: `SelectField` en
  `components/line-fields.tsx:246`), ubicado en la fila del encabezado de
  «Proyectos guardados» (`:426-430`) en reemplazo del texto «ordenados por
  última modificación».
- **D3 — alfabético.** `name.localeCompare(otro.name, 'es', { numeric: true, sensitivity: 'base' })`
  para que «Proyecto 2» quede antes que «Proyecto 10» y mayúsculas o acentos no
  desordenen. Empate → `position`, `createdAt`, `id`. El comparador no muta la
  lista recibida.
- **D4 — persistencia.** Clave propia `electrocalc-proyectos-sort` en
  `lib/proyectos-sort.ts` (`PROJECT_SORT_STORAGE_KEY`, `ProjectSort`,
  `normalizeProjectSort(raw)` con fallback a `'recent'`), lector y escritor en
  `components/use-project-persistence.ts` con el mismo patrón que `tabOrder`
  (efecto gateado por un flag `projectSortLoaded`), cableado en
  `components/load-calculator.tsx` y pasado a `ProyectosTab`. Es una preferencia
  global: no viaja con el proyecto.
- **D5 — hover y foco.** Solo tokens del sistema: `transition-colors hover:border-brand-line hover:bg-brand-soft/40`
  más `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`
  en el control que abre la tarjeta. Sin sombras nuevas y sin movimiento, así
  que no hay nada que desactivar bajo `prefers-reduced-motion`. La tarjeta
  activa no cambia de fondo al pasar el mouse (ya está abierta): conserva su
  `border-brand ring-1 ring-brand`.
- **D6 — clic en la tarjeta (patrón stretched link).** El `<h4>` se conserva y
  **envuelve** un `<button type="button">` con el texto del nombre del proyecto,
  **sin `aria-label`**: así el heading sigue teniendo como nombre accesible
  exactamente el nombre del proyecto, y el localizador
  `getByRole('heading', { name, exact: true })` de `e2e/proyectos.spec.ts:26`
  y el `aria-labelledby` del `<article>` siguen funcionando. Un `::after`
  (`after:absolute after:inset-0`) del botón, dentro de la tarjeta `relative`,
  hace que todo el cuerpo sea el área de clic de ese único botón. Las acciones
  («Abrir», «Renombrar», «Duplicar», «Eliminar») y el formulario de renombre
  llevan `relative z-10` para quedar por encima del overlay y no disparar el
  botón del nombre. Resultado: un solo control por tarjeta en el orden de
  tabulación, y Enter y Space funcionan sobre el nombre. Guardas: no abre si
  `isActive`, si `readOnly`, mientras `renaming` o mientras `confirmingDelete`;
  en esos casos el botón del nombre queda `disabled` (la tarjeta no es un
  atajo). Un lector de pantalla anuncia el nombre como botón; no se agrega
  texto extra al nombre accesible.
- **D7 — «Abrir» sigue existiendo.** El botón se conserva (los e2e y los
  usuarios lo conocen) y el clic en la tarjeta es un atajo equivalente que
  llama al mismo `onOpen`.
- **D8 — diseño.** Se agrega un artboard nuevo `design/proyectos-tab/07-orden-hover-clic.html`
  a `design/proyectos-tab/design.json` con los estados pedidos: barra de orden
  con las tres opciones, tarjeta en reposo, hover, foco visible, activa y una
  lista ordenada A–Z. Se abre con `gentle_design open proyectos-tab` para
  aprobarlo antes de implementar (los artboards 01–06 quedan como están).

## 5. Fases

### F0 · Artboard de orden, hover y clic

Pasos:
1. Escribir `design/proyectos-tab/07-orden-hover-clic.html` con tokens de
   `design/system.md`, contenido real (los proyectos de ejemplo) y los estados
   de D5/D6.
2. Agregar la entrada al manifiesto `design/proyectos-tab/design.json`
   (`file`, `title`, `tradeoff`, `width`, `height`).
3. Abrir el canvas con `gentle_design open proyectos-tab` y registrar el
   artboard en el `## Log` de `odd/tasks/<feature>.md`.

Verificación: self-check de tokens contra `design/system.md` (colores, radios,
tipografía), sin URLs externas, contraste AA en hover y foco.

### F1 · Orden puro y testeable

Pasos:
1. `lib/proyectos-sort.ts` con `PROJECT_SORT_STORAGE_KEY`,
   `type ProjectSort = 'recent' | 'oldest' | 'alpha'`, `normalizeProjectSort(raw)`
   y `sortProjects(projects, sort)` según D1–D3 (sin mutar la entrada).
2. `tests/proyectos-sort.test.mjs`: cada criterio con tres proyectos, empate
   resuelto por `position`, nombres «Proyecto 2» / «Proyecto 10» / «Ávila» en
   alfabético, valor guardado desconocido → `'recent'`, lista vacía y de un
   elemento.

Verificación: `node --test tests/proyectos-sort.test.mjs` y `pnpm typecheck`.

### F2 · Preferencia persistida

Pasos:
1. `components/use-project-persistence.ts`: `parseStoredProjectSort(raw)` y el
   efecto de escritura gateado por `projectSortLoaded`, espejando `tabOrder`
   (`:91-93`, `:121-124`).
2. `components/load-calculator.tsx`: `useState<ProjectSort>(() => 'recent')`,
   carga del valor guardado, paso por `useProjectPersistence` y prop a
   `ProyectosTab`.

Verificación: `pnpm test` + `pnpm typecheck`; ampliar
`tests/use-project-persistence.test.mjs` (ya prueba `parseStoredTabOrder`, `:53-54`)
con `parseStoredProjectSort` y con la clave nueva `electrocalc-proyectos-sort`.

### F3 · Control de orden en la pestaña

Pasos:
1. `SavedProjectsSection` recibe `sort` y `onSortChange`; reemplaza el sort
   fijo de `proyectos-tab.tsx:420` por `sortProjects(projects, sort)`.
2. Reemplaza el texto de `:428` por un `<select>` etiquetado «Ordenar por» con
   las tres opciones de D2, junto al contador «N proyectos · X activo».
3. Actualiza el pin de `tests/proyectos-tab.test.mjs:289` (el texto viejo ya no
   existe) y agrega el del nuevo control.

Verificación: `pnpm test` + `pnpm typecheck`.

### F4 · Hover y clic en la tarjeta

Pasos:
1. `ProjectCard`: `relative` + clases de hover/foco de D5; el `<h4 id={headingId}>`
   se mantiene y envuelve el botón del nombre con el overlay `after:` de D6;
   `relative z-10` en acciones y formularios. Preservar los anclajes que pinta
   `tests/proyectos-tab.test.mjs:413-425`: el `<div className="flex items-start
   justify-between gap-2">` de la cabecera, el `<div className="flex shrink-0
   items-center gap-1.5">` con chip y sello, y el `<p className="flex flex-wrap
   gap-x-4`… de la fecha. Cambiarlos exige actualizar esos pines en el mismo commit.
2. Guardas de D6 (`isActive`, `readOnly`, `renaming`, `confirmingDelete`).
3. Tests en `tests/proyectos-tab.test.mjs`: clases de hover y de foco, botón
   del nombre con el overlay, `relative z-10` en las acciones, guardas.
4. e2e en `e2e/proyectos.spec.ts`: clic en el cuerpo de la tarjeta abre el
   proyecto; clic en «Renombrar» y en «Eliminar» no abre; Enter sobre el nombre
   abre; la tarjeta activa no abre; en solo lectura no abre.

Verificación: `pnpm test`, `pnpm typecheck`, `pnpm build`,
`pnpm e2e` (los 33 actuales más los nuevos).

### F5 · Cierre

Pasos:
1. Sección «Tus proyectos» de `/ayuda`: mencionar el orden y que la tarjeta se
   abre con clic o con Enter.
2. `advisor-plans/README.md`: fila 013 → `DONE` con el commit de merge.
3. `odd/tasks/<feature>.md`: cerrar tareas y registrar la verificación final.

Verificación: `pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm e2e`.

## 6. Consideraciones transversales

- **Riesgo item 3**: F2 modifica `components/use-project-persistence.ts` y
  `components/load-calculator.tsx`, compartidos por toda la app. El cambio es
  aditivo (una clave nueva y un efecto gateado), pero exige verificación
  independiente (`gentle-ai-verify`) y que la suite existente de persistencia y
  de pestañas siga verde sin cambios ajenos al plan.
- **No tocar la base**: el orden es presentación; `lib/projects-db.ts` y
  `listProjects()` quedan como están.
- **Impacto en e2e**: `projectCard()` (`e2e/proyectos.spec.ts:25-27`) sigue
  válido porque el heading se conserva (D6). Los `getByRole('button', { name:
  'Abrir' })` siguen válidos porque «Abrir» se mantiene (D7). El clic nuevo en
  el cuerpo debe escribirse como caso nuevo, no reemplazar los existentes.
- **STOP conditions**: si un test existente de `proyectos-tab`, persistencia o
  e2e cambia por algo que este plan no pide, parar y reportar. Si el artboard
  aprobado pide un patrón de interacción distinto al stretched link de D6,
  replantear D6 antes de escribir código.
- **StrictMode y persistencia**: la lectura de la preferencia usa el mismo flag
  `loaded` que `tabOrder` para no escribir el default antes de leer lo guardado.
