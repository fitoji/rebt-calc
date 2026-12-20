# Plan 010: SQLite en el navegador para cargar distintos proyectos y trabajar con ellos

> **Executor instructions**: leé el plan completo antes de tocar nada. Cada fase
> (F0–F6) se cierra con su verificación al verde antes de pasar a la siguiente.
> Si aparece alguna de las "STOP conditions", parar y reportar — no improvisar.
> Antes de la primera escritura de código, crear el documento
> `odd/tasks/<feature>.md` con las tareas y los commits por unidad de trabajo
> (ODD), y recién después empezar F0.
> Al terminar, actualizar la fila de este plan en `advisor-plans/README.md`.

> **Drift check (correr primero)**:
> ```
> git rev-parse --short HEAD          # esperado: 2f40ced
> git status --short -- lib/calculator-storage.ts components/use-project-persistence.ts components/load-calculator.tsx next.config.mjs package.json pnpm-workspace.yaml   # esperado: vacío
> git diff --stat 2f40ced -- lib/calculator-storage.ts components/use-project-persistence.ts components/load-calculator.tsx next.config.mjs package.json pnpm-workspace.yaml
> ```
> Baseline: rama `feat/sqlite-browser-multi-proyecto`, HEAD `2f40ced`, árbol
> limpio. El plan se escribió después de commitear el WIP que estaba suelto en
> `feat/per-tab-primary-color` (`c28856c`, `3d41746`, `0489457`), así que §3 ya
> no describe un árbol sucio. Si HEAD ≠ `2f40ced`, si `git status` no está
> vacío, o si el `diff --stat` tiene líneas → leer el diff y STOP si cambia
> alguna de las líneas citadas en §3.

## Status

- **Priority**: P1
- **Effort**: L (7 fases; ~600–900 líneas es una estimación sin medir)
- **Risk**: item 1 (migración de los datos guardados del usuario), item 3
  (`calculator-storage.ts` y `use-project-persistence.ts` los usa toda la app) e
  item 5 (agrega dependencia `sql.js`, un paso `postinstall` y un prefijo en
  `dev`/`build`)
- **Depends on**: —
- **Category**: feature
- **Branch**: `feat/sqlite-browser-multi-proyecto`
- **Planned at**: commit `2f40ced`, 2026-12-20

## 1. Por qué importa

Hoy electro-cálculos guarda **un solo proyecto**: un snapshot JSON versionado en
`localStorage`, con autosave. Para trabajar dos instalaciones distintas hay que
exportar el JSON, borrar todo y empezar de cero. Este plan agrega una lista de
proyectos —crear, renombrar, duplicar, eliminar, cambiar el activo, importar y
exportar— apoyada en SQLite corrido en el navegador (sql.js), con la base
persistida en IndexedDB para que sobreviva recargas.

La referencia directa es `calculadora-superavit/form-react-hook-zod`
(`~/DEV SSD/NUEVA GENERACION/calculadora-superavit/form-react-hook-zod`), que
ya resuelve el "SQLite en browser" con sql.js. **Ese proyecto tiene un agujero
que no hay que copiar**: ver §2.2.

## 2. Cómo lo hace el proyecto de referencia

### 2.1 Piezas

- **Dependencia**: `sql.js@1.17.0` (`dist/sql-wasm.wasm` = 688 KB) +
  `@types/sql.js`.
- **WASM propio**: `scripts/sync-sqljs-wasm.mjs:9-22` copia
  `node_modules/sql.js/dist/sql-wasm.wasm` → `public/sql-wasm.wasm`. Se dispara
  en `postinstall` y como prefijo de `dev`/`build`. Nada de CDN.
- **Carga**: `src/lib/sqlite-browser-nutrition-menus.ts:98-136` — singleton de
  clase. Busca el wasm en Cache API (`sqljs-cache`), fallback `fetch`, y llama
  `initSqlJs({ wasmBinary, locateFile: () => '/sql-wasm.wasm' })`. Guarda
  `isReady`.
- **Esquema**: `createTables()` (`:156`) corre DDL idempotente con las tablas del
  dominio + índices. Se puede llamar sobre una base recién creada o sobre una
  importada para completar lo que falte (`:324`).
- **Síncrono después de listo**: solo `initialize()` y
  `loadDatabaseFromFile()` son `async`; el resto son queries síncronas sobre
  `this.db`, llamadas desde `useEffect` + `useState` en
  `src/app/components/multiple/Form.tsx:217,266-268`.
- **Import de `.db`**: `loadDatabaseFromFile()` (`:293`) valida header con
  `isSqliteFileHeader`, corre `PRAGMA integrity_check` (`:312-314`), exige las
  tablas esperadas y recién ahí reemplaza `this.db` (guardando una copia previa
  de un nivel para `restorePreviousDatabase`).
- **Bundler**: `next.config.ts:10-19` → `turbopack.resolveAlias` mapea `fs` y
  `path` a `emptyFs.js` / `emptyPath.js` (sql.js los referencia aunque no los use
  en browser).
- **Gate de pnpm**: `pnpm-workspace.yaml` → `minimumReleaseAgeExclude:
  [sql.js@1.17.0]`.
- **Tests**: ninguno ejecuta sql.js. Solo `src/lib/nutrition.test.ts`, sobre
  fórmulas puras y `isSqliteFileHeader` con `Uint8Array` fabricado a mano.

### 2.2 La trampa: la base de referencia NO persiste

En `form-react-hook-zod` la base vive **solo en memoria**. No hay IndexedDB, ni
OPFS, ni localStorage con el contenido. La única durabilidad es manual:
`downloadDatabase()` hace `db.export()` → Blob descargable (`:1041`) y el usuario
vuelve a subir el `.db` a mano con el botón de importar.

Copiar ese patrón tal cual sería una **regresión** frente a lo que ya tenemos
(autosave en cada cambio). Por eso F1 y F5 de este plan agregan la capa que la
referencia no tiene: persistir el binario de la base en IndexedDB.

## 3. Estado actual de electro-cálculos

- App cliente pura: sin `app/api/` ni `pages/` → SQLite tiene que ser en browser
  sí o sí.
- `lib/calculator-storage.ts:15` `CALCULATOR_SNAPSHOT_VERSION = 6`.
- `lib/calculator-storage.ts:17` `electrocalc-inputs:v1` → snapshot
  `{ version, ...normalizeUnitNames(inputs) }` (`:865`).
- `lib/calculator-storage.ts:485` `StorageLike` inyectado: **el medio de guardado
  ya está desacoplado**, lo que permite introducir la capa de proyectos sin
  reescribir el modelo.
- `lib/calculator-storage.ts:505` `loadCalculatorInputs`, `:840`
  `saveCalculatorInputs` (devuelve `SaveResult`, detecta quota),
  `:755` `readProjectExport` (validación todo-o-nada del JSON importado),
  `:1045` `clearProjectData`, `:1001/:1035` snapshot de documentación.
- `components/use-project-persistence.ts:169` `useProjectAutosave` (guarda en
  cada cambio) y `:112` `useProjectPersistence` (preferencias, `SETTINGS_STORAGE_KEY`,
  `PROJECT_INFO_STORAGE_KEY`).
- **Tres claves de alcance proyecto**, que `clearProjectData`
  (`lib/calculator-storage.ts:1045`) borra juntas: `electrocalc-inputs:v1`
  (entradas), `electrocalc-project-info` (membrete,
  `components/use-project-persistence.ts:130-137`) y
  `electrocalc-documentation-snapshot:v1` (instantánea derivada de la previsión
  que consume `/requisitos`, `lib/calculator-storage.ts:898`). Las tres tienen
  que viajar con el proyecto: ver §4.1, §4.3 y F2. Globales, y por lo tanto fuera
  del proyecto: `electrocalc-settings`, el orden de pestañas y el tema.
- `components/load-calculator.tsx`: 41 `useState`; restore en un `useEffect` y
  export/import JSON en `:892-910` / `:788-800`.
- **No existe la noción de múltiples proyectos**: no hay lista, guardar como,
  renombrar, duplicar ni cambiar entre casos.
- Tests: `pnpm test` = `node --test "tests/*.test.mjs"` con Node ≥22.18
  (stripping nativo de TS). Importan `lib/*.ts` directo — **sin bundler** — y
  hay suites *source-pin* (≈860 tests, 862/862 en `advisor-plans/README.md`).
- `pnpm build` **no typechequea**; el gate es `pnpm typecheck`.
- `pnpm-workspace.yaml` ya tiene `minimumReleaseAgeExclude` (hoy solo
  `@next/*`, `next`, los `@ui-sdk/*`) → sumar `sql.js@1.17.0` es inocuo; si hace
  falta o no, ver §6.
- `next.config.mjs:30-36` no tiene ninguna config de wasm/turbopack.
- `e2e/` usa Playwright (`pnpm e2e`).

## 4. Decisión de arquitectura

### 4.1 Recomendado: sql.js en el cliente + el binario de la base en IndexedDB

1. La base SQLite vive en memoria (sql.js, igual que la referencia).
2. **Persistencia real**: un registro en IndexedDB guarda el `Uint8Array`
   completo de `db.export()`. Escritura *debounced* (~500 ms tras el último
   cambio) y *flush* en `visibilitychange`/`pagehide`.
3. El contenido de cada proyecto son **los tres slices de alcance proyecto
   actuales, intactos**: el snapshot `CalculatorInputs` (`payload`), el membrete
   (`project_info`) y la instantánea de documentación (`documentation_snapshot`),
   los tres como JSON en la fila. No se normaliza el modelo de cálculo a tablas:
   son ~30 campos con derivaciones anidadas y dos representaciones obligarían a
   migrar todo. Ganamos multi-proyecto, listado/búsqueda por nombre y fecha, y
   export `.db` interoperable, sin tocar el modelo.
4. Se reutiliza `migrateProjectInputs` / `readProjectExport` /
   `validatePersistedCalculatorInputs` para validar el payload. El
   `schema_version` de la fila es el `CALCULATOR_SNAPSHOT_VERSION`.

### 4.2 Alternativas evaluadas

| Alternativa | A favor | En contra | Veredicto |
|---|---|---|---|
| **IndexedDB puro** (sin SQL) | 0 KB de wasm, más simple, transaccional | Sin export `.db`, sin consultas SQL, un esquema propio que mantener | Descartada por D2 (se quiere `.db` como archivo de intercambio) |
| **`@sqlite.org/sqlite-wasm` + OPFS** | Persistencia nativa real sin `export()` manual | Exige worker + headers de aislamiento; más superficie de fallos | Upgrade futuro, no ahora |
| **localStorage con N claves** | Cero dependencias | Límite ~5 MB, síncrono, sin archivo `.db` | Descartada: es el problema actual |
| **Copiar la referencia tal cual** | — | No persiste (ver §2.2) | Descartada |

### 4.3 Esquema

```sql
CREATE TABLE IF NOT EXISTS projects (
  id                     TEXT PRIMARY KEY,
  name                   TEXT NOT NULL,
  created_at             INTEGER NOT NULL,
  updated_at             INTEGER NOT NULL,
  schema_version         INTEGER NOT NULL,
  payload                TEXT NOT NULL,   -- JSON del snapshot CalculatorInputs
  project_info           TEXT,            -- JSON de electrocalc-project-info
  documentation_snapshot TEXT,            -- JSON de electrocalc-documentation-snapshot:v1
  position               INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS app_meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
-- app_meta: 'db_version', 'active_project', 'migrated_from_v1'
```

Las dos columnas nuevas existen porque hoy el membrete y la instantánea de
documentación viven en claves globales: si se quedan ahí, al cambiar de proyecto
se mezcla el membrete de uno con las entradas de otro (ver §3).

## 5. Fases

### F0 · Instalación y WASM servido propio

Pasos:
1. `pnpm add sql.js@1.17.0` y `pnpm add -D @types/sql.js`; agregar
   `sql.js@1.17.0` a `minimumReleaseAgeExclude` en `pnpm-workspace.yaml`.
2. Crear `scripts/sync-sqljs-wasm.mjs` (copiar el de la referencia, con mensaje
   en español) y engancharlo en `package.json`: `dev`/`build` con prefijo
   `pnpm sync:sqljs`, más `postinstall`.
3. `next.config.mjs`: `turbopack.resolveAlias` de `fs` y `path` a stubs vacíos.
   **No copiar los nombres de la referencia**: allá son `emptyFs.js` /
   `emptyPath.js` con `module.exports = {}` porque ese repo es CommonJS (sin
   `"type"` en su `package.json`); este es `"type": "module"`, así que un `.js`
   con `module.exports` rompe. Usar `emptyFs.cjs` / `emptyPath.cjs`. Además, no
   está verificado que los alias hagan falta: probar sin ellos y agregarlos solo
   si el build falla.
4. `.gitignore`: agregar `public/sql-wasm.wasm` (es generado).

Verificación: `pnpm install` exit 0; `pnpm dev` levanta y
`curl -I http://localhost:3000/sql-wasm.wasm` responde 200 (el 3000 es el default
de `next dev`; Playwright usa 3100, `playwright.config.ts:21,27`). Sumar un
preview de Vercel: si el install de Vercel no corre `postinstall`, el wasm no se
copia y `pnpm build` falla en el paso `sync:sqljs` — falla ruidosa, no producción
rota, pero hay que verlo una vez.

### F1 · Capa DB headless y testeable

Pasos:
1. `lib/projects-db.ts`: módulo puro (sin JSX, sin imports de Next, con
   extensiones explícitas en los imports) con `openDatabase(bytes?: Uint8Array,
   locateWasm: () => string)` — el cargador del wasm **entra por parámetro**
   (browser: `/sql-wasm.wasm`; test Node:
   `node_modules/sql.js/dist/sql-wasm.wasm`) — DDL de §4.3 y CRUD:
   `listProjects`, `getProject`, `createProject`, `renameProject`,
   `duplicateProject`, `deleteProject`, `setActiveProject`, `exportBytes`.
   Cada escritura de proyecto toca `payload`, `project_info` y
   `documentation_snapshot` juntas, en una transacción.
   Verificar de paso el efecto de `db.export()` sobre statements preparados:
   si los libera, el código tiene que volver a prepararlos después de exportar.
2. Persistencia detrás de una interfaz inyectable `ProjectStore`
   (`loadBytes(): Promise<Uint8Array | null>`, `saveBytes(b: Uint8Array):
   Promise<void>`) con implementación IndexedDB para browser y una en memoria
   para tests — el mismo patrón que `StorageLike`.
3. Validación de archivo importado: header SQLite, `PRAGMA integrity_check`,
   presencia de `projects`/`app_meta` (equivalente a
   `isSqliteFileHeader` + `:312` de la referencia).

Verificación: `node --test tests/projects-db.test.mjs` — el test debe cargar
`sql.js` real con el wasm desde `node_modules` (`initSqlJs({ locateFile: () =>
'node_modules/sql.js/dist/sql-wasm.wasm' })`) y cubrir: crear/listar/renombrar/
duplicar/borrar, round-trip de `exportBytes` → `openDatabase` con los tres
slices intactos, y que un archivo inválido se rechaza sin tocar los datos
existentes.

### F2 · Migración del proyecto único actual

Pasos:
1. One-shot: si `app_meta.migrated_from_v1` no está **y la DB no tiene
   proyectos**, leer **las tres** claves de alcance proyecto
   —`electrocalc-inputs:v1` con `loadCalculatorInputs`,
   `electrocalc-project-info` y `electrocalc-documentation-snapshot:v1` con
   `loadDocumentationSnapshot`— y, si las entradas son válidas, crear un proyecto
   "Proyecto 1" con los tres slices y marcar la bandera. Si ya hay proyectos, no
   migrar: solo marcar la bandera.
2. **No borrar ninguna de las tres claves de localStorage** hasta que F5 esté
   verde.
3. Entradas inválidas o ausentes → no crear nada y marcar la bandera igual (para
   no reintentar en cada arranque).
4. En el camino de *fallback* (sin IndexedDB, F5.2) no hay `app_meta` donde
   persistir la bandera: ahí la migración se resuelve por la ausencia de clave
   (si ya está en localStorage, el proyecto es el que hay) y no se toca nada.

Verificación: test de migración (snapshot v6 → proyecto creado; snapshot
corrupto → 0 proyectos, sin excepción).

### F3 · Estado y UI de proyectos

Pasos:
1. Hook `useProjects` (lista, activo, acciones) sobre `projects-db` + `ProjectStore`.
2. Selector/lista de proyectos en el header: crear, renombrar, duplicar,
   eliminar (con confirmación), cambiar activo.
3. **Eliminar un proyecto no puede llamar a `clearProjectData`**
   (`lib/calculator-storage.ts:1045`): esa función borra las tres claves globales,
   es decir el proyecto activo. El borrado pasa por `deleteProject` en la DB;
   `clearProjectData` queda solo para "vaciar el proyecto actual".
   Si se borra el **proyecto activo**, el activo pasa al siguiente por `position`
   (o al anterior si era el último de la lista); si se borra el último proyecto
   que queda, la app arranca con un proyecto nuevo vacío (como el "abrir con
   ejemplo" de hoy) — nunca con la lista vacía.
4. Cambiar de proyecto activo remonta el calculator con el snapshot elegido
   (respetar el `loaded` flag previo a persistir, por StrictMode).
5. `components/load-calculator.tsx` toma el payload del proyecto activo en lugar
   de `localStorage` cuando la capa nueva está disponible.
6. **Lock entre pestañas (D3)**: al arrancar, pedir
   `navigator.locks.request('electrocalc-db', { mode: 'exclusive' })`. La pestaña
   dueña del lock escribe; la que no lo consigue arranca en **solo lectura** con
   banner y botón **Tomar control** (pide a la dueña que suelte y toma el lock).
   Sin `navigator.locks` → aviso con BroadcastChannel y última-escritura-gana
   documentado.

Verificación: `pnpm test` + `pnpm typecheck`; e2e Playwright: crear dos
proyectos con valores distintos, alternar y ver que cada uno conserva lo suyo
—entradas, membrete e instantánea de documentación—; abrir una segunda pestaña y
ver el banner de solo lectura, y que "Tomar control" le pasa la escritura.

### F4 · Import/export de archivos

Pasos:
1. Export `.db`: `db.export()` → Blob descarga (nombre `electrocalc-<proyecto>.db`).
2. Import `.db`: validar (F1.3) antes de reemplazar; conservar el `.db` anterior
   como copia de un nivel para poder volver.
3. Mantener el export/import `.json` actual tal cual.

Verificación: tests de round-trip `.db` y de rechazo de archivos inválidos
(datos y contadores intactos tras el rechazo).

### F5 · Autosave a la DB

Pasos:
1. Reemplazar la escritura síncrona a localStorage de `useProjectAutosave` por
   escritura debounced a la DB + `saveBytes`, con flush en
   `visibilitychange`/`pagehide`. **Ojo**: las escrituras a IndexedDB son
   asíncronas y el navegador no garantiza que terminen al descargar la página;
   mientras F5 no esté cerrada, mantener un espejo síncrono del proyecto activo
   en localStorage, o declarar el riesgo de pérdida como aceptado.
2. Conservar el contrato de `SaveStatus` (estado y mensaje de fallo, p. ej.
   cuota): con escritura asíncrona hay que adaptar qué se reporta y cuándo.
3. Dejar el camino localStorage como *fallback* si IndexedDB no está disponible
   (modo privado / cuota).
4. El autosave sólo corre en la pestaña que tiene el lock (F3.6); en la de solo
   lectura no se programa ningún guardado.

Verificación: e2e — recargar la página y ver el proyecto intacto; dos proyectos
no se pisan; `pnpm test` + `pnpm typecheck` + `pnpm build`.

### F6 · Docs y e2e de cierre

Pasos:
1. Sección en `/ayuda` ("Tus proyectos") y, si aplica, actualizar
   `README.md`/`PRODUCT.md`.
2. Playwright: multi-proyecto, persistencia tras recarga, import/export `.db`.

Verificación: `pnpm test` + `pnpm typecheck` + `pnpm e2e`.

## 6. Consideraciones transversales

- **WASM y bundler**: served desde `public/`, sin reglas de wasm en el bundler.
  La referencia tiene los alias de `fs`/`path` en `turbopack.resolveAlias`, pero
  **no está verificado que sean necesarios**: probar sin ellos y agregarlos (como
  `.cjs`, ver F0.3) solo si el build falla.
- **Gate de pnpm**: la referencia excluye `sql.js@1.17.0` de la ventana de
  release-age. **Verificado en este entorno**: `pnpm config get
  minimumReleaseAge` devuelve `undefined` (no hay `minimumReleaseAge` en el
  workspace ni `.npmrc`), así que hoy no hay ventana activa; agregar la exclusión
  a `pnpm-workspace.yaml` es inocuo y cubre el caso de que se configure después.
- **StrictMode**: el doble montaje obliga a un `loaded` flag antes de persistir
  (ya es una regla conocida del repo, ver `use-project-persistence`).
- **Suites source-pin**: hay ~800 asserts sobre el markup/código. Tocar
  `load-calculator.tsx` y los paneles puede romper pines; hay que actualizarlos
  junto con el cambio, no después.
- **Gate real**: `pnpm build` no typechequea → correr `pnpm typecheck` antes de
  cerrar cada fase. `pnpm build` además reescribe `next-env.d.ts`
  (`.next/dev/types` → `.next/types`): revertirlo para no ensuciar el diff.
- **Tests en Node**: `pnpm test` corre `node --test` con stripping nativo de TS,
  sin bundler. La capa DB tiene que ser TS "pelado": sin JSX, sin `enum`/
  `namespace`, sin imports de Next, y con **extensiones explícitas en los
  imports** (`'./projects-db.ts'`), como ya hace `lib/calculator-storage.ts`:
  Node resuelve ESM por especificador completo. Por eso sql.js se carga desde
  `node_modules/sql.js/dist/sql-wasm.wasm` en el test (en browser se sirve de
  `public/`).
- **Qué es del proyecto y qué es global**: solo las tres claves de §3 viajan con
  el proyecto. `electrocalc-settings`, el orden de pestañas y el tema son
  preferencias globales y siguen en localStorage; si se mezclan, cambiar de
  proyecto arrastra preferencias de otro.
- **Costo de `db.export()`**: exportar el binario en cada cambio sería caro. Se
  escribe debounced y el payload es chico (el snapshot JSON); las consultas van
  por SQL, no por re-export.
- **Multi-pestaña**: dos pestañas abiertas sobre el mismo IndexedDB pisan el
  binario (último gana). **Decidido (D3): lock exclusivo con Web Locks.** La
  pestaña que obtiene `navigator.locks.request('electrocalc-db', { mode:
  'exclusive' })` escribe; la otra entra en **solo lectura** con un banner
  ("El proyecto está abierto en otra pestaña") y un botón **Tomar control** que
  le pide a la pestaña dueña que suelte el lock y lo toma la nueva. Si
  `navigator.locks` no existe, degradar a aviso con BroadcastChannel y aceptar
  última-escritura-gana (documentarlo).
- **Privacidad**: todo queda local (IndexedDB); la app sigue sin backend, no se
  sube nada a ningún servidor.
- **Versionado**: `app_meta.db_version` para el esquema SQL y `schema_version` en
  la fila para el payload (`CALCULATOR_SNAPSHOT_VERSION`). Un `.db` importado de
  una versión futura se rechaza, no se "adapta".

## 7. STOP conditions

- El drift check falla (HEAD ≠ `2f40ced`, árbol sucio en las rutas vigiladas, o
  el `diff --stat` no está vacío y cambia una línea citada) → STOP.
- La rama actual no es `feat/sqlite-browser-multi-proyecto` → STOP.
- `pnpm typecheck` o `pnpm test` rojos en una fase → STOP y reportar (no
  debilitar asserts).
- IndexedDB no disponible en el navegador de prueba → aplicar el fallback de
  F5.2 y reportarlo, no forzar.
- Un `.db` importado con `schema_version` mayor al actual → rechazar y avisar.

## 8. Decisiones cerradas

Las cuatro decisiones (D1–D4) quedaron cerradas el 2026-12-20; ninguna bloquea
F0. Quedan registradas acá para que los ejecutores no las reabran.

- **D1 · Payload JSON en columna vs. tablas normalizadas** — **DECIDIDO
  (2026-12-20): JSON en columna.** Una fila = un proyecto, con `payload`,
  `project_info` y `documentation_snapshot` como JSON; se reutilizan
  `readProjectExport` / `migrateProjectInputs` sin reescribir el modelo de
  cálculo. Normalizar queda descartado.
- **D2 · ¿Se necesita `.db` como archivo de intercambio** entre máquinas/personas?
  — **DECIDIDO (2026-12-20): sí.** F4 es prioritario, el export/import `.db`
  entra en el alcance y el formato pasa a ser contrato: se versiona en
  `app_meta.db_version` y un `.db` de versión futura se rechaza. Se mantiene el
  `.json` actual como alternativa. La opción de IndexedDB puro queda descartada
  (ver §4.2).
- **D3 · Multi-pestaña** — **DECIDIDO (2026-12-20): lock exclusivo con Web
  Locks.** Una pestaña escribe (`navigator.locks` sobre `electrocalc-db`), la
  otra abre en solo lectura con banner y botón "Tomar control"; fallback a aviso
  con BroadcastChannel si no hay Web Locks. Implementación en F3.6 y F5.4.
- **D4 · Instantánea de documentación** — **DECIDIDO (2026-12-20): guardarla
  en la fila** (`documentation_snapshot`), escrita junto con `payload` en el
  mismo save, tal cual la arma hoy `useProjectAutosave`. `/requisitos` la lee del
  espejo del proyecto activo o de la base (lectura async). Recalcularla al cargar
  o eliminarla queda descartado.

## 9. Cómo ejecutar

| Propósito | Comando | Éxito |
|---|---|---|
| Instalar | `pnpm install` | exit 0 |
| Typecheck (gate real) | `pnpm typecheck` | exit 0, sin errores |
| Suite completa | `pnpm test` | todas pasan |
| Una suite | `node --test tests/<archivo>.test.mjs` | todas pasan |
| E2E | `pnpm e2e` | todas pasan |
| Build de Next | `pnpm build` | exit 0 |
