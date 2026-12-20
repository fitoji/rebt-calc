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
- T2 — S1,S2,S5 — inline — pending — F1: `lib/projects-db.ts` headless (DDL de §4.3, CRUD, `ProjectStore` inyectable, `locateWasm` por parámetro) + `tests/projects-db.test.mjs`.
- T3 — S1,S5 — inline — pending — F2: migración one-shot de las tres claves de localStorage a "Proyecto 1".
- T4 — S1,S4 — inline — pending — F3: `useProjects` + selector/lista en el header + lock Web Locks (F3.6) + snapshot de documentación.
- T5 — S3 — inline — pending — F4: export/import `.db` validado.
- T6 — S1,S4,S5 — inline — pending — F5: autosave a la DB con debounce + espejo síncrono + fallback localStorage + solo escribe la pestaña con lock.
- T7 — S1,S6 — inline — pending — F6: `/ayuda` ("Tus proyectos"), e2e Playwright de cierre y verificación final.

## Log

L1 (verbatim): «revisa este proyecto:'/Volumes/SSD Samsung MAC/DEV SSD/NUEVA GENERACION/calculadora-superavit/form-react-hook-zod' como utiliza la db de sqlite browser y arma un plan para implementarlo en nuestra app, de manera que podamos cargar diferentes proyectos y trabajar con ellos»

- 2026-12-20 — Análisis del proyecto de referencia (`form-react-hook-zod`): sql.js@1.17.0 con el wasm copiado a `public/` por `scripts/sync-sqljs-wasm.mjs`; la base es **solo en memoria** y la durabilidad es manual (exportar/subir `.db`). No se copia ese patrón: se agrega persistencia en IndexedDB. Plan escrito en `advisor-plans/010-sqlite-browser-multi-proyecto.md`; fila añadida al índice `advisor-plans/README.md`.
- 2026-12-20 — Correcciones de revisión aplicadas al plan (commit `76858df`): tres claves de alcance proyecto (`electrocalc-inputs:v1`, `electrocalc-project-info`, `electrocalc-documentation-snapshot:v1`) → columnas `project_info` y `documentation_snapshot`; stubs `.cjs` (repo `"type": "module"`); drift check contra el árbol de trabajo.
- 2026-12-20 — El usuario creó la rama `feat/sqlite-browser-multi-proyecto` y commiteó el WIP que estaba suelto en `feat/per-tab-primary-color` (`c28856c`, `3d41746`, `0489457`) y el plan (`2f40ced`). Baseline del plan pasa a `2f40ced`, árbol limpio.
- 2026-12-20 — Decisiones cerradas con el usuario (vía pregunta estructurada): D1 JSON en columna; D2 `.db` como archivo de intercambio; D3 lock exclusivo con Web Locks; D4 instantánea de documentación en la fila. Registradas en §8 del plan; commit `dcac8d8`.
- 2026-12-20 — Usuario (verbatim): «commit y arranca con el plan». Se arranca F0.
- 2026-12-20 — T1 (F0) en `37c9d4e`: `sql.js@1.17.0` + `@types/sql.js@1.16.1`, `scripts/sync-sqljs-wasm.mjs`, `postinstall` + prefijos `sync:sqljs` en `dev`/`build`, `public/sql-wasm.wasm` en `.gitignore`, `sql.js@1.17.0` en `minimumReleaseAgeExclude`. Evidencia: `pnpm install` exit 0 (postinstall copió 688280 B), `curl -sI http://localhost:3000/sql-wasm.wasm` → 200 `application/wasm` 688280 B. La verificación en 3100 no se pudo correr porque el `next dev` preexistente (PID 3059, puerto 3000) tiene el lock de `.next/dev` y Next 16 rechaza un segundo dev server en el mismo directorio; se aceptó el 200 del 3000 (mismo `public/`) y no se tocó el proceso del usuario. `pnpm typecheck` exit 0; `pnpm test` 1250/1250. No se agregaron alias de `fs`/`path` (el build no se corrió; verificar en F1).
- 2026-12-20 — Frontera del slice de commits para publicación: el feature arranca en `37c9d4e` sobre baseline `2f40ced`; los 20 commits anteriores de la rama (incluidos `c28856c`, `3d41746`, `0489457`, `2f40ced`, `76858df`, `dcac8d8`) son trabajo previo a esta feature — definir forma de entrega al publicar.
