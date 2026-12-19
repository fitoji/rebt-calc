# Plan de refactor — `react-doctor/no-high-complexity-react-function` (9)

Estado: pendiente.  
Origen: React Doctor reporta 9 funciones React/hook con complejidad por encima del umbral (cyclomatic o cognitive > 15).

Métricas de esta tabla: scan del **2026-12-19** (post fixes de `dangerous-html-sink`, `js-set-map-lookups`, `js-hoist-intl`, `exhaustive-deps`). Re-medir antes de ejecutar cada pase.

## Objetivo

Bajar complejidad **sin cambiar comportamiento**.

Regla de oro (misma regla del check): extraer ramas de render a componentes y lógica cohesionada a hooks; **no** partir por partir si la indirección queda peor. Mantener estado, orden de hooks, eventos e interfaces.

### Cómo baja el número (importante)

La regla **no** carga la complejidad de callbacks anidados a la función React dueña. Por eso lo que efectivamente baja la métrica es sacar ramas del **cuerpo** de la función:

- JSX condicional → componentes hijos.
- `if` / ternarios / mapeos con condicionales → hooks o funciones puras fuera del componente.

Reordenar el mismo JSX o mover lógica a un callback anidado **no** cambia el número.

## Paso 0 — Prerrequisito bloqueante (no es refactor)

`main` **no** tiene el refactor de fase 5 T5–T8 (`components/*-tab.tsx`, split de `line-modules`, etc.). Ese trabajo está en `origin/fase5-refactor-ui` (`03a847e` T8, `f398774` T5). Diferencia actual `HEAD` vs `origin/fase5-refactor-ui` en `components/lib/app`: **41 archivos, +1882 / −1472**.

Acción: mergear `origin/fase5-refactor-ui` en `main` (trae el refactor y conserva los fixes de React Doctor; hay conflictos esperados en `load-calculator.tsx`, `line-modules.tsx`, `use-tab-reorder.ts`, `project-summary.tsx`, `documentation-panel.tsx`, `use-project-persistence.ts`, `interior-panel.tsx` y varios `lib/*`).

Después: **re-escanear**. Es probable que `LoadCalculator` (74/74) y `NodeDetail`/`ProjectSummary` cambien de métrica, y que parte de los pases de abajo queden sin trabajo.

## Orden recomendado (de menor a mayor riesgo)

| Pase | Archivo / función | Métrica actual | Riesgo | Qué extraer (concreto) |
|---|---|---:|---|---|
| 1 | `app/requisitos/page.tsx` · `RequisitosPage` | 13 / 24 / prof. 3 | Bajo | Ya tiene `useRequisitosState` y `useRequisitosDerived` (bajó de 16/27, sigue sobre umbral). Siguiente corte: componentes de presentación `RequisitosVerdict`, `RequisitosWhy`, `RequisitosInspectionTable`, `RequisitosSource` — mapean a las secciones `veredicto-title`, `porque-title`, `tabla-title`, `fuente-title`. JSX puro con datos ya calculados. La página queda como orquestación. |
| 2 | `components/project-summary.tsx` · `ProjectSummary` | 16 / 15 / 1 | Bajo | Extraer bloques de UI: `SummaryDocumentKind` (section "Tipo de documento exigible"), `SummaryLoads`, `SummaryDetail` (section "Detalle del proyecto"). El estado local (`selected`, `openPanels`, `openMetric`) queda en `ProjectSummary`; los bloques reciben props. Sin hooks nuevos. |
| 3 | `components/meter-center-card.tsx` · `MeterCenterCard` | 18 / 20 / 2 | Bajo | Extraer `useMeterCenterForm(center, allowIndividual, suggestedMeters)` para `effective/individual/assemblyItems/choosePlacement/limits`. Separar render en `MeterCenterPlacementFields` y `MeterCenterResult`. Mantener `onChange` como única salida. |
| 4 | `components/interior-panel-settings.tsx` · `InteriorSettingsSections` | 16 / 16 / 2 | Bajo | La complejidad viene de ternarios inline en el JSX. Extraer subcomponentes por sección: `ContractingSection`, `GeneralProtectionSection`, `SurgeProtectionSection`, y la de canalización/conductor. Props explícitas, sin estado nuevo. |
| 5 | `components/elec2-preview.tsx` · `Elec2PreviewDialog` | 26 / 32 / 3 | Medio | Extraer `useElec2PdfExport({ sheet, label, fontScale, rotated, hideCajetin })`: toda la lógica de `downloadPdf` (fetch de plantilla, composición SVG, canvas, recorte, rotación, jsPDF). Extraer controles a `Elec2PreviewToolbar`. El diálogo queda como composición. Cuidado con refs y el estado `busy`. |
| 6 | `components/elec3-preview.tsx` · `Elec3PreviewDialog` | 17 / 21 / 2 | Medio | Mismo patrón que ELEC-2: `useElec3PdfExport(document, locale, ...)` y separar cabecera/acciones de la tabla. No mezclar con `Elec3Sheet` (responsabilidades distintas). |
| 7 | `components/unifilar-diagram.tsx` · `NodeDetail` | 21 / 22 / 2 | Medio | Extraer `buildNodeDetailRows({ node, line, res, derivation })` (función pura, fuera del componente) para armar `rows/issues/devices`. `NodeDetail` queda como render de tabla/lista. No tocar el cálculo de `unifilar`; solo presentación. Re-medir después del paso 0. |
| 8 | `data/memoria_tecnica/src/components/Elec3Sheet.tsx` · `Elec3Sheet` | 20 / 28 / 2 | Medio | **Ojo: no es la app Next.** Es otro sub-proyecto (Vite, UI en catalán, su propio `App.tsx`, solo se importa a sí mismo). Decidir primero si entra en el scope. Si entra: separar por bloques de hoja (cabecera, tabla principal, pie) y mover condicionales de celdas a helpers puros (`formatCell`, `rowSections`). |
| 9 | `components/load-calculator.tsx` · `LoadCalculator` | 74 / 74 / 2 | Alto | **No atacar antes del paso 0.** Si el merge de T5/T8 no lo deja bajo umbral, ir por cortes verticales, un commit por corte: (1) `useLoadCalculatorDerived(...)` (los `useMemo` de resultados y rail); (2) `useLoadCalculatorActions(...)` (handlers: load/save/example/reset/navigate); (3) extraer el rail inline `<aside id="project-rail">` a un componente `CalculatorRail` (hoy la lógica vive en `RailResult` + `RailGroup` de `components/rail-result`); (4) extraer el contenedor de pestañas. Requisito: mantener la forma del estado y las props que consume `useProjectPersistence`. |

## Criterios de aceptación por pase

- `npm run typecheck` en verde.
- `npm test` (`node --test "tests/*.test.mjs"`, 125 archivos) en verde — es la red para “sin cambio de comportamiento”.
- `npx react-doctor@latest --verbose`: el finding de **ese archivo desaparece** (no alcanza con “no subir el conteo”).
- Sin cambios de comportamiento visibles: mismos textos, mismos handlers, mismo orden de render.
- No mover estado hacia arriba/abajo “porque sí”; solo extraer lo que ya es una unidad clara.
- Un commit por pase (o por subcorte en el 9).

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

- Paso 0: mediano, con conflictos de merge; es lo primero.
- Pases 1–4, 7: chicos (1 sesión corta).
- Pases 5–6: medianos (cuidado con export PDF).
- Pase 8: mediano, y con decisión de scope previa.
- Pase 9: grande; en 3–4 commits tipo PR, no en uno.
