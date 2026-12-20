# SQLite en el navegador para varios proyectos

Plan: `advisor-plans/010-sqlite-browser-multi-proyecto.md` (commit `dcac8d8`) · Rama: `feat/sqlite-browser-multi-proyecto` · Baseline: `2f40ced` · Runner: `pnpm test` + `pnpm typecheck` (build no type-check) · Delivery: work-unit commits on the feature branch

## Specs

S1. Solicitud original (verbatim): «revisa este proyecto:'/Volumes/SSD Samsung MAC/DEV SSD/NUEVA GENERACION/calculadora-superavit/form-react-hook-zod' como utiliza la db de sqlite browser y arma un plan para implementarlo en nuestra app, de manera que podamos cargar diferentes proyectos y trabajar con ellos». Aceptación: el plan `advisor-plans/010-sqlite-browser-multi-proyecto.md` ejecutado F0–F6; lista de proyectos (crear, renombrar, duplicar, eliminar, cambiar activo), cada uno con sus entradas, membrete e instantánea de documentación; persistido en el navegador (IndexedDB).

S2. D1, elección del usuario (verbatim): «JSON en una columna (recomendado)». Aceptación: una fila de `projects` = un proyecto, con `payload`, `project_info` y `documentation_snapshot` como JSON; se reutilizan `readProjectExport` / `migrateProjectInputs` / `validatePersistedCalculatorInputs`; sin tablas normalizadas.

S3. D2, elección del usuario (verbatim): «Sí, .db como archivo (recomendado)». Aceptación: export `.db` (`db.export()` → descarga) e import `.db` validado (header SQLite, `PRAGMA integrity_check`, tablas `projects`/`app_meta`), formato versionado en `app_meta.db_version`, un `.db` de versión futura se rechaza; el export/import `.json` actual se mantiene.

S4. D3, elección del usuario (verbatim): «vamos con lock exclusivo». Aceptación: `navigator.locks.request('electrocalc-db', { mode: 'exclusive' })`; la pestaña sin lock arranca en solo lectura con banner y botón «Tomar control»; fallback a aviso con BroadcastChannel si no hay Web Locks.

S5. D4, elección del usuario (verbatim): «guardalo en la fila». Aceptación: `documentation_snapshot` se guarda en la fila del proyecto, escrita junto con `payload` en el mismo save (como la arma `useProjectAutosave`); `/requisitos` la lee del espejo del proyecto activo o de la base (async).

S6. Usuario (verbatim): «commit y arranca con el plan». Aceptación: ejecutar las fases del plan con sus verificaciones al verde y commits por unidad de trabajo en la rama `feat/sqlite-browser-multi-proyecto`; no publicar (push/PR) sin pedido explícito.

## Tasks

- T1 — S1,S6 — inline — done (`37c9d4e`) — F0: `sql.js@1.17.0` + `@types/sql.js`, `scripts/sync-sqljs-wasm.mjs`, `sync:sqljs` en `dev`/`build` + `postinstall`, `.gitignore`; verificación: `pnpm install` exit 0, wasm 200 `application/wasm` 688280 B, `pnpm typecheck` exit 0, `pnpm test` 1250/1250.
- T2 — S1,S2,S5 — inline — done (`1dd51b6`) — F1: `lib/projects-db.ts` (DDL §4.3, CRUD, `saveProject`, `validateDatabaseFile`), `lib/project-store.ts` (`ProjectStore` + memoria + IndexedDB), `tests/projects-db.test.mjs` (7 tests). `node --test tests/projects-db.test.mjs` 7/7, `pnpm test` 1257/1257, `pnpm typecheck` exit 0. Hallazgo: `db.export()` **no** libera statements preparados, pero tira error si hay una transacción de escritura abierta → los helpers preparan/liberan por consulta y nunca se exporta dentro de una transacción.
- T3 — S1,S5 — inline — pending — F2: migración one-shot de las tres claves de localStorage a "Proyecto 1".
- T4 — S1,S4 — inline — done (`d8d8930`, `c1c1912`, `6900464`) — F3a: `lib/project-lock.ts` (Web Locks `electrocalc-db` exclusivo, estado de solo lectura, traspaso con «Tomar control» por BroadcastChannel, aviso de fallback) y `components/use-projects.ts` (`createProjectsSession` + `useProjects`: abre la DB con `ProjectStore`, corre la migración, acciones persistidas por bytes exportados, mínimo de un proyecto, guarda de solo lectura, estado de fallback sin IndexedDB). Tests: `tests/project-lock.test.mjs` 5/5, `tests/use-projects.test.mjs` 5/5, suite 1273/1273, typecheck exit 0. Fix `6900464`: la sesión se crea en un `useState` perezoso (react-doctor `no-ref-current-in-render`).
- T5 — S1,S4,S5 — inline — pending — F3b: `components/project-switcher.tsx` en el header (crear, renombrar, duplicar, eliminar con confirmación, cambiar activo), banner de solo lectura + botón «Tomar control», integración en `components/load-calculator.tsx` (payload del proyecto activo, instantánea en la fila) y actualización de pines source-pin.
- T6 — S3 — inline — pending — F4: export/import `.db` validado.
- T7 — S1,S4,S5 — inline — pending — F5: autosave a la DB con debounce + espejo síncrono + fallback localStorage + solo escribe la pestaña con lock.
- T8 — S1,S6 — inline — pending — F6: `/ayuda` ("Tus proyectos"), e2e Playwright de cierre y verificación final.

## Log

L1 (verbatim): «revisa este proyecto:'/Volumes/SSD Samsung MAC/DEV SSD/NUEVA GENERACION/calculadora-superavit/form-react-hook-zod' como utiliza la db de sqlite browser y arma un plan para implementarlo en nuestra app, de manera que podamos cargar diferentes proyectos y trabajar con ellos»

- 2026-12-20 — Análisis del proyecto de referencia (`form-react-hook-zod`): sql.js@1.17.0 con el wasm copiado a `public/` por `scripts/sync-sqljs-wasm.mjs`; la base es **solo en memoria** y la durabilidad es manual (exportar/subir `.db`). No se copia ese patrón: se agrega persistencia en IndexedDB. Plan escrito en `advisor-plans/010-sqlite-browser-multi-proyecto.md`; fila añadida al índice `advisor-plans/README.md`.
- 2026-12-20 — Correcciones de revisión aplicadas al plan (commit `76858df`): tres claves de alcance proyecto (`electrocalc-inputs:v1`, `electrocalc-project-info`, `electrocalc-documentation-snapshot:v1`) → columnas `project_info` y `documentation_snapshot`; stubs `.cjs` (repo `"type": "module"`); drift check contra el árbol de trabajo.
- 2026-12-20 — El usuario creó la rama `feat/sqlite-browser-multi-proyecto` y commiteó el WIP que estaba suelto en `feat/per-tab-primary-color` (`c28856c`, `3d41746`, `0489457`) y el plan (`2f40ced`). Baseline del plan pasa a `2f40ced`, árbol limpio.
- 2026-12-20 — Decisiones cerradas con el usuario (vía pregunta estructurada): D1 JSON en columna; D2 `.db` como archivo de intercambio; D3 lock exclusivo con Web Locks; D4 instantánea de documentación en la fila. Registradas en §8 del plan; commit `dcac8d8`.
- 2026-12-20 — Usuario (verbatim): «commit y arranca con el plan». Se arranca F0.
- 2026-12-20 — T1 (F0) en `37c9d4e`: `sql.js@1.17.0` + `@types/sql.js@1.16.1`, `scripts/sync-sqljs-wasm.mjs`, `postinstall` + prefijos `sync:sqljs` en `dev`/`build`, `public/sql-wasm.wasm` en `.gitignore`, `sql.js@1.17.0` en `minimumReleaseAgeExclude`. Evidencia: `pnpm install` exit 0 (postinstall copió 688280 B), `curl -sI http://localhost:3000/sql-wasm.wasm` → 200 `application/wasm` 688280 B. La verificación en 3100 no se pudo correr porque el `next dev` preexistente (PID 3059, puerto 3000) tiene el lock de `.next/dev` y Next 16 rechaza un segundo dev server en el mismo directorio; se aceptó el 200 del 3000 (mismo `public/`) y no se tocó el proceso del usuario. `pnpm typecheck` exit 0; `pnpm test` 1250/1250. No se agregaron alias de `fs`/`path` (el build no se corrió; verificar en F1).
- 2026-12-20 — T2 (F1) en `1dd51b6`: `lib/projects-db.ts` + `lib/project-store.ts` + `tests/projects-db.test.mjs`. RED observado (`ERR_MODULE_NOT_FOUND` de `lib/projects-db.ts`), GREEN 7/7; suite 1257/1257, typecheck exit 0. `db.export()` no libera statements preparados pero falla si hay transacción de escritura abierta (`Unable to export: SQLite is busy or locked`).
- 2026-12-20 — T3 (F2) en `02579c6`: `lib/projects-migration.ts` (migración one-shot de las tres claves a `Proyecto 1`, bandera `migrated_from_v1` en todos los caminos, nunca lanza con localStorage corrupto y no modifica las claves), `getMeta`/`setMeta` en `lib/projects-db.ts`, `tests/projects-migration.test.mjs` (6 tests). RED `ERR_MODULE_NOT_FOUND`, GREEN 6/6; suite 1263/1263, typecheck exit 0.
- 2026-12-20 — F3 se parte en dos unidades de trabajo para que cada commit sea revisable: T4 (F3a: lock + hook, headless con tests) y T5 (F3b: UI + integración en `load-calculator.tsx`). F4/F5/F6 pasan a T6/T7/T8.
- 2026-12-20 — T4 (F3a) en `d8d8930` (lock) + `c1c1912` (hook) + `6900464` (fix react-doctor). RED `ERR_MODULE_NOT_FOUND`, GREEN 10/10; suite 1273/1273, typecheck exit 0. Queda para T5 la UI: banner de solo lectura + botón «Tomar control» y el selector en el header.
- 2026-12-20 — Frontera del slice de commits para publicación: el feature arranca en `37c9d4e` sobre baseline `2f40ced`; los 20 commits anteriores de la rama (incluidos `c28856c`, `3d41746`, `0489457`, `2f40ced`, `76858df`, `dcac8d8`) son trabajo previo a esta feature — definir forma de entrega al publicar.
