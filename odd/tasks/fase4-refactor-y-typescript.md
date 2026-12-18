# Fase 4 · Refactor incremental y migración a TypeScript

Feature: avanzar los dos frentes de escalabilidad de la Fase 4 de la auditoría —partir
`components/load-calculator.tsx` (1978 líneas) en módulos puros y migrar `lib/*.mjs` a TypeScript
estricto de abajo hacia arriba, sin cambiar ninguna regla ni número— con la suite (`node --test`,
1160 tests) y `pnpm typecheck` como red de seguridad en cada slice.

## Specs

S1. El trabajo cubre los dos frentes nombrados por el usuario: «refactorizar y migrar a
typescript». Cada slice deja `pnpm typecheck` y `pnpm test` en verde antes de pasar al siguiente, y
se commitea como unidad revisable de ~400 líneas con tests y docs que correspondan.

S2. `lib/` pasa de 51 `.mjs` a TypeScript estricto de abajo hacia arriba: primero las hojas sin
imports internos, después las capas del motor en orden de dependencias, al final almacenamiento,
exportación y documentos (`doc-codec`, `jspdf`, `xlsx`). La migración es de tipos y sintaxis, no de
comportamiento: las reglas y salidas numéricas no cambian.

S3. `components/load-calculator.tsx` se reduce a orquestación de UI: los constructores de filas del
informe, `buildReport`, Markdown/Texto, el PDF, la composición de la previsión, formato numérico y
fixtures de ejemplo salen a módulos TS en `lib/`; los diálogos (parámetros, datos del proyecto,
descargas) y la persistencia pueden salir a hooks/subcomponentes. El patrón es el de
`lib/irve-forecast.mjs` en la Fase 1.

S4. Antes de renombrar en masa, un slice de preflight prueba que el runner `node --test` (Node 22 en
CI, `package.json:10`) importa un módulo `.ts` movido; si no, se resuelve el runner/`tsconfig`
(`allowImportingTsExtensions`, etc.) en ese slice. `checkJs` está hoy desactivado: los `.mjs` no se
verifican, así que cada `.ts` migrado debe pasar el typecheck estricto real.

S5. Ninguna migración rompe sin justificar: los tests fuente-sensibles (58 leen
`components/load-calculator.tsx` como texto; otros leen `lib/*.mjs`) se actualizan al mover código o
al cambiar una ruta de import, y si un slice reescribe una llamada al motor —y no sólo la mueve—
corre una comparación diferencial de los fixtures de cálculo/JSON/informes antes y después.

## Tasks

| Tarea | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 · Preflight TS en el runner: migrar `lib/pdf-theme.mjs` a `.ts`, actualizar `components/load-calculator.tsx:41` y `tests/design-tokens.test.mjs:59,62`; si Node 22 no carga `.ts`, resolver el runner antes de seguir | S4, S1 | inline | — |
| T2 · Migrar a TS las hojas sin imports internos en tandas chicas: `app-version`, `release-version`, `theme`, `explanation-mode`, `irve-forecast`, `load-previews`, `interior-conductors`, `documentation-format`, `help-sections`, `help-shots`, `power-units`; actualizar importadores, `next.config.mjs:3` y regex de tests | S2, S5 | worker | — |
| T3 · Migrar `normative-tables.mjs` a TS sólo con datos (`export const`; preserva la aserción «no exported function» de `tests/normative-tables.test.mjs:44-45`) | S2, S5 | inline | — |
| T4 · Extraer constructores de filas de informe (`load-calculator.tsx:932-973`: `housingCircuitReportRows`, `housingRoomReportRows`, `housingPointReportRows`) a `lib/load-report-rows.ts` y actualizar tests fuente (`housing-circuit-power:207-210`, `housing-points:103-105`, `housing-room-names:204`, `interior-circuits:99-100`, `meter-center:190`, `dwelling-explanation:45-46`) | S3, S5 | inline | — |
| T5 · Extraer `buildReport` + Markdown/Texto + PDF (`:975-1368`) a módulos TS en `lib/`; el componente conserva diálogos y descarga; si se reescribe una llamada al motor, comparación diferencial de fixtures | S3, S5 | worker | — |
| T6 · Extraer composición de la previsión (`useMemo` :495-512), `housingPowerItems`, `fmt`/`fmtDec` y fixtures de ejemplo a `lib/load-forecast.ts` / `lib/number-format.ts`; actualizar `service-loads:53-56`, `load-previews:190-194`, `irve-forecast:45-52`, `power-units:52-60` | S3, S5 | worker | — |
| T7 · Migrar el motor de abajo hacia arriba en tandas: `cable-tables`, `line-state`, `conductor-sections`, `guide-tables`, `housing-supply`, `simultaneity`, `service-loads`, `project-warnings`, `meter-center`, `installation-config`, `inspection`, `electrification-grade`, `housing-circuits`, `housing-points`, `interior-installation`, `interior-circuits`, `differentials`, `line-sizing`, `project-documentation`, `administrative`, `calculation-explanations`, `dwelling-explanation`, `project-model` | S2, S5 | worker | — |
| T8 · Migrar almacenamiento, exportación y documentos: `calculator-storage`, `export-formats`, `elec2-sheet`, `elec3*`, `unifilar*`, `tab-*`; estrechar los tipos laxos de `elec3-doc`/`elec3-pdf`/`elec3-xlsx` | S2 | worker | — |
| T9 · Partir `load-calculator.tsx`: diálogo de parámetros, diálogo de datos del proyecto y bloque de descargas a subcomponentes; persistencia y clasificación de documentación (`:1398-1445`) a hooks/módulos con tests | S3 | worker | — |

## Risks and constraints

- **Runner Node 22 (T1)**: el script `node --test "tests/*.test.mjs"` corre sin transpilador y ~50
  tests importan `../lib/*.mjs`. Si el CI (Node 22) no hace type stripping nativo, hay que ajustar
  `tsconfig`/script antes de renombrar; hasta probarlo en una hoja no se toca el resto.
- **Tests de texto (58 archivos)**: asertan identificadores, expresiones, rutas de import y títulos
  de informe sobre `load-calculator.tsx` y módulos de `lib/`. Cada slice que mueve código actualiza
  sus regex; no se debilita ninguna aserción, se redirige a la nueva ubicación.
- **Comportamiento del motor**: el refactor no debe cambiar reglas ni números. Un slice que sólo
  mueve código no necesita diferencial; si toca lógica compartida, sí (fixtures JSON/informes
  antes/después).
- **Tipos de librerías**: `elec3-doc` usa `doc-codec` con formas `Record<string, unknown>` y
  `elec3-pdf`/`elec3-xlsx` tipan `jspdf`/`xlsx`; se estrechan en T8, no antes.
- **`load-calculator.tsx` tiene bloques que no son hooks a propósito** (p. ej. la clasificación de
  documentación en `:1398-1445`, por el return temprano previo): extraerlos respeta ese orden.

## Log

- L1 · Pedido original (verbatim): «si, luego me interesa hacer cosas de la fase 4, refactorizar y
  migrar a typescript».
- L2 · Decisión del usuario: escribir primero el plan de Fase 4 en `odd/tasks/` y ejecutarlo
  después; no se toca código en este pedido.
- L3 · Mapa de alcance relevado (gentle-ai-explore): `lib/` tiene 51 `.mjs` y 1 `.ts` (`utils.ts`);
  `components/load-calculator.tsx` tiene 1978 líneas con ~35 `useState`, 13 `useEffect`, `useMemo`
  del motor en `:495-711`, constructores de descarga en `:920-1368` y JSX en `:1453-1902`; 58 tests
  leen el `.tsx` como texto; Node local v24, CI Node 22, `checkJs` desactivado, TypeScript 7.0.2.
- L4 · Referencias: `docs/auditoria-rebt-calc-pendiente.md` §Fase 4 («Refactor incremental de
  `load-calculator.tsx`», «Migración de `.mjs` a TypeScript estricto», «Playwright E2E y regresión
  visual»).
