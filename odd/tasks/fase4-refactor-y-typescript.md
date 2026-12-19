# Fase 4 · Refactor incremental y migración a TypeScript

Feature: avanzar los dos frentes de escalabilidad de la Fase 4 de la auditoría —partir
`components/load-calculator.tsx` (1978 líneas) en módulos puros y migrar los 51 `lib/*.mjs` a
TypeScript estricto por capas topológicas, sin cambiar ninguna regla ni número.

Rama: `fase4-refactor-typescript` (creada desde `main` en `9137828`) · Entrega: `ask-on-risk` (por defecto) ·
Verificación por slice: `pnpm typecheck` · `pnpm test` (`node --test "tests/*.test.mjs"`, 113
archivos / 1161 tests) · `pnpm build`; `pnpm e2e` en los cortes que tocan la UI.

## Specs

S1. El trabajo cubre los dos frentes nombrados por el usuario: «refactorizar y migrar a
typescript». Cada slice deja `pnpm typecheck`, `pnpm test` y `pnpm build` en verde antes de pasar
al siguiente, y se commitea como unidad revisable de ~400 líneas con tests y docs que correspondan.

S2. `lib/` pasa de 51 `.mjs` a TypeScript estricto por capas topológicas, no por listado manual:
L0 (18 hojas sin imports internos) → L1 (19) → L2 (6) → L3 (6) → L4 (2), sobre 79 aristas de
import internas. Regla de renombrado dirigido: al migrar un módulo a `.ts`, su slice actualiza todos
los especificadores que lo apuntan (incluidos los importadores `.mjs` todavía sin migrar) y nada
más; así cada especificador se reescribe una vez, en el slice de su destino, sin depender del orden.
El orden por capas existe por tipos: un consumidor `.ts` en modo estricto necesita exportaciones ya
tipadas por sus dependencias. La migración es de tipos y sintaxis, no de
comportamiento: las reglas y salidas numéricas no cambian. «Almacenamiento, exportación y
documentos» no es una capa final: `elec3-pdf` y `elec3-i18n` son hojas L0, `export-formats` y
`tab-order` son L1, `elec2-sheet` y `elec3` son L2, `elec3-doc`, `elec3-dwelling` y `unifilar` son
L3, y sólo `calculator-storage` y `elec3-xlsx` son L4.

S3. `components/load-calculator.tsx` se reduce a orquestación de UI: los constructores de filas del
informe, `buildReport`, Markdown/Texto, el PDF, la composición de la previsión, formato numérico y
fixtures de ejemplo salen a módulos TS en `lib/`; los diálogos (parámetros, datos del proyecto,
descargas) y la persistencia pueden salir a hooks/subcomponentes. El patrón es el de
`lib/irve-forecast.mjs` en la Fase 1.

S4. El preflight prueba dos caminos de carga distintos, no uno: el runner `node --test`
(`package.json:10`) con `lib/pdf-theme.mjs`, y el loader de configuración de Next con
`lib/app-version.mjs` desde `next.config.mjs:3`. Si Node no carga `.ts` en alguno de los dos, se
resuelve el runner/`tsconfig` en ese slice antes de renombrar nada más. El preflight además fija
por escrito las restricciones del type stripping de Node: sintaxis borrable únicamente (sin `enum`,
sin `namespace`, sin parameter properties, sin decoradores), `import type`/`export type` para
imports y re-exports de tipo, y `allowImportingTsExtensions: true` (seguro porque `noEmit` ya está
activo) para los especificadores `.ts`. La versión de Node resuelta en CI se asserta, no se
supone: `node-version: 22` resuelve al último 22.x y el type stripping sin flag existe desde 22.18.
`checkJs` está hoy desactivado: los `.mjs` no se verifican, así que cada `.ts` migrado debe pasar el
typecheck estricto real. El preflight corre en Node ≥ 22.18 explícito, no en el Node local (v24):
las notas de release de 22.18.0 marcan el type stripping como experimental y sujeto a cambios, así
que es un riesgo registrado, no una garantía. Precondición de T1, verificada el 2026-12-18:
TypeScript 7.0.2 acepta `allowImportingTsExtensions` con `moduleResolution: bundler` y `allowJs` en
un proyecto de prueba (sin la flag da TS5097; con `noEmit: false` da TS5096). Node 22.19.0 ejecuta un
`.ts` que importa `./a.ts`. El contrato de sintaxis borrable se hace ejecutable con
`verbatimModuleSyntax: true`: el repo ya pasa el typecheck con esa flag en cero errores, y sin ella
TypeScript no marca un `import { T }` de tipo que Node sí rompe en runtime.

S5. Ninguna migración rompe sin justificar. Los tests fuente-sensibles se actualizan al mover
código o al cambiar una ruta de import: 58 archivos mencionan `components/load-calculator.tsx` y 41
lo leen como texto con `read(...)`; 19 archivos hacen `read('lib/*.mjs')` sobre 17 módulos distintos, y 78 archivos importan
`../lib/*.mjs` con 176 especificadores. Al mover un bloque hay que re-anclar sus aserciones
positivas **y** sus negativas: existen 46 `doesNotMatch(calc, …)` en 21 archivos, y una negativa
que queda apuntando a un archivo que ya no contiene el código pasa siempre —cobertura muerta que
parece verde—. Cada slice compara el conteo de `doesNotMatch(calc` antes y después. Si un slice
reescribe una llamada al motor —y no sólo la mueve— corre la comparación diferencial de los fixtures
de cálculo/JSON/informes antes y después, con un artefacto commiteado (script + snapshot dorado) y
un criterio de tolerancia escrito; sin artefacto, el paso no cuenta como cumplido.

S6. Política de tipos, escrita antes de migrar el motor: nada de `@ts-nocheck`; `unknown` con
narrowing en lugar de `any`; cada función exportada de `lib/` lleva tipos de retorno explícitos; el
conteo de `@ts-expect-error` no puede crecer entre slices y cada aparición se justifica en el
mensaje del commit. Un slice que no puede tipar algo sin tocar lógica se detiene y lo reporta en el
`## Log` en vez de escapar con `any`.

S7. El gate de verificación de cada slice es `pnpm typecheck` + `pnpm test` + `pnpm build`. CI
(`.github/workflows/ci.yml`) corre typecheck → test → build → Playwright e2e; un gate local que
omite `build` deja pasar roturas del grafo de la app y de la carga de `next.config.mjs`. `pnpm e2e`
corre en los cortes que tocan la UI (T11–T14).

S8. Los módulos puros que salen de `load-calculator.tsx` a `lib/` llevan tests unitarios propios,
directos, por la interfaz pública del módulo. Actualizar los tests de texto existentes no los
reemplaza: si un bloque se muda sin tests propios, se cambió un componente de 1978 líneas por un
componente de 1978 líneas más módulos, con la cobertura todavía colgada de regex.

S9. La suma de las tareas de capa cubre los 51 `.mjs`. Cada tanda cierra con un check de conteo
(`ls lib/*.mjs | wc -l` contra los módulos ya migrados) para que ningún módulo quede fuera del
plan por omisión del listado.

## Tasks

| Tarea | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 · Preflight de doble canario: `lib/pdf-theme.mjs` (runner `node --test`) y `lib/app-version.mjs` (loader de `next.config.mjs:3`) a `.ts`; actualizar `components/load-calculator.tsx:41`, `tests/design-tokens.test.mjs:59,62`, `next.config.mjs:3` y `tests/site-footer-version.test.mjs` (importador de `app-version`, faltaba); precondición verificada (TS 7.0.2 acepta `allowImportingTsExtensions`; Node 22.19.0 corre `.ts`); el preflight corre en Node ≥ 22.18 explícito; activar `allowImportingTsExtensions` y `verbatimModuleSyntax`, assertar Node ≥ 22.18 resuelto, y dejar escrito el contrato de sintaxis borrable; gate typecheck + test + build | S4, S7, S1 | inline | ed27808 |
| T2 · Capa L0 (a): `theme`, `explanation-mode`, `power-units`, `irve-forecast`, `load-previews`, `interior-conductors`, `release-version` | S2, S5, S6, S9 | inline | 480dd34 |
| T3 · Capa L0 (b): `help-sections`, `help-shots`, `line-input-validation`, `project-warnings`, `administrative`, `tab-visibility`, `elec3-i18n`, `elec3-pdf` (tipos mínimos; el estrechamiento va en T10) | S2, S5, S6, S9 | inline | 1cd5d05 |
| T4 · Capa L0 (c) · sólo datos: `normative-tables` (`export const`; preserva la aserción «no exported function» de `tests/normative-tables.test.mjs:44-45`) | S2, S5, S9 | inline | 1fe9661 |
| T5 · Capa L1 (a): `cable-tables`, `calculation-settings`, `conductor-sections`, `documentation-format`, `guide-tables`, `housing-supply`, `line-state`, `meter-center`, `service-loads`, `simultaneity` | S2, S5, S6, S9 | inline | ff3b8d9 |
| T6 · Capa L1 (b): `export-formats`, `housing-circuits`, `housing-points`, `inspection`, `installation-config`, `interior-installation`, `normative-help`, `project-documentation`, `tab-order` | S2, S5, S6, S9 | inline | 7798722 |
| T7 · Capa L2: `calculation-explanations`, `differentials`, `elec2-sheet`, `elec3`, `electrification-grade`, `line-sizing` | S2, S5, S6, S9 | inline | a867b5f, a39c2d0 |
| T8 · Capa L3: `dwelling-explanation`, `elec3-doc`, `elec3-dwelling`, `interior-circuits`, `project-model`, `unifilar` | S2, S5, S6, S9 | inline | b6d98ba, 896e563 |
| T9 · Capa L4: `calculator-storage`, `elec3-xlsx` | S2, S5, S6, S9 | inline | 47f85e1 |
| T10 · Estrechar los tipos laxos de `elec3-doc` (`doc-codec`, formas `Record<string, unknown>`), `elec3-pdf` (`jspdf`) y `elec3-xlsx` (`xlsx`), sin renombrar ni mover | S6, S2 | inline | 3aa1c99 |
| T11 · Extraer los constructores de filas (`load-calculator.tsx:932-973`: `housingCircuitReportRows`, `housingRoomReportRows`, `housingPointReportRows`) a `lib/load-report-rows.ts` con tests propios; re-anclar `housing-circuit-power:207-210`, `housing-points:103-105`, `housing-room-names:204`, `interior-circuits:99-100`, `meter-center:190`, `dwelling-explanation:45-46` | S3, S5, S8 | inline | 531afc5 |
| T12 · Extraer `buildReport` + Markdown/Texto + PDF (`:975-1368`) a módulos TS en `lib/` con tests propios; precondición: medir el cierre real de `buildReport` y del bloque PDF antes de extraer (`:1368-1370` no está verificado); el componente conserva diálogos y descarga; re-anclar las positivas **y** las negativas de `tests/design-tokens.test.mjs` (`:63` `doesNotMatch(calc, /set(?:Fill\|Text\|Draw)Color\(\d/)` y `:64` `match(calc, /PDF_COLORS\./)` dejan de tener sentido sobre `calc`); si se reescribe una llamada al motor, diferencial de fixtures | S3, S5, S8 | inline | 6f76e34 |
| T13 · Extraer la composición de la previsión (`useMemo` `:495-512`), `housingPowerItems`, `fmt`/`fmtDec` y los fixtures de ejemplo a `lib/load-forecast.ts` / `lib/number-format.ts` con tests propios; actualizar `service-loads:53-56`, `load-previews:190-194`, `irve-forecast:45-52`, `power-units:52-60` | S3, S5, S8 | inline | 334c61d |
| T14 · Partir `load-calculator.tsx`: diálogo de parámetros, diálogo de datos del proyecto y bloque de descargas a subcomponentes; persistencia y clasificación de documentación (`:1398-1445`) a hooks/módulos con tests; `pnpm e2e` | S3, S7, S8 | inline | 1bf60b6 |

Declaración de ruta: todas las tareas van inline. Las tandas de capa son estrictamente secuenciales
(L(n) depende de los paths finales de L(n−1)) y los archivos de test son compartidos entre tandas,
así que los writers paralelos nunca son válidos aquí. El backstop de contexto (~150k) es el único
disparador que puede convertir una tanda posterior en un writer delegado, de a una tanda por vez.

## Risks and constraints

- **Runner y loader de Node (T1)**: el script `node --test "tests/*.test.mjs"` corre sin
  transpilador. Hay dos caminos de carga distintos —el runner de tests y el loader de
  `next.config.mjs`— y el preflight prueba los dos. CI usa `node-version: 22`, que resuelve al
  último 22.x; el type stripping sin flag existe desde 22.18, así que la versión resuelta se
  asserta en vez de suponerse. Hasta que el doble canario pase, no se toca el resto.
- **Sintaxis borrable (T1)**: Node borra tipos, no los transforma. `enum`, `namespace`, parameter
  properties y decoradores no entran; los imports de tipo tienen que ser `import type`. Hoy
  `lib/` no tiene `enum` ni `namespace`, pero eso es una regla del slice, no suerte.
- **Coste real del renombrado**: 78 archivos de test importan `../lib/*.mjs` con 176
  especificadores, 19 archivos leen `lib/*.mjs` como texto sobre 17 módulos, y hay 79 aristas
  internas entre 33 módulos. Renombrar un módulo es una operación de grafo, no de archivo: cada
  tanda de capa actualiza el módulo, sus importadores internos, sus importadores de test y sus
  lecturas de texto.
- **Orden topológico**: la versión anterior del plan listaba T7 con `interior-circuits` (L3) antes
  de `differentials` y `line-sizing` (L2), y `electrification-grade` (L2) antes de `housing-circuits`
  (L1). Migrar fuera de capa obliga a volver a tocar los importadores ya migrados. Las capas
  calculadas mandan sobre cualquier listado manual.
- **Aserciones negativas huérfanas**: 46 `doesNotMatch(calc, …)` en 21 archivos. Cuando un bloque
  sale de `load-calculator.tsx`, la negativa que queda apuntando ahí pasa siempre. Se re-anclan
  positivas y negativas, y se compara el conteo antes/después de cada slice.
- **Cobertura del plan**: la versión anterior omitía 3 de los 51 módulos
  (`line-input-validation`, `calculation-settings`, `normative-help`). Las tandas de capa nombran
  los 51 y S9 cierra cada tanda con un check de conteo.
- **Comportamiento del motor**: el refactor no debe cambiar reglas ni números. Un slice que sólo
  mueve código no necesita diferencial; si toca lógica compartida, sí, con artefacto commiteado
  (S5).
- **Tipos de librerías**: `elec3-doc` usa `doc-codec` con formas `Record<string, unknown>` y
  `elec3-pdf`/`elec3-xlsx` tipan `jspdf`/`xlsx`. Se migran con tipos mínimos en su capa y se
  estrechan en T10, no antes.
- **Estabilidad de los rangos de línea**: los renombrados de import son ediciones de una línea y no
  cambian el número de líneas de `load-calculator.tsx`, así que los rangos `:495-512`, `:932-973`,
  `:975-1368` y `:1398-1445` siguen valiendo hasta T11. Si un slice altera el conteo de líneas del
  `.tsx`, hay que re-anclar los rangos en el `## Log`.
- **`load-calculator.tsx` tiene bloques que no son hooks a propósito** (p. ej. la clasificación de
  documentación en `:1398-1445`, por el return temprano previo): extraerlos respeta ese orden.

## Fuera de alcance

La Fase 4 de `docs/auditoria-rebt-calc-pendiente.md` (§45-54) lista seis ítems; este plan cubre los
dos que pidió el usuario. Quedan fuera: Playwright E2E y regresión visual (§10), property-based
testing (§10), PWA y uso sin conexión (§6.4) y perfiles documentales por comunidad autónoma (§8).
`pnpm e2e` se corre como gate en T11–T14, pero no se amplían las suites E2E.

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
- L5 · Revisión del plan (2026-12-18), verificada contra el repo. Referencias confirmadas:
  `load-calculator.tsx:41`, `:495`, `:932`, `:975`, `:1398`; `lib/pdf-theme.mjs` (644 B, sólo datos,
  ya con JSDoc `@type`); `tests/design-tokens.test.mjs:59`; `tests/normative-tables.test.mjs:44-45`;
  `next.config.mjs:3`. Hallazgos: (a) el coste del renombrado estaba subestimado —78 archivos con
  176 especificadores de import, 19 archivos con `read('lib/*.mjs')` sobre 17 módulos, 79 aristas
  internas en 33 módulos, frente al «~50 tests» del doc; (b) 46 `doesNotMatch(calc, …)` en 21
  archivos se vuelven cobertura muerta al mover código; (c) `next.config.mjs:3` es un segundo canario
  y estaba en T2 en vez de T1; (d) el gate omitía `pnpm build` y `pnpm e2e`, que CI sí corre; (e) no
  había política de tipos; (f) las extracciones no creaban tests propios; (g) la diferencial no era
  ejecutable; (h) T2/T7/T8 no eran slices de ~400 líneas; (i) el orden de T7 no era topológico; (j)
  faltaban 3 de los 51 módulos.
- L6 · Pedido del usuario (verbatim, 2026-12-18): «dale» — autoriza actualizar este documento con
  los hallazgos de L5. No se toca código.
- L7 · Cambios aplicados al documento: S2 reescrito a capas topológicas calculadas (L0 18 / L1 19 /
  L2 6 / L3 6 / L4 2, 79 aristas); S4 ampliado a doble canario + contrato de sintaxis borrable +
  assert de versión de Node; S5 con la regla de re-anclaje de positivas y negativas y la diferencial
  como artefacto commiteado; S6 (política de tipos), S7 (gate con `build`), S8 (tests propios de los
  módulos extraídos) y S9 (cobertura de los 51) nuevos; tabla de tareas rehecha en 14 tareas
  (T1 preflight, T2–T9 capas, T10 estrechamiento, T11–T14 extracción y split del componente); riesgos
  reescritos con las cifras verificadas; sección «Fuera de alcance» añadida; header con rama,
  estrategia de entrega y runner. `app-version` sale de la antigua T2 y entra en T1 como segundo
  canario; la antigua T7 (23 módulos) se parte en T5–T8 por capa.
- L8 · Estado: plan actualizado y sin ejecutar. Próximo paso: crear la rama y arrancar T1.
- L9 · Revisión del 2026-12-18 (verificada contra el repo y las notas de Node 22.18.0): (1) S2
  justificaba «cada especificador se reescribe una vez» por el orden de capas; corregido a renombrado
  dirigido por el destino, y el orden por capas queda justificado por tipos. (2) S5: 58 archivos
  mencionan `load-calculator.tsx`, 41 lo leen con `read(...)`. (3) T1 suma
  `tests/site-footer-version.test.mjs`, importador de `app-version` que faltaba. (4) S4: type
  stripping de Node 22.18 declarado experimental; preflight en Node ≥ 22.18 explícito. Precondiciones
  añadidas, no verificadas aún: TS 7.0.2 con `allowImportingTsExtensions` (T1) y cierre real de
  `buildReport`/PDF, `:1368-1370` sin verificar (T12).
- L10 · Preflight arrancado el 2026-12-18. Rama `fase4-refactor-typescript` creada desde `main`
  (`9137828`). Verificado con el TypeScript 7.0.2 del repo en un scratch fuera del árbol:
  `allowImportingTsExtensions` con `moduleResolution: bundler` + `allowJs` + `strict` compila un
  `import ... from './a.ts'`; sin la flag da TS5097 y con `noEmit: false` da TS5096. Node 22.19.0
  ejecuta un `.ts` con `import { A, type T } from './a.ts'`. Hallazgo: `import { T }` —un tipo sin
  `type`— pasa el typecheck actual y rompe en Node con «does not provide an export named 'T'»;
  `tsc --noEmit --verbatimModuleSyntax` sobre el repo da 0 errores hoy, así que T1 activa también
  `verbatimModuleSyntax` para que el typechecker exija `import type`. Scratch eliminado. Siguiente
  paso: implementación de T1 (renombrar `pdf-theme` y `app-version`, actualizar importadores y
  `tsconfig`).
- L11 · T1 ejecutada el 2026-12-18 (`ed27808`): `pdf-theme` y `app-version` pasaron a `.ts` con
  tipos explícitos; importadores actualizados (`load-calculator.tsx:41`, `next.config.mjs:3`,
  `tests/design-tokens.test.mjs:59`, `tests/site-footer-version.test.mjs:6`) y docs (`README.md`,
  `PRODUCT.md`). `tsconfig`: `allowImportingTsExtensions` + `verbatimModuleSyntax`. `package.json`:
  `"type": "module"` (elimina el warning MODULE_TYPELESS_PACKAGE_JSON y el reparse de cada `.ts`) y
  `engines.node >= 22.18.0`; `tests/node-version.test.mjs` lo asserta. Gate verde en Node 24.16 y
  22.19: typecheck, 1161/1161 tests, `next build` («Running next.config.mjs took 41ms»). Siguiente:
  T2 (capa L0a).
- L12 · T2 ejecutada el 2026-12-18 (`480dd34`): capa L0 (a) a `.ts` — `theme`, `explanation-mode`,
  `power-units`, `irve-forecast`, `load-previews`, `interior-conductors`, `release-version`. 38
  archivos tocados (7 módulos, importadores en lib/components/app/tests/scripts, 2 regex de import
  re-ancladas, 3 docs). Gate verde en Node 24.16 y 22.19: typecheck, 1161/1161 tests, `next build`.
  Conteo S9: `lib/` queda en 42 `.mjs` y 10 `.ts`. Siguiente: T3 (L0 b).
- L13 · T3 ejecutada el 2026-12-18 (`1cd5d05`): capa L0 (b) a `.ts` — `help-sections`, `help-shots`,
  `line-input-validation`, `project-warnings`, `administrative`, `tab-visibility`, `elec3-i18n`,
  `elec3-pdf`. `elec3-pdf` con tipos estructurales mínimos (el estrechamiento sigue en T10) y un
  helper `lastTableBottom` porque los tipos de `jspdf-autotable` no declaran `lastAutoTable`;
  `scripts/capture-help-shots.mjs` ahora regenera un manifiesto `.ts`. `lib/elec3-i18n.ts` exporta
  `Elec3Locale` y `Elec3Text` inferidos del diccionario. Gate verde en Node 24.16 y 22.19:
  typecheck, 1161/1161 tests, `next build`. Conteo S9: `lib/` queda en 34 `.mjs` y 18 `.ts`.
  Siguiente: T4 (normative-tables).
- L14 · T4 ejecutada el 2026-12-18 (`1fe9661`): `normative-tables` a `.ts` sin funciones (la
  aserción «no exported function» sigue verde). 39 archivos, 53 líneas por lado; importadores en
  lib (19), components, app, tests y docs actualizados. Gate verde: typecheck, 1161/1161 tests,
  `next build`. Conteo S9: `lib/` queda en 33 `.mjs` y 19 `.ts`. Siguiente: T5 (L1 a).
- L15 · T5 ejecutada el 2026-12-18 (`ff3b8d9`): capa L1 (a) a `.ts` — `cable-tables`,
  `calculation-settings`, `conductor-sections`, `documentation-format`, `guide-tables`,
  `housing-supply`, `line-state`, `meter-center`, `service-loads`, `simultaneity`. 48 archivos,
  +304/−296 (casi todo rename). `mainSwitchFor` devuelve unión discriminada; `line-sizing` corrige
  su typedef `tubeDiameter` a `number | null`; `line-state` importa sólo tipos de
  `components/line-modules.tsx`. Gate verde: typecheck, 1161/1161 tests, `next build`. Conteo S9:
  `lib/` queda en 23 `.mjs` y 29 `.ts`. Siguiente: T6 (L1 b).
- L16 · T6 ejecutada el 2026-12-18 (`7798722`): capa L1 (b) a `.ts` — `export-formats`,
  `housing-circuits`, `housing-points`, `inspection`, `installation-config`,
  `interior-installation`, `normative-help`, `project-documentation`, `tab-order`. 61 archivos,
  +627/−596; `doesNotMatch(calc` sigue en 46. Gate verde: typecheck, 1161/1161 tests, `next build`.
  Conteo S9: `lib/` queda en 14 `.mjs` y 38 `.ts`. Siguiente: T7 (L2).
- L17 · T7 ejecutada en dos tandas el 2026-12-18 (`a867b5f` T7a + `a39c2d0` T7b): capa L2 a `.ts` —
  `calculation-explanations`, `differentials`, `elec2-sheet`, `elec3`, `electrification-grade`,
  `line-sizing`. Las negativas `doesNotMatch(... /elec3\.mjs/ ...)` de `elec3.test` y
  `interior-administrative.test` se re-anclaron a `.ts`. `fmt` en `load-calculator` acepta
  `number | null` con `?? 0` (mismo resultado). `data/memoria_tecnica/src/lib/elec3.ts` repunta su
  re-export al `.ts`. Gate verde: typecheck, 1161/1161 tests, `next build`. Conteo S9: `lib/` queda
  en 8 `.mjs` y 44 `.ts`. Siguiente: T8 (L3).
- L18 · T8 ejecutada el 2026-12-18/19 en dos tandas: T8a (`b6d98ba`) migró `dwelling-explanation`,
  `elec3-doc`, `elec3-dwelling`; T8b (`896e563`) migró `interior-circuits`, `project-model` y
  `unifilar`. Los dos workers de T8b devolvieron timeout de respuesta (el primero dejó los tres
  módulos renombrados y `interior-circuits` convertido); el padre terminó T8b inline: tipos
  estructurales en `project-model` (filas/previsión/derivación/resumen), tipos de `unifilar`
  (kinds, nodos de escena, derivación de entrada) y re-anclaje de 4 regex escapadas
  (`project-model\.ts`) que el reemplazo previo no había cazado. Gate verde: typecheck, 1161/1161
  tests, `next build`. Conteo S9: `lib/` queda en 2 `.mjs` y 50 `.ts` (51 módulos + `utils.ts`).
  Siguiente: T9 (L4: `calculator-storage`, `elec3-xlsx`).
- L19 · T9 ejecutada el 2026-12-19 (`47f85e1`): capa L4 a `.ts` — `calculator-storage` y `elec3-xlsx`;
  22 archivos, +381/−389. `lib/` queda sin `.mjs` (52 `.ts` = 51 módulos + `utils.ts`) y S9 se
  cumple. `calculator-storage.ts` amplía `LineState` con `gammaOverride?`/`housingIgaA?` (ya
  validados por `isLineState`); `elec3-xlsx.ts` usa tipos estructurales mínimos hasta T10. Gate
  verde: typecheck, 1161/1161 tests, `next build`. Siguiente: T10 (estrechar tipos).
- L20 · T10 ejecutada el 2026-12-19 (`3aa1c99`): `elec3-doc` reemplaza `Record<string, unknown>` por
  bloques tipados (`DocRun`/`DocParagraph`/`DocCell`/`DocTable`/`DocBlock`) y exporta
  `Elec3DocDocument`/`Elec3DocAdministrative`; `elec3-pdf` deja de duplicar esos tipos y usa los
  compartidos; `elec3-xlsx` deriva `XlsxRow` de `Elec3Row` (`Partial<Record<keyof Elec3Row, …>>` +
  `powerTerms`), `XlsxAdministrative`/`XlsxDifferential` de `elec3-doc` y `valueCell` deja de
  aceptar `unknown`. Queda un único `as unknown as WritableDocContent` como frontera con
  `doc-codec`. Gate verde: typecheck, 1161/1161 tests, `next build`. Siguiente: T11 (extraer
  constructores de filas).
- L21 · T11 ejecutada el 2026-12-19 (`531afc5`): `lib/load-report-rows.ts` (constructores de filas de
  los informes 12–14: `housingCircuitReportRows`, `housingRoomReportRows`, `housingPointReportRows`,
  puros y tipados), `lib/number-format.ts` (`fmt`/`fmtDec`, que T13 ya no mueve) y
  `tests/load-report-rows.test.mjs` (7 tests). `load-calculator.tsx` pasa de 1978 a 1936 líneas;
  nuevos anclajes: `useMemo` en `:496`, `buildReport` `:933-1111`, `downloadReport` `:1137-1325`,
  `documentationClassification` `:1356`. 8 tests re-anclados (c12-circuito-base,
  circuit-enabled, housing-circuit-power, housing-points-declared, housing-points-overrides,
  housing-room-names, stable-derivation-ids y el nuevo). Gate verde: typecheck, 1168/1168 tests,
  `next build`. Siguiente: T12 (extraer buildReport + PDF).
- L22 · T12 ejecutada el 2026-12-19 (`6f76e34`): `lib/load-report.ts` (`buildLoadReport`) y
  `lib/load-report-pdf.ts` (`buildLoadReportPdf`, devuelve el jsPDF; el componente conserva
  `.save`) con tipos de entrada/salida; `load-calculator.tsx` baja a 1579 líneas. Anclajes nuevos:
  `result` `:465`, `downloadFile` `:890`, `downloadJson` `:932`, `downloadReport` `:956`,
  `visibleTabs` `:972`, `documentationClassification` `:999`. 19 tests re-anclados y 2 nuevos
  (`load-report.test`, `load-report-pdf.test`); `doesNotMatch(calc` 44 + 2 en el módulo PDF = 46,
  ninguna quedó vacía. Gate verde: typecheck, 1174/1174 tests, `next build`. Siguiente: T13
  (composición de la previsión, `housingPowerItems`, fixtures).
- L23 · T13 ejecutada el 2026-12-19 (`334c61d`): `lib/load-forecast.ts` (`computeLoadForecast`,
  `housingPowerItems`) y `lib/load-examples.ts` (`emptyLighting`, `exampleLighting`,
  `initialHousing`, `exampleLocals`, `exampleGarages`); `fmt`/`fmtDec` ya estaban en
  `lib/number-format.ts` desde T11. `tests/load-forecast.test.mjs` nuevo (4 tests). 8 tests
  re-anclados (documentation-inputs, housing-surface, irve-forecast, load-previews,
  project-documentation, service-loads, stable-derivation-ids). `load-calculator.tsx` queda en
  1523 líneas. Gate verde: typecheck, 1178/1178 tests, `next build`. Siguiente: T14 (partir el
  componente + e2e).
- L24 · T14 ejecutada el 2026-12-19 (`1bf60b6`): diálogos de parámetros, datos del proyecto y
  descargas a `components/calculation-settings-dialog.tsx`, `components/project-info-dialog.tsx` y
  `components/download-dialog.tsx`; persistencia a `components/use-project-persistence.ts` (dos
  hooks para conservar el orden exacto de efectos: `useProjectPersistence` y `useProjectAutosave`,
  más helpers puros); clasificación documental a `lib/documentation-summary.ts`
  (`summarizeDocumentation`, función pura llamada donde estaba, sin hook tras el return temprano).
  `load-calculator.tsx` queda en 1318 líneas (desde 1978). 5 tests nuevos (24 casos:
  calculation-settings-dialog, project-info-dialog, download-dialog, documentation-summary,
  use-project-persistence) y 12 re-anclados. Gate: typecheck exit 0, 1202/1202 tests, `next build`
  verde, `pnpm e2e` 12/12 en modo CI con `pnpm start` (había un `next dev` del usuario en el puerto
  3000; no se tocó). Cierre: las 14 tareas y los 51 módulos de `lib/` migrados (0 `.mjs`, 52 `.ts`
  con `utils.ts`); rama `fase4-refactor-typescript` lista para revisión humana. Push, PR y merge
  quedan a decisión del usuario.
