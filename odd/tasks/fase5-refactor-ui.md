# Fase 5 · Refactor de la UI y módulos restantes

Feature: bajar los archivos que todavía concentran estado, cálculo, presentación y documentos
—`components/interior-panel.tsx` (1269), `components/line-modules.tsx` (1064), `app/globals.css`
(1355), `components/load-calculator.tsx` (1318), `lib/calculation-explanations.ts` (1103) y
`lib/calculator-storage.ts` (1083)— sin cambiar ninguna regla ni número. Continúa la Fase 4
(`odd/tasks/fase4-refactor-y-typescript.md`, cerrada en `5d319eb`), que migró los 51 módulos de
`lib/` a TypeScript y bajó `load-calculator.tsx` de 1978 a 1318 líneas.

Rama: `fase5-refactor-ui` (a crear desde `main` en `334e2ec`) · Entrega: `ask-on-risk` (por defecto) ·
Verificación por slice: `pnpm typecheck` · `pnpm test` (`node --test "tests/*.test.mjs"`, 122 archivos /
1202 tests) · `pnpm build`; `pnpm e2e` en los cortes que tocan la UI.

## Specs

S1. Cada slice deja `pnpm typecheck`, `pnpm test` y `pnpm build` en verde antes de pasar al
siguiente, y se commitea como unidad revisable de ~400 líneas (heurística de planificación, no cap)
con tests y docs que correspondan. `pnpm e2e` corre en los cortes que tocan la UI (T1–T9). Estado de
partida verificado el 2026-12-19: `main` en `334e2ec`, typecheck 0 errores, 1202/1202 tests.

S2. `components/interior-panel.tsx` (1269 líneas) se reduce a orquestación de UI. Los tipos y helpers
puros (`resolveInteriorInputs`, `stepLabel`, `pointCount`, `manualPower`, `roomLabel` y los tipos de
insumos) salen a un módulo en `lib/`; el drag pointer-only de diferenciales sale a un hook; y
`InteriorPanelBody` (908 líneas, `:362-1269`) se parte en subcomponentes por sección (circuitos y
diferenciales, estancias, diálogo de tabla de circuitos, secciones de contratación/protección/
canalización). No se duplica lógica ni UI de `components/interior-circuits-panel.tsx`, que es otro
panel.

S3. `components/line-modules.tsx` (1064 líneas) deja de invertir capas: los tipos de dominio
(`LineState`, `Insulation`, `ExplanationMode`, `TableKey`, `ResultElement`, `InstallationMethod`,
`GroupingLayout`) viven en `lib/` y los módulos de `lib/` (`lib/line-state.ts:9`,
`lib/project-model.ts:17`, `lib/calculation-explanations.ts:19`) dejan de importar desde
`components/`. El archivo se parte por responsabilidad: primitivos de campo, resultados/conductores,
paneles `LgaPanel`/`DiPanel` y `LineTablesDialog`. `computeLine` sigue siendo un adaptador fino sobre
`lib/line-sizing.ts`; no se mueve ninguna regla de dimensionamiento. Al mover los tipos hay dos
dependencias que resolver: `ResultElement` depende de `ConductorColor`, que sale de la constante
local `CONDUCTOR_COLORS` (`line-modules.tsx:54`), así que la constante se mueve o se exporta con
él; y `ExplanationMode` está declarado dos veces (`lib/explanation-mode.ts:5` y
`line-modules.tsx:40`): queda una sola definición.

S4. `app/globals.css` (1355 líneas) se parte en una entrada y archivos por responsabilidad en
`app/styles/`: tokens de tema (`@theme inline`, `:root`, `.dark`, los cuatro bloques de
`data-explanation-mode`), `base`, `components` (incluye drag-preview y `.help-toc`), `motion`
(keyframes + `prefers-reduced-motion`) y `utilities`. `globals.css` conserva los `@import` de
Tailwind, los `@source not` y `@custom-variant dark` (las rutas de `@source` son relativas al
archivo). Los estilos computados no cambian. La deduplicación de tokens repetidos en los 6 bloques
de tema (60+ nombres, ~661 líneas) es un slice aparte y opcional, con verificación de que ningún
valor cambia.

S5. `components/load-calculator.tsx` (1318 líneas) se reduce a orquestación: cada `TabsContent`
(`resumen`, `cargas`, `lga`, `di`, `interiores`, `esquema`, `administrativos`) sale a un componente,
y los 40 `useState` (declaraciones `= useState`; el 41 que cuenta un `grep` ingenuo es la línea de
import) se agrupan en hooks por dominio. El orden de efectos y la composición de
diálogos se conserva (así lo resolvió T14 con `useProjectPersistence`/`useProjectAutosave`).

S6. `lib/calculation-explanations.ts` (1103 líneas) se parte por dominio (línea, previsión de
cargas, centro de mando, interiores y circuitos, puntos de vivienda) conservando las exportaciones
que hoy consumen 12 archivos; las funciones puras no cambian de comportamiento.

S7. `lib/calculator-storage.ts` (1083 líneas) se parte en validadores, codec/load-save y snapshot
documental. El formato persistido (versión 6, claves `electrocalc-*`) no cambia: es riesgo alto
(item 1 de datos) y exige tests round-trip/diferencial como evidencia, no sólo tests de texto.

S8. Tests fuente-sensibles: al mover código o cambiar una ruta de import se re-anclan las
aserciones positivas **y** las negativas (`doesNotMatch`) y se compara el conteo antes/después del
slice; una negativa que queda apuntando a un archivo que ya no contiene el código pasa siempre
(cobertura muerta). Puntos de partida verificados: `interior-panel` lo mencionan 30 archivos (26 lo
leen como texto), `load-calculator` 50 (34), `line-modules` 19 (11), `globals.css` 13 (8); hay 218
`doesNotMatch` en `tests/`. Ejemplos de import literal que hay que actualizar:
`tests/interior-administrative.test.mjs:121-122`, `tests/rail-result.test.mjs:60`,
`tests/di-protection-select.test.mjs:109`, `tests/help-page.test.mjs:77`.

S9. Los módulos puros que se extraen llevan tests unitarios propios por su interfaz pública.
Actualizar los tests de texto existentes no los reemplaza.

S10. Fase 4 ya dejó el repo sin `.mjs` en `lib/` (59 `.ts`) y con `verbatimModuleSyntax`; los
módulos nuevos siguen esa política: sin `@ts-nocheck`, `unknown` con narrowing en lugar de `any`, y
tipos de retorno explícitos en funciones exportadas de `lib/`.

## Tasks

| Tarea | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 · `interior-panel.tsx`: tipos y helpers puros a `lib/` (`resolveInteriorInputs`, `stepLabel`, `pointCount`, `manualPower`, `roomLabel` + tipos); actualizar importadores (`interior-administrative-card.tsx:10-11`, `load-calculator.tsx:22`, `use-project-persistence.ts:25`) y las aserciones literales; tests unitarios propios; `pnpm e2e` | S1, S2, S8, S9, S10 | inline | 64d1b52 |
| T2 · `interior-panel.tsx`: extraer el drag pointer-only de chips y diferenciales (`useEffect` de limpieza `:218-222`, handlers/handles `:268-317` tras T1) a un hook; sin cambio de gesto ni de `data-over`; `pnpm e2e` | S1, S2, S8 | inline | f076e9f |
| T3 · `interior-panel.tsx`: partir `InteriorPanelBody` (`:211-1057` tras T2) en subcomponentes por sección (circuitos + diferenciales `:532-878`, estancias `:880-986`, diálogo `:988-1036`, secciones de contratación/protección/canalización `:425-530`); `pnpm e2e` | S1, S2, S8, S9 | inline | 2cc1e1d |
| T4 · `line-modules.tsx`: mover tipos de dominio (`:38-130`) a `lib/line-state.ts` (o módulo de tipos nuevo); romper la inversión `lib → components` en `project-model`, `calculation-explanations`, `line-state` y `use-project-persistence`; actualizar tests; `pnpm e2e` | S1, S3, S8, S10 | inline | 792c19e |
| T5 · `line-modules.tsx`: partir primitivos de campo (`:131-412`, `:474-648`), resultados/conductores (`:413-473`: `ConductorList`, `lgaResultElements`, `diResultElements`), paneles `LgaPanel`/`DiPanel` (`:655-861`), y `SimpleTable` (`:862-891`) junto con `LineTablesDialog` (`:892-1064`); `computeLine` y `formatLimit` (`:649-654`) siguen como adaptador fino en el archivo de paneles; cada export consumido fuera (`ProtectionSelect` `:216`, `ConductorList` `:413`, `lgaResultElements` `:443`, `diResultElements` `:454`, `computeLine` `:649`) tiene dueño explícito; actualizar los 7 importadores no-test (`rail-result`, `load-calculator`, `use-project-persistence`, `interior-panel`, `lib/project-model`, `lib/calculation-explanations`, `lib/line-state`) y los 20 tests que mencionan `line-modules`, o dejar `line-modules.tsx` como fachada que re-exporta (recomendado: toca menos tests fuente-sensibles); `pnpm e2e` | S1, S3, S8, S9 | inline | f398774 |
| T6 · `app/globals.css`: partir a `app/styles/{tokens,base,components,motion,utilities}.css` dejando `globals.css` como entrada con `@import`, `@custom-variant dark` y `@source not`; actualizar los 12 tests que leen `app/globals.css` (8 con `read(...)`, 4 con `readFileSync`; 13 lo mencionan) — los de tokens como `contrast.test.mjs` y `design-tokens.test.mjs` deben leer `tokens.css`; `pnpm build` + `pnpm e2e` | S1, S4, S8 | inline | 31dc8d9 |
| T7 · (opcional) `app/styles/tokens.css`: deduplicar los tokens repetidos en los 6 bloques de tema sin cambiar ningún valor computado; verificación de estilos computados + e2e | S4, S8 | inline | 31dc8d9 |
| T8 · `load-calculator.tsx`: extraer los `TabsContent` (`resumen` `:948-982`, `cargas` `:983-1092`, `lga` `:1093-1098`, `di` `:1099-1153`, `interiores` `:1154-1159`, `esquema` `:1160-1168`, `administrativos` `:1169-1174`) a componentes; actualizar tests; `pnpm e2e` | S1, S5, S8, S9 | inline | 03a847e |
| T9 · `load-calculator.tsx`: agrupar los 40 `useState` y los efectos restantes en hooks por dominio conservando el orden exacto de efectos; `pnpm e2e` | S1, S5, S8, S10 | inline | — |
| T10 · `lib/calculation-explanations.ts`: partir por dominio (línea, previsión, centro de mando, interiores/circuitos, puntos) actualizando los 12 consumidores o re-exportando; tests propios por módulo | S1, S6, S8, S9, S10 | inline | — |
| T11 · `lib/calculator-storage.ts`: partir validadores, codec/load-save y snapshot documental; formato persistido intacto; evidencia round-trip/diferencial | S1, S7, S8, S10 | inline | — |
| T12 · (opcional) `components/unifilar-diagram.tsx` (536), `components/help-doc.tsx` (673), `lib/elec3.ts` (757), `lib/project-model.ts` (724) si siguen siendo focos calientes; `lib/normative-tables.ts` (688) es sólo datos y no se toca | S1, S8, S9 | inline | — |

Declaración de ruta: todas las tareas van inline. Los slices son secuenciales (T1→T2→T3 comparten
`interior-panel`; T4→T5 son el mismo módulo; T8→T9 el mismo componente) y los archivos de test son
compartidos, así que los writers paralelos no son válidos. El backstop de contexto (~150k) es el
único disparador que puede convertir una tanda posterior en un writer delegado, de a una por vez.

## Risks and constraints

- **Tests fuente-sensibles**: 30 archivos mencionan `interior-panel`, 50 `load-calculator`, 19
  `line-modules` y 13 `globals.css`; 218 `doesNotMatch` en total. Cada slice re-ancla positivas y
  negativas y compara el conteo antes/después. Los `read('app/globals.css')` deben apuntar al
  archivo que realmente contiene el token o la regla.
- **Imports literales en tests**: además de `interior-administrative.test.mjs:121-122`,
  `rail-result.test.mjs:60` (`./line-modules`) y `di-protection-select.test.mjs:109`
  (`@/components/line-modules`). Mover un export sin actualizar la aserción rompe el gate o deja
  cobertura muerta.
- **Inversión de capas `lib → components`**: hoy `lib/line-state.ts`, `lib/project-model.ts` y
  `lib/calculation-explanations.ts` importan tipos desde `components/line-modules.tsx`. Al mover los
  tipos a `lib/` hay que evitar ciclos (`line-state` ↔ `line-modules`) y correr `pnpm typecheck`.
- **Tailwind v4**: el orden de `@import` y la resolución relativa de `@source not` importan; los
  `@source not` se quedan en `app/globals.css`. El gate obligatorio es `pnpm build` (el build real
  procesa el CSS) más `pnpm e2e`.
- **Deduplicar tokens CSS**: los 6 bloques de tema repiten 60+ variables; sólo es seguro si el
  valor computado de cada variable es idéntico. Hacerlo como T7 separado, nunca mezclado con T6.
- **Persistencia (`calculator-storage.ts`)**: riesgo alto (item 1). El split no cambia claves,
  versión ni validación; cualquier cambio de comportamiento requiere diferencial con artefacto
  commiteado.
- **Orden de efectos de `load-calculator.tsx`**: T14 tuvo que separar la persistencia en dos hooks
  para conservar el orden exacto. T9 mantiene esa regla y se valida con `pnpm e2e`.
- **Anclajes por número de línea**: los rangos de este documento valen hasta que el slice los mueva;
  al mover código se actualizan en el `## Log` y en los tests que citan líneas.

## Fuera de alcance

No se agregan funcionalidades ni se cambian reglas o números del motor. No se amplían las suites
E2E ni se agrega property-based testing, PWA, perfiles autonómicos ni gestor multiproyecto. No se
tocan `mcp-excel-server/`, la copia antigua `conversion-de-planilla-a-web/`, `data/` ni el contenido
de la guía (`help-doc.tsx`) salvo su organización opcional en T12. Los `docs/` y `plans/` sólo se
actualizan si el refactor invalida una referencia.

## Log

- L1 · Pedido original (verbatim): «revisa que archivos tenemos muy grandes y tenemos que refactorizar».
- L2 · Pedido (verbatim): «hice algunos cambios, revisa y dime plan para empezar a refactorizar».
- L3 · Pedido (verbatim): «haz hecho un md?». Crea este documento.
- L4 · Estado verificado el 2026-12-19: `main` en `334e2ec` (v0.7.0); Fase 4 cerrada en `5d319eb`
  con los 51 módulos de `lib/` en `.ts` (0 `.mjs`, 59 `.ts` con `utils.ts`); `load-calculator.tsx`
  en 1318 líneas. Cambios locales del usuario: `plans/README.md` y `advisor-plans/README.md`
  (002/006/007 marcados DONE; `3743839` y `f8296ca` existen). Baseline: `pnpm typecheck` 0 errores,
  `pnpm test` 1202/1202. Pendiente: crear la rama y arrancar T1.
- L5 · Revisión del plan (2026-12-19), verificada contra el repo. Coinciden: tamaños, 122 archivos /
  1202 tests, menciones y lecturas (30/26, 50/34, 19/11, 13), 218 `doesNotMatch`, la inversión
  `lib → components` en los tres archivos y líneas citados, los rangos de `TabsContent`,
  `InteriorPanelBody` 362–1269 = 908 líneas, bloques de tema 144–804 = 661 líneas,
  `calculator-storage` versión 6 con claves `electrocalc-*`, 12 consumidores de
  `calculation-explanations`, `main` en `334e2ec` y los commits citados. Correcciones aplicadas:
  (1) T6 decía 15 tests de CSS: son 12 los que leen `app/globals.css` (8 con `read(...)`, 4 con
  `readFileSync`; 13 lo mencionan). (2) T5 decía 6 importadores: son 7 no-test (`rail-result`,
  `load-calculator`, `use-project-persistence`, `interior-panel`, `lib/project-model`,
  `lib/calculation-explanations`, `lib/line-state`) más 20 tests; se recomienda dejar
  `line-modules.tsx` como fachada que re-exporta. (3) T5 dejaba huecos sin dueño: `:649-654`
  (`computeLine`, `formatLimit`) y `:862-891` (`SimpleTable`), y los exports consumidos fuera.
  (4) S3 no decía que `ResultElement` depende de `CONDUCTOR_COLORS` (`line-modules.tsx:54`) ni que
  `ExplanationMode` está duplicado (`lib/explanation-mode.ts:5`, `line-modules.tsx:40`). (5) S5 y T9
  decían 41 `useState`: son 40 declaraciones. (6) S1 prometía `pnpm e2e` en T1–T9 y las filas T1,
  T2, T4 y T8 no lo pedían.
- L6 · Pedido del usuario (verbatim, 2026-12-19): «si» — autoriza aplicar las correcciones de L5.
  No se toca código.
- L7 · T6 y T7 ejecutadas por el usuario antes de esta sesión (`31dc8d9`, «refactor(css): split
  globals.css by domain and dedupe theme tokens»): `app/globals.css` baja a 154 líneas como entrada
  y el CSS vive en `app/styles/` (`themes`, `base`, `labels`, `shell`, `tabs`, `mode-backdrop`,
  `steps`, `tables`, `drag-preview`, `help-toc`, `motion`), con los tokens deduplicados; los tests
  de CSS usan `tests/css-source.mjs`. Rama `fase5-refactor-ui` creada desde `main` en `a4c163a`
  (incluye ese commit). Baseline en la rama: typecheck 0, 1202/1202 tests.
- L8 · T1 ejecutada el 2026-12-19 (`64d1b52`): `lib/interior-panel-inputs.ts` (152 líneas) reúne los
  tipos de insumos y los helpers puros (`resolveInteriorInputs`, `stepLabel`, `pointCount`,
  `manualPower`, `roomLabel`) y re-exporta los tipos que ya tenían dueño (`InstallationType`,
  `SurgeType`, `DifferentialType`, `DifferentialDevice`); `components/interior-panel.tsx` baja de
  1269 a 1118 líneas; importadores actualizados (`interior-administrative-card`, `load-calculator`,
  `use-project-persistence`) y comentario de `lib/dwelling-explanation.ts`. 6 tests re-anclados
  (`interior-administrative:121-122`, `housing-room-circuits:72`, `circuit-enabled:32-36`,
  `di-protection-select:114`, `iga-derivation:119`) y nuevo `tests/interior-panel-inputs.test.mjs`
  (7 tests). `doesNotMatch` 218 antes y después; `doesNotMatch(calc` 34 antes y después. Gate verde:
  typecheck 0, 1209/1209 tests, `next build`, `pnpm e2e` 12/12. Anclajes nuevos para T2/T3 en la
  tabla. Siguiente: T2 (hook de drag).
- L9 · T2 ejecutada el 2026-12-19 (`f076e9f`): `components/use-differential-drag.ts` (87 líneas) con
  el drag pointer-only; `components/interior-panel.tsx` baja de 1118 a 1057 líneas. El hook conserva
  `bindDrag`/`bindDragPreview`/`dragThreshold`, `data-over` y la limpieza al desmontar; el panel
  mantiene `startCircuitDrag` en los dos chips y `data-differential-target` en las filas. 1 test
  re-anclado (`differentials.test.mjs:105-121`: las aserciones del gesto leen el hook; las de la
  tabla/pool siguen en el panel). `doesNotMatch` 218/34 sin cambios. Gate verde: typecheck 0,
  1209/1209 tests, `next build`, `pnpm e2e` 12/12. Anclajes nuevos para T3 en la tabla. Siguiente:
  T3 (subcomponentes de secciones).
- L10 · T3 ejecutada el 2026-12-19 (`2cc1e1d`): `InteriorPanelBody` se reparte en
  `components/interior-panel-settings.tsx` (190 líneas: contratación, protecciones,
  sobretensiones, canalización, `InteriorConductorField`, `PanelSection`),
  `components/interior-circuits-section.tsx` (428: tabla de circuitos, C4 y diferenciales),
  `components/interior-rooms-section.tsx` (174: estancias y `RoomPointField`),
  `components/housing-circuit-table-dialog.tsx` (70: diálogo de la tabla 1),
  `components/interior-panel-format.ts` (20: `fmt`/`fmtDec`/`fmt2`) y
  `components/interior-circuit-colors.ts` (18: `CIRCUIT_ROW_TINT`).
  `components/interior-panel.tsx` queda en 396 líneas (desde 1269 al empezar la fase; 1057 tras
  T2): conserva la lógica derivada, la cabecera, la composición y los avisos/requisitos/pasos.
  22 tests re-anclados a los nuevos dueños, `power-units` suma las tres secciones con potencia a
  `UI_POWER_FILES`, y `doesNotMatch` 218 antes/después (`doesNotMatch(calc` 34/34). Gate verde:
  typecheck 0, 1209/1209 tests, `next build`, `pnpm e2e` 12/12. Siguiente: T4 (tipos de
  `line-modules` a `lib/`).
- L11 · T4 ejecutada el 2026-12-19 (`792c19e`): `lib/line-state.ts` pasa a 213 líneas y define
  `InstallationMethod`, `Insulation`, `GroupingLayout`, `LineState` y `TableKey`; la constante
  `CONDUCTOR_COLORS` con `ConductorColor` y `ResultElement` vive en `lib/line-conductor-colors.ts`
  (29 líneas, con test propio `tests/line-conductor-colors.test.mjs`). `ExplanationMode` queda con
  una sola definición en `lib/explanation-mode.ts` (se quitó la copia de `line-modules.tsx`, que la
  re-exporta). `lib/project-model.ts`, `lib/calculation-explanations.ts`,
  `lib/line-state.ts` y `components/use-project-persistence.ts` importan desde `lib/`; no quedan
  imports `lib → components`. `components/line-modules.tsx` queda en 1005 líneas (era 1064) y
  re-exporta los tipos para no romper a sus consumidores de UI. 2 tests re-anclados
  (`line-modules.test.mjs`): la definición de colores lee el módulo nuevo y las claves de
  `TableKey` leen `lib/line-state.ts`. `doesNotMatch` 218/34 sin cambios. Gate verde: typecheck 0,
  1210/1210 tests, `next build`, `pnpm e2e` 12/12. Siguiente: T5 (partir `line-modules`).
- L12 · T5 ejecutada el 2026-12-19 (`f398774`): `components/line-modules.tsx` queda en 13 líneas como
  fachada que re-exporta tipos y símbolos (los consumidores no-test `rail-result`,
  `load-calculator` e `interior-panel-settings` no cambian de import). Nuevas piezas por
  responsabilidad: `components/line-fields.tsx` (495: `FieldRow`, `PanelSection`, `NumberField`,
  `ProtectionSelect`, `ConductivityField`, `PowerFromForecastField`, `SelectField`, `dropOptions`,
  `DropField`, `LineSectionField`, `InstallationFields`, `LgaInsulationField`, `InsulationField`),
  `components/line-results.tsx` (73: `PHASES`, `colorRule`, `ConductorList`,
  `lgaResultElements`, `diResultElements`), `components/line-panels.tsx` (245: `computeLine`,
  `formatLimit`, `InstallationField`, `LgaPanel`, `DiPanel`), `components/line-tables-dialog.tsx`
  (228: `SimpleTable`, `LineTablesDialog`) y `components/line-format.ts` (2: `fmt`, con test propio
  `tests/line-format.test.mjs`). 19 tests re-anclados a los nuevos dueños (`line-modules`,
  `line-panel-order`, `di-protection-select`, `line-derived-fields`, `lga-di-wiring`, `source-notes`,
  `design-tokens`, `power-units`, `hallmark-ui-audit`, `contrast`, `conductivity`, `device-label`,
  `installation-config`, `explanation-mode`, `line-section-override`, `iga-derivation`,
  `interior-conductor`, `di-card-columns`, `rail-result`); las negativas que cubrían el módulo
  entero leen la unión de las cuatro piezas. `UI_POWER_FILES` reemplaza `line-modules` por
  `line-fields` + `line-panels`. `doesNotMatch` 218 antes y después (`doesNotMatch(calc` 34/34),
  1211/1211 tests. Gate verde: typecheck 0, `next build`, `pnpm e2e` 12/12. Siguiente: T8
  (partir `TabsContent` de `load-calculator.tsx`; T6/T7 ya estaban en `31dc8d9`).
- L13 · T8 ejecutada el 2026-12-19 (`03a847e`): `components/load-calculator.tsx` baja de 1319 a 1144
  líneas; los tipos de fila y `CalculationSettings` viven en `components/load-calculator-types.ts`
  (33) y cada `TabsContent` se monta con su componente: `components/resumen-tab.tsx` (74),
  `components/cargas-tab.tsx` (256; incluye `SectionTitle`, `Metric`, `DwellingNamesField`,
  `LabeledInput`, `LightingTable`, `ServiceTable` y `EditableTable`), `components/lga-tab.tsx`
  (43), `components/di-tab.tsx` (105), `components/interiores-tab.tsx` (42),
  `components/esquema-tab.tsx` (28) y `components/administrativos-tab.tsx` (32). El estado, los
  efectos y los diálogos siguen en la calculadora para T9; se quitaron los imports que quedaron sin
  uso. 25 archivos de test re-anclados (las negativas de alcance de toda la calculadora leen la
  unión mediante `tests/calculator-source.mjs`; `power-units` cuenta `powerUnit` en las cinco
  pestañas que lo consumen; `UI_POWER_FILES` y los audits siguen cubriendo las piezas nuevas).
  `doesNotMatch` 218 antes y después; 1211/1211 tests. Gate verde: typecheck 0, `next build`,
  `pnpm e2e` 12/12. Siguiente: T9 (agrupar los 40 `useState` y efectos en hooks por dominio,
  conservando el orden exacto).
