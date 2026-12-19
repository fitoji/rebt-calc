# Nota — tests acoplados al código fuente (source-pinned tests)

Contexto: refactor `react-doctor/no-high-complexity-react-function` (ver `docs/plan-refactor-complejidad-react-doctor.md`).

## Qué hay hoy

- 125 archivos de test (`node --test "tests/*.test.mjs"`).
- **88** leen el código fuente como texto (`readFileSync` / `read(...)`), con **~1749** `assert.match` / `doesNotMatch` sobre el fuente.
- **91** importan módulos (`lib/`, `components/`) con assertions de comportamiento (~3247 `assert.equal` / `deepEqual` / `ok`).
- e2e: Playwright con 4 specs (`e2e/footer.spec.ts`, `e2e/rail-toggle.spec.ts`, `e2e/unifilar.spec.ts`, `e2e/width-toggle.spec.ts`).
- No hay infra de render de componentes en la suite de `node` (no hay jsdom / Testing Library).
- Ya existe un patrón para mitigar el acoplamiento: `tests/calculator-source.mjs` concatena los archivos de la UI de la calculadora (`readCalculatorUi()`), porque un test no debe depender de en qué archivo quedó la pieza.

## Por qué duele

Los source-pins detectan la **forma exacta del código**, no el comportamiento. Cualquier refactor equivalente rompe tests aunque la app haga lo mismo:

1. `useState<LineState>(defaultLineState('lga'))` → init lazy `() => defaultLineState('lga')` (fix de `rerender-lazy-state-init`) rompió `tests/clear-reset.test.mjs` (merge del paso 0, `54b8750`).
2. `reader.addEventListener('load', ...)` → `reader.onload = ...` (fix de `effect-needs-cleanup`) rompió `tests/project-info-dialog.test.mjs` (merge del paso 0, `54b8750`).
3. Extraer JSX a componentes en el mismo archivo cambió los slices por índice (`calc.indexOf('<aside')` … `calc.indexOf('</Tabs>')`) en **6** archivos (pase 9, `3474c06`): `project-rail`, `rail-result`, `rail-toggle`, `width-toggle`, `import-json-project`, `interior-administrative`.

## Qué se hizo en esta sesión

- Se actualizaron las anclas preservando la intención de cada aserción (no se borró ninguna).
- `tests/clear-reset.test.mjs`: acepta la forma lazy `() => defaultLineState(...)`.
- `tests/project-info-dialog.test.mjs`: acepta `reader.onload = ...` y `addEventListener('load', ...)`.
- `tests/interior-administrative.test.mjs`: verifica `resolveEffectiveId(selectedAdministrativeDwellingId, interiorDwellings, dwelling => dwelling.id)`.
- `tests/project-rail.test.mjs`, `tests/rail-result.test.mjs`, `tests/rail-toggle.test.mjs`, `tests/width-toggle.test.mjs`, `tests/import-json-project.test.mjs`: localizan la fuente del rail en `function LoadCalculatorRail(` y su uso con `<LoadCalculatorRail` dentro de `<Tabs>`; el tab bar en `function LoadCalculatorTabBar(`.

## Opciones para el follow-up

- **A. Dejarlo como está.** Costo bajo; cada refactor paga su actualización de anclas. Es lo que se hizo hasta ahora.
- **B. Helper de "fuente de la UI".** Extender `tests/calculator-source.mjs` (o equivalente) para concatenar la fuente de todos los archivos que forman la UI de cada componente, y que los tests que hacen `slice` entre marcadores busquen en eso. No arregla el acoplamiento de forma, pero hace que mover JSX entre archivos no rompa tests.
- **C. Migrar los pins más frágiles a Playwright e2e** donde ya hay specs (`rail-toggle`, `width-toggle`): convertir checks de estructura en checks de DOM real (`aria-expanded`, orden de controles, etc.).
- **D. Adoptar render testing** (Testing Library + jsdom) en la suite de `node`. Cambio de stack/runner; alto costo.

## Recomendación

- Corto plazo: **B** (extender el patrón de `calculator-source.mjs` a los componentes que se partieron) y dejar los anclas actuales como están.
- Mediano plazo: **C** para los flujos que ya tienen e2e.
- No hacer **D** por ahora.

## Puntos concretos a revisar en el follow-up

- Los tests de rail/tab bar dependen de los nombres `function LoadCalculatorRail(` y `function LoadCalculatorTabBar(`. Si esos componentes se mueven a su propio archivo, actualizar las anclas (o pasar a `readCalculatorUi`).
- `tests/clear-reset.test.mjs` y `tests/project-info-dialog.test.mjs` ya aceptan las dos formas; si se vuelve a tocar `FileReader` o `useState`, revisar que la regex siga cubriendo la nueva forma.
