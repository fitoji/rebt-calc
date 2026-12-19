# Plan de refactor — `react-doctor/no-high-complexity-react-function` (9)

Estado: **pases 1–7 y 9 cerrados; pase 8 fuera de scope**.  
Origen: React Doctor reportaba 9 funciones React/hook con complejidad por encima del umbral (cyclomatic o cognitive > 15).

Resultado del último scan: **68/100, 65 issues**; queda **1** finding en la regla: `data/memoria_tecnica/src/components/Elec3Sheet.tsx` (otro sub-proyecto).

## Objetivo

Bajar complejidad **sin cambiar comportamiento**.

Regla de oro (misma regla del check): extraer ramas de render a componentes y lógica cohesionada a hooks; **no** partir por partir si la indirección queda peor. Mantener estado, orden de hooks, eventos e interfaces.

### Cómo baja el número (importante)

La regla **no** carga la complejidad de callbacks anidados a la función React dueña. Por eso lo que efectivamente baja la métrica es sacar ramas del **cuerpo** de la función:

- JSX condicional → componentes hijos.
- `if` / ternarios / mapeos con condicionales → hooks o funciones puras fuera del componente.

Reordenar el mismo JSX o mover lógica a un callback anidado **no** cambia el número.

## Paso 0 — Prerrequisito bloqueante ✅ hecho (commit `54b8750`)

`main` no tenía el refactor de fase 5 T5–T8 (`components/*-tab.tsx`, split de `line-modules`, etc.), que vivía en `origin/fase5-refactor-ui`.

Resuelto: merge de `origin/fase5-refactor-ui` en `main` (`54b8750`). Conflictos: `package.json` (se conserva `0.8.2`) y `components/line-modules.tsx` (queda como barrel de re-exports). Los fixes de React Doctor que vivían en el `line-modules` viejo se re-aplicaron en los archivos nuevos: `PERCENT_FORMAT` en `components/line-fields.tsx` y deps de `powerUnit` en `components/line-panels.tsx`.

Resultado del re-scan: `LoadCalculator` bajó de 74/74 a 52/53; el resto no cambió.

## Pases

| Pase | Archivo / función | Métrica inicial | Estado | Cómo se resolvió |
|---|---|---:|---|---|
| 1 | `app/requisitos/page.tsx` · `RequisitosPage` | 13 / 24 / 3 | ✅ `6e7da83` | Componentes locales: `RequisitosIntro`, `RequisitosMissing`, `RequisitosVerdict`, `RequisitosWhy`, `RequisitosInspection` (+ `…Verdict`/`…Deciding`/`…Table`), `RequisitosGroupsTable`, `RequisitosSource`. |
| 2 | `components/project-summary.tsx` · `ProjectSummary` | 16 / 15 / 1 | ✅ `ea7a090` | `SummaryDocumentKind`, `SummaryMetrics`, `SummaryPowerDistribution`, `SummaryLgaDetail`, `SummaryDerivationsDetail`, `SummaryReviewPanel`, `SummaryDocumentationRows`, `SummaryDeclaredCriteria`, `SummaryDetail`. Estado (`selected`, `openPanels`) queda en `ProjectSummary`. |
| 3 | `components/meter-center-card.tsx` · `MeterCenterCard` | 18 / 20 / 2 | ✅ `a9a99b0` | Hook `useMeterCenterForm` + `MeterCenterHeader`, `MeterCenterPlacementFields`, `MeterCenterProblems`, `MeterCenterResult`, `MeterCenterEvaluationNotes`, `MeterCenterSource`. |
| 4 | `components/interior-panel-settings.tsx` · `InteriorSettingsSections` | 16 / 16 / 2 | ✅ `d969af8` | `ContractingSection`, `GeneralProtectionSection`, `SurgeProtectionSection`, `ConduitSection`. |
| 5 | `components/elec2-preview.tsx` · `Elec2PreviewDialog` | 26 / 32 / 3 | ✅ `0e466dc` | `useElec2PdfExport`, `Elec2SurgeWarning`, `Elec2PreviewToolbar`, `Elec2SheetStage`. `Elec2SheetStage` seguía sobre umbral (13/20) → estilos a `stageFrameStyle` / `sheetLayerStyle`. |
| 6 | `components/elec3-preview.tsx` · `Elec3PreviewDialog` | 17 / 21 / 2 | ✅ `c791aca` | `useElec3Exports`, `Elec3PreviewHeader`, `Elec3PreviewTable`, `Elec3PreviewNotes`. |
| 7 | `components/unifilar-diagram.tsx` · `NodeDetail` | 21 / 22 / 2 | ✅ `1896d22` | `nodeDetailRows`, `nodeDetailTitle` y constantes de clase fuera del componente. |
| 8 | `data/memoria_tecnica/src/components/Elec3Sheet.tsx` · `Elec3Sheet` | 20 / 28 / 2 | ⏸ fuera de scope | **No es la app Next:** es otro sub-proyecto (Vite, UI en catalán, su propio `App.tsx`, solo se importa a sí mismo). Si algún día entra: separar por bloques de hoja (cabecera, tabla principal, pie) y mover condicionales de celdas a helpers puros (`formatCell`, `rowSections`). |
| 9 | `components/load-calculator.tsx` · `LoadCalculator` | 52 / 53 / 2 | ✅ `3474c06` | `LoadCalculatorHeader`, `LoadCalculatorSaveStatus`, `LoadCalculatorTabBar`, `LoadCalculatorRail`, `LoadCalculatorDialogs`; ramas sueltas del cuerpo a helpers puros (`resolveEffectiveId`, `resolveDerivationSelection`, `resolveDiReport`, `resolveLgaSections`, `railTabValue`). |

## Criterios de aceptación por pase

- `npm run typecheck` en verde.
- `npm test` (`node --test "tests/*.test.mjs"`, 125 archivos) en verde — es la red para “sin cambio de comportamiento”.
- `npx react-doctor@latest --verbose`: el finding de **ese archivo desaparece** (no alcanza con “no subir el conteo”).
- Sin cambios de comportamiento visibles: mismos textos, mismos handlers, mismo orden de render.
- No mover estado hacia arriba/abajo “porque sí”; solo extraer lo que ya es una unidad clara.
- Un commit por pase (o por subcorte en el 9).

## Nota sobre los tests

La suite fija estructura de código con regex y slices de archivo (`read('components/load-calculator.tsx')` y similares). Al extraer JSX a componentes hay tests que necesitan actualizar sus anclas o reconocer que el bloque se movió a un componente del mismo archivo. Pasó en:

- Merge del paso 0 (`54b8750`): `tests/clear-reset.test.mjs`, `tests/project-info-dialog.test.mjs` (aserciones sobre `useState(defaultLineState(...))` y `reader.onload`).
- Pase 9 (`3474c06`): `tests/project-rail.test.mjs`, `tests/rail-result.test.mjs`, `tests/rail-toggle.test.mjs`, `tests/width-toggle.test.mjs`, `tests/import-json-project.test.mjs`, `tests/interior-administrative.test.mjs`.

Se preservó la intención de cada aserción (p.ej. rail dentro de `<Tabs>` después de los paneles, control fuera del tablist), cambiando solo el ancla. Ver `docs/nota-tests-fuente.md` para el análisis y el follow-up.

## Verificación mínima por tipo

- Pases 1–4, 7: suite + typecheck + revisar la vista afectada manualmente.
- Pases 5–6: además, probar abrir el preview y exportar el PDF (flujo crítico).
- Pase 8: smoke del sub-proyecto `data/memoria_tecnica` por separado.
- Pase 9: smoke manual completo (cargas → LGA/DI → cuadros → esquema → administrativos → guardar/cargar ejemplo).

## Qué NO hacer

- No deshabilitar la regla ni meter `// react-doctor-ignore`.
- No convertir `LoadCalculator` en 20 archivos sin criterio; cada extracción debe tener nombre de dominio.
- No cambiar contratos de props públicos de componentes compartidos sin revisar todos los usos.
- No mezclar este refactor con cambios funcionales.
- No ejecutar ningún pase sin haber re-medido después del paso 0.

## Estimación honesta

- Paso 0: hecho.
- Pases 1–4, 7, 9: hechos.
- Pase 8: pendiente de decisión de scope.
