# Plan 012: Cuatro proyectos de ejemplo al primer arranque

> **Executor instructions**: leé el plan completo antes de tocar nada. Cada fase
> (E0–E5) se cierra con su verificación al verde antes de pasar a la siguiente.
> Si aparece alguna de las "STOP conditions", parar y reportar — no improvisar.
> Antes de la primera escritura de código, crear `odd/tasks/<feature>.md` (ODD)
> con las tareas y los commits por unidad de trabajo.
> Al terminar, actualizar la fila de este plan en `advisor-plans/README.md`.

> **Drift check (correr primero)**:
> ```
> git rev-parse --short HEAD    # esperado: 796fc53 (main)
> git status --short -- components/use-projects.ts lib/projects-db.ts lib/calculator-storage.ts components/load-calculator.tsx components/proyectos-tab.tsx lib/load-examples.ts tests/   # esperado: vacío
> git diff --stat 796fc53 -- components/use-projects.ts lib/projects-db.ts lib/calculator-storage.ts components/load-calculator.tsx components/proyectos-tab.tsx lib/load-examples.ts tests/
> ```
> Si HEAD ≠ `796fc53`, o el diff no está vacío → leer el diff y STOP si cambia
> alguna línea citada en §3.

## Status

- **Priority**: P2
- **Effort**: M (6 fases; ~700–1000 líneas autoradas, estimación sin medir)
- **Risk**: item 1 (crea filas en la base del usuario y reemplaza el
  comportamiento de primer arranque: datos guardados) e item 3
  (`use-projects.ts`/`load-calculator.tsx` compartidos por toda la app)
- **Depends on**: —
- **Category**: feature
- **Planned at**: commit `796fc53` (main; actualizado 2026-12-21 tras los commits de logo/admin)
- **Branch recomendada**: nueva `feat/proyectos-ejemplo` desde `origin/main`

## 1. Por qué importa

Hoy el primer arranque muestra **un solo** proyecto (el edificio de ejemplo de
11 viviendas inyectado por `opensWithExample`), y la app tiene capacidades que
ese ejemplo no deja ver: proyecto sin viviendas (local/nave), vivienda
unifamiliar sin LGA, garaje forzado con IRVE, derivaciones con interior que
habilitan Cuadros y Esquema, y el croquis con sus distintas tipologías.

Este plan suma **cuatro proyectos de ejemplo** que se ofrecen al primer
arranque (elegir "cargar ejemplos" o "empezar vacío"), para que la app muestre
su alcance de entrada sin imponer datos al usuario.

## 2. Cómo arranca hoy (estado verificado)

- **Base vacía nunca queda vacía**: `ensureAtLeastOneProject()`
  (`components/use-projects.ts:489-497`) crea en `loadFromStore` (`:500-524`, llamada en `:524`) un
  "Proyecto 1" en blanco (`DEFAULT_PROJECT_NAME` `:52`,
  `createEmptyProjectInputs` `:141-152`), tras `migrateLegacyProject`
  (`lib/projects-migration.ts:54`, llamada en `use-projects.ts:518`).
- **Ejemplo silencioso en la capa de cálculo**: `opensWithExample`
  (`lib/calculator-storage.ts:1083-1086`) = `!restored && !marksClearedProject`;
  `marksClearedProject`/`setClearedProjectMark` (`:1063-1076`) usan la marca de
  localStorage `electrocalc-new-project` (`:22`). `load-calculator.tsx:812-813`
  siembra el ejemplo en memoria cuando la fila activa está vacía y no hay
  marca; el autosave (`scheduleSaveActiveProject` en `:911-916`) termina
  persistiendo ese ejemplo. `reset()` = `seedExampleProject()` (`:363-374`) y
  `clear()` (`:705-730`). El camino sin IndexedDB siembra el ejemplo en `:872`.
- **Sesión**: `useProjects()` (`:338`) con IndexedDB + localStorage;
  `createProject` (`lib/projects-db.ts:...`) fija activo solo si no hay; la UI
  de Proyectos hace `onCreate` + `onSelect` (`components/proyectos-tab.tsx:109-115`).
- **`app_meta`**: hoy guarda `db_version`, `active_project`, `migrated_from_v1`
  (`lib/projects-db.ts:457-465`); `ProjectsDatabase.getMeta/setMeta` existe
  (`:114-115, 558-565`) pero el `ProjectsSession` (`components/use-projects.ts:108-124`)
  **no** lo expone.
- **Fila de proyecto**: `projects(id, name, payload, project_info,
  documentation_snapshot, schema_version, position)` (`lib/projects-db.ts:23-44`);
  `CreateProjectInput extends ProjectContent { name }` (`:109-111`) acepta los
  tres slices; `SaveProjectContent` (`:103-107`). `importDatabase`
  (`use-projects.ts:704-737`) valida con `validateDatabaseFile`, guarda copia de
  un nivel y reemplaza; `exportBytes` (`lib/projects-db.ts:673`).
- **Formato de proyecto exportable**: `readProjectExport`
  (`lib/calculator-storage.ts:758-808`) valida todo-o-nada un JSON
  `{ inputs, projectInfo?, settings? }`; `CalculatorInputs` (`:465-484`):
  obligatorios `housing, locals, garages, elevators, motors, otherLoads, parking,
  irveOption`; opcionales `lighting, installationType, meterCenter,
  documentation, interiorConductor, lga, lgaPowerMode, di, derivations`.
  `ProjectInfo` (`:638-654`): strings, incluido `floors`.
- **Fixture rico existente**: `e2e/fixtures/proyecto-con-cuadros.json` es un
  dump de localStorage (`electrocalc-*`), con 11 viviendas (8 Básica
  5750/90 m² + 3 Elevada 9200/130 m²), 2 locales (50/30 m²), 2 garajes
  (Forzada 12 plazas; Natural 0/0), ascensor + motor, lighting 1500,
  `parking: 30`, `irveOption: 3`, LGA/DI y **16 derivaciones** (solo Vivienda 1
  con `interior` + diferenciales). No trae `projectInfo`.
- **Helpers de ejemplo pinneados**: `lib/load-examples.ts` debe conservar sus
  recuentos (11/2/2/1500 en `tests/load-forecast.test.mjs:67-75`) y exactamente
  **6** `id: createRowId()` (`tests/stable-derivation-ids.test.mjs:776`).
- **Sin onboarding/diálogo de bienvenida**: solo `components/ui/dialog.tsx`
  (patrón en `components/download-dialog.tsx:30-40`); no hay `alert-dialog`.
- **Pines del primer arranque**: `tests/calculator-storage.test.mjs:471-513`
  (marks/opensWithExample), `tests/use-projects.test.mjs:190-250` (blanco
  "Proyecto 1" al arrancar), `:252-288` (borrar último → blanco),
  `tests/import-json-project.test.mjs:285-300,308-355`,
  `e2e/proyectos.spec.ts:49-66` (primer arranque = ejemplo, área 90).

## 3. Cómo cargar los ejemplos: opciones

| Opción | Cómo | A favor | En contra |
|---|---|---|---|
| **1 · `.db` demo en `public/ejemplos/demo.db`** | Script arma el `.db` (sql.js + `lib/projects-db.ts`) desde datos fuente; al elegir se `fetch`, `validateDatabaseFile` y se reemplaza la base (con backup) | Un artefacto; ejercita el camino real de import `.db`; compartible | Binario que mantener/regenerar con cada cambio de esquema; `db_version` futura rechazada; fetch+async en arranque; tests sobre binario |
| **2 · JSON en código (`lib/project-examples.ts`)** | 4 ejemplos tipados `{ name, payload, projectInfo }`; se crean con `createProject` en la base en memoria y se persiste | Revisable en diff, lo chequea `pnpm typecheck`, sin binario ni red, validable con `readProjectExport` en tests, mismo patrón que `load-examples.ts` | No ejercita el import `.db` (ya cubierto por sus tests) |
| **3 · Híbrido (recomendado)** | **JSON como fuente única** para sembrar el primer arranque; **script opcional** que emite `public/ejemplos/demo.db` (generado, gitignored como `public/sql-wasm.wasm`) para compartir/cargar desde Proyectos | Lo mejor de 1 y 2: siembra sin binario y `.db` gratis | Suma un script y un paso `prebuild`/`predev` |

## 4. Decisiones (propuesta a confirmar)

- **D1 · Elección al primer arranque**: mostrar un **diálogo** cuando la base no
  tenga la bandera `examples_offered` **y** no tenga proyectos: «Cargar 4
  proyectos de ejemplo» (primario) y «Empezar vacío». La bandera se persiste en
  `app_meta.examples_offered = '1'` (viaja con la base; no en localStorage).
  Reglas de estado verificadas contra `load-calculator.tsx:812-813` y `:911-916`:
  - **Sin proyecto activo mientras se decide**: con `needsExamplesChoice` no hay
    fila activa; la pantalla de fondo no hidrata ni persiste nada (ni autosave
    ni espejo) hasta que se elige. La hidratación y el efecto de autosave salen
    temprano si `needsExamplesChoice` es true.
  - **Migración legacy**: si `migrateLegacyProject` crea un proyecto (o la base
    ya trae proyectos), `needsExamplesChoice` es false y no hay diálogo.
  - **Importar un `.db` externo** con proyectos: no se muestra (se considera
    ofrecido; si el `.db` trae la bandera, manda la suya).
- **D2 · La siembra no usa red**: el arranque crea los 4 proyectos desde el
  módulo JSON (opción 3). El `.db` es solo para descargar/compartir (E4).
- **D3 · Reemplazar el ejemplo silencioso (con base disponible)**: retirar el
  auto-seed de `opensWithExample` cuando la capa multi-proyecto está activa
  (IndexedDB disponible): decide el diálogo. El botón «Cargar ejemplo» del pie
  de Proyectos sigue existiendo. **Sin IndexedDB (fallback de un solo proyecto
  en localStorage)**: el diálogo **no** aparece y el comportamiento actual se
  mantiene tal cual (`opensWithExample` siembra el ejemplo en memoria,
  `load-calculator.tsx:872`, con sus marcas); no se pierde el arranque de
  ejemplo en ese modo. (Rompe pines del §2 solo en el camino con base; se
  actualizan en E3.)
- **D4 · Ejemplos** (detalle en §5): unifamiliar aislada, edificio con locales y
  garaje forzado, comunidad con garaje + IRVE y nave/local sin viviendas.
- **D5 · E4 opcional**: el `.db` de ejemplos se hace al final, si se confirma.
- **D6 · Cerrar el diálogo sin pulsar (recomendado y adoptado)**: `Escape` y
  clic fuera equivalen a **«Empezar vacío»**: se crea el proyecto blanco y se
  marca `examples_offered = '1'`. Nunca queda un estado sin decisión ni vuelve a
  ofrecerse en cada recarga.
- **D7 · Activo tras sembrar (recomendado y adoptado)**: al elegir «Cargar 4
  proyectos de ejemplo» el proyecto activo es el **#2 «Edificio Colón 24 · 11
  viviendas»**, el más demostrativo (LGA, DI, Cuadros, Esquema y croquis de
  bloque).

## 5. Los cuatro ejemplos

| # | Nombre | Contenido | Qué muestra |
|---|---|---|---|
| 1 | **Vivienda unifamiliar aislada** | 1 vivienda Elevada (p. ej. 9200 W, 130 m²), 2 plantas (`floors: '2'`), `parking: 2`, `irveOption: 3` (mínimo legal 10 %: 1 plaza), sin garajes/locales | Cargas, DI, Administrativos, Proyectos; croquis con tejado a dos aguas |
| 2 | **Edificio Colón 24 · 11 viviendas** | El ejemplo semilla enriquecido: 8 Básica 5750/90 + 3 Elevada 9200/130, 2 locales (50/30 m², Comercial), Garaje 1 Forzada 240 m²/12 plazas, `parking: 30`, `irveOption: 3`, ascensor + motor, lighting 1500, LGA/DI y **derivaciones con `interior` de Vivienda 1** | Todo: LGA, DI, Cuadros, Esquema; croquis bloque con local, parking y fosa |
| 3 | **Comunidad Rambla Nova · garaje + IRVE** | 6 viviendas (Básica), 3 plantas (`floors: '3'`), 2 locales (Comercial), Garaje forzado 24 plazas, `parking: 40`, `irveOption: 2` (con SPL), sin ascensor | Como 2 con más peso de garaje/IRVE; croquis con fosa + poste EV y acento |
| 4 | **Nave industrial Polígon Nord · 6 locales** | 0 viviendas, 6 locales Industria (p. ej. 250 m²) + 1 Comercial, `parking: 8`, `irveOption: 3`, sin garajes | Cargas, Administrativos, Proyectos (sin DI/LGA); croquis sin ventanas de vivienda |

Todos con `ProjectInfo` completo (`companyName`, `titularName`, `workAddress`,
`addressCity`, `addressPostalCode`, `installType`, `floors`). El #2 puede
construirse reutilizando los helpers de `lib/load-examples.ts` **sin
modificarlos** (o clonando su forma en el módulo nuevo) para no tocar sus
pines.

## 6. Arquitectura

```
lib/project-examples.ts          # 4 ejemplos tipados { id/slug, name, payload, projectInfo }
                                 # + exampleProjects() (puro, sin React/Next)
components/examples-choice-dialog.tsx  # diálogo de primer arranque (ui/dialog)
components/use-projects.ts       # needsExamplesChoice, seedExamples(), dismissExamples();
                                 # getMeta/setMeta de app_meta expuestos; no crea blanco si indeciso
components/load-calculator.tsx   # monta el diálogo y conecta seedExamples/dismissExamples;
                                 # quita el auto-seed de opensWithExample en primer arranque
scripts/build-example-db.mjs     # (E4, opcional) emite public/ejemplos/demo.db
```

## 7. Fases

### E0 · Datos de ejemplo (`lib/project-examples.ts`)

Pasos:
1. Tipos `ExampleProject { slug, name, description?, payload: CalculatorInputs,
   projectInfo: ProjectInfo }` y `exampleProjects(): ExampleProject[]` con los
   cuatro del §5.
2. Cada payload debe pasar `readProjectExport(JSON.stringify({ inputs, projectInfo }))`
   (validación real, no un test que replique reglas).
3. Construir los payloads con helpers/factories puros si se reutilizan de
   `lib/load-examples.ts` (sin editarlos) o con formas literales validadas.

Verificación: `node --test tests/project-examples.test.mjs` — 4 ejemplos,
nombres únicos, cada uno válido por `readProjectExport`; Σ `homes` 1 / 11 / 6 /
0; `croquisSpec(croquisInputsFromProject(payload, { total: 0 }, projectInfo))`
da `aislada` / `edificio` / `edificio` / `edificio` (sin ventanas de
vivienda); el #2 trae 16 derivaciones y `interior` en Vivienda 1; `floors` de
cada `projectInfo`.

### E1 · Sesión y bandera (`components/use-projects.ts`, `lib/projects-db.ts`)

Pasos:
1. Exponer en `ProjectsSession` la lectura/escritura de `app_meta` necesaria
   (`getMeta/setMeta` del DB) — sin ampliar la superficie más de lo necesario.
2. Estado `needsExamplesChoice`: sin `examples_offered` y sin proyectos. En
   `loadFromStore`, **no** llamar a `ensureAtLeastOneProject` mientras esté
   indeciso (para que el diálogo pueda decidir).
3. `seedExamples()`: crea las 4 filas con `createProject` (una sola escritura de
   bytes al store al final), activa la **#2 «Edificio Colón 24 · 11 viviendas»**
   (D7) y setea la bandera; `dismissExamples()`: crea el proyecto blanco y
   setea la bandera.
4. Idempotencia: con bandera presente nunca se vuelve a ofrecer; un `.db`
   importado conserva la bandera de su origen (si no la trae y tiene proyectos,
   se considera ofrecido).
5. Mientras `needsExamplesChoice` es true: sin proyecto activo, la hidratación y
   el efecto de autosave (`load-calculator.tsx:812-813`, `:911-916`) no corren
   y **no se persiste nada** (ni fila blanco, ni autosave, ni espejo) hasta la
   elección. Con migración legacy (base con proyectos) o import de `.db` con
   proyectos, `needsExamplesChoice` es false.
6. Camino sin IndexedDB (fallback): `needsExamplesChoice` nunca es true; el
   diálogo no existe y el arranque sigue como hoy (`opensWithExample` +
   `seedExampleProject` en memoria).

Verificación: `node --test tests/use-projects.test.mjs tests/project-lock.test.mjs`
(totales): base vacía → `needsExamplesChoice`; `seedExamples()` → 4 proyectos
persistidos, 1 activo, pasan `listProjects`; `dismissExamples()` → 1 proyecto
vacío; tras reabrir con la bandera no se ofrece; importar un `.db` con
proyectos no ofrece.

### E2 · Diálogo de elección (`components/examples-choice-dialog.tsx`)

Pasos:
1. Usar `components/ui/dialog.tsx` (patrón de `components/download-dialog.tsx`).
   Título «¿Cargar proyectos de ejemplo?» y texto breve: los 4 proyectos
   listados con una línea cada uno; dos botones: «Cargar 4 proyectos de
   ejemplo» (primario) y «Empezar vacío».
2. Accesibilidad: título/descripción del diálogo (`DialogTitle`/`DialogDescription`),
   foco inicial en el primario; `Escape` y clic fuera equivalen a «Empezar
   vacío» (D6) — misma acción que el botón, con su bandera.
3. Montaje en `components/load-calculator.tsx` cuando `needsExamplesChoice`.

Verificación: pines de copy/estructura en `tests/examples-choice-dialog.test.mjs`
o `tests/proyectos-tab.test.mjs`; `pnpm test` + `pnpm typecheck`.

### E3 · Reconciliar el primer arranque

Pasos:
1. Retirar el auto-seed silencioso de `opensWithExample` en el primer arranque
   **cuando la capa multi-proyecto está activa** (deja de sembrar en
   `load-calculator.tsx:812-813`; el botón «Cargar ejemplo» que llama `reset()`
   y las marcas siguen). En el camino fallback sin IndexedDB (`:872`) el
   auto-seed se mantiene (D3).
2. Actualizar los pines rotos por diseño: `tests/calculator-storage.test.mjs`
   (:471-513 si corresponde), `tests/use-projects.test.mjs` (blanco al
   arrancar), `tests/import-json-project.test.mjs` (:285-300, :308-355) y
   `e2e/proyectos.spec.ts` (:49-66).
3. Actualizar `/ayuda` (`components/help-doc.tsx`, `lib/help-sections.ts`) y
   `README.md`/`PRODUCT.md` si describen el arranque con ejemplo.

Verificación: `pnpm test` + `pnpm typecheck` + e2e (navegador limpio: aparece el
diálogo; «Empezar vacío» → proyecto vacío; «Cargar ejemplos» → 4 proyectos con
sello de croquis en la pestaña Proyectos).

### E4 · Opcional: `.db` de ejemplos

Pasos:
1. `scripts/build-example-db.mjs`: usa `lib/project-examples.ts` + SQLite
   (`sql.js` en Node vía `lib/projects-db.ts` o API del módulo) para escribir
   `public/ejemplos/demo.db` con las 4 filas y `app_meta.examples_offered = '1'`;
   planificarlo en `prebuild`/`predev` (o commitearlo si se prefiere).
2. `.gitignore` acorde si es generado; un botón/enlace «Descargar ejemplos
   (.db)» o la mención en `/ayuda`.

Verificación: test que abre el `.db` con `openDatabase(bytes, locateWasm)` en
Node y verifica 4 proyectos; `validateDatabaseFile` OK; `pnpm build` OK.

### E5 · Cierre

Docs (`/ayuda` «Proyectos de ejemplo»), README, `odd/tasks/<feature>.md`
actualizado, `graphify update .`, e2e completo y verificación final
(`pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm e2e`).

## 8. Consideraciones

- **Datos del usuario**: la siembra crea filas nuevas y se persiste una sola
  vez; nunca borra una base existente. El camino `.db` (E4) usa el mismo
  mecanismo validado de `importDatabase` (con backup de un nivel) si se carga
  desde la app.
- **Pines que se rompen por diseño**: el primer arranque cambia de "ejemplo
  silencioso" a "diálogo"; hay que actualizar los pines del §2/E3 en el mismo
  commit que el cambio, no debilitarlos.
- **`lib/load-examples.ts` es intocable en su forma** (recuentos pinneados);
  los ejemplos nuevos no deben depender de modificarlo.
- **Sin red en el arranque** (D2): los ejemplos se crean desde código; el `.db`
  es solo para compartir.
- **Accesibilidad y teclado** del diálogo (foco, Escape —equivale a «Empezar
  vacío» (D6)—, orden de tabulación).
- **Sin proyecto activo mientras se decide**: el fondo puede mostrar el armazón
  de la app, pero la hidratación y el autosave no deben escribir nada hasta la
  elección (evita persistir un blanco y que el diálogo reaparezca).
- **Fallback sin IndexedDB**: el modo de un solo proyecto no muestra el diálogo
  ni cambia su arranque (D3).
- **Bases importadas**: una `.db` externa sin bandera y con proyectos no vuelve
  a ofrecer ejemplos (se asume "ofrecido").
- **Tokens/estilo**: el diálogo usa los tokens semánticos del sistema
  (`design/system.md`), sin colores crudos.

## 9. STOP conditions

- El drift check falla → STOP.
- `pnpm typecheck` o `pnpm test` rojos en una fase → STOP y reportar (no
  debilitar pines).
- Se descubre que los pines del primer arranque exigen un comportamiento
  incompatible con D1–D3 (p. ej. no se pueden actualizar sin romper otra regla)
  → STOP y consultar.
- El `.db` de E4 necesita un `db_version` nuevo o tocar `validateDatabaseFile`
  → STOP y consultar.

## 10. Cómo ejecutar

| Propósito | Comando | Éxito |
|---|---|---|
| Instalar | `pnpm install` | exit 0 |
| Typecheck (gate real) | `pnpm typecheck` | exit 0 |
| Suite completa | `pnpm test` | todas pasan |
| Una suite | `node --test tests/<archivo>.test.mjs` | todas pasan |
| E2E | `pnpm e2e` | todas pasan |
| Build de Next | `pnpm build` | exit 0 |
