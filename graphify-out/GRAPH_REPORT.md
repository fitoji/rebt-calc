# Graph Report - electro-calculos  (2026-12-03)

## Corpus Check
- 237 files · ~294,525 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 14 file(s) not represented in the graph (top: (none) 7, .css 3, .pptx 2)

## Summary
- 2383 nodes · 5404 edges · 138 communities (104 shown, 34 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 174 edges (avg confidence: 0.81)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `8bf0a358`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- calculation-explanations.mjs
- ref_node_assert
- load-calculator.tsx
- housing-points.mjs
- elec3-doc.mjs
- UnifilarDiagram.tsx
- memoria_tecnica/package.json
- esquema-unifiliar/package.json
- unifilar-diagram.tsx
- requisitos/page.tsx
- line-modules.tsx
- index.ts
- housing-circuits.mjs
- interior-administrative-card.tsx
- line-sizing.mjs
- elec3.mjs
- elec3-canalizacion.test.mjs
- isRecord
- installation-config.test.mjs
- dependencies
- normative-tables.mjs
- rail-result.tsx
- elec3-preview.tsx
- interior-panel.tsx
- elec3-pdf.mjs
- interior-administrative.test.mjs
- calculator-storage.test.mjs
- ref_node_test
- project-model.mjs
- elec2-sheet.tsx
- documentation-inputs.test.mjs
- project-documentation.test.mjs
- administrative-panel.test.mjs
- capture-help-shots.mjs
- compilerOptions
- meter-center-card.tsx
- compilerOptions
- documentation-panel.tsx
- compilerOptions
- layout.tsx
- components.json
- Desarrollo del cálculo (desglose P1–P5 con fórmulas)
- service-loads.test.mjs
- compilerOptions
- steps
- interior-circuits.mjs
- compilerOptions
- compilerOptions
- Elec3Document
- package.json
- Tab bar component
- chart.tsx
- ELEC-3 por vivienda (PDF y Word)
- Memoria tecnica deliverable
- requisitos-page.test.mjs
- theme.test.mjs
- power-units.mjs
- rail-result.test.mjs
- Card de datos administrativos por vivienda en la pestaña Administrativos
- Animation plans index
- dialog-a11y-regression.test.mjs
- calculator-storage.mjs
- ELEC-3 hoja 1 · derivaciones y circuitos
- use-tab-reorder.ts
- Circuitos de vivienda · tabla 1 de la ITC-BT-25
- app-loading.tsx
- NormativeRegistry
- scripts
- pnpm-workspace.yaml
- excel
- MCP Excel Server
- ElectrificationGrade
- C4 subdivision opcional en circuitos de la vivienda
- CLAUDE.md references AGENTS.md
- esquema-unifiliar/tsconfig.json
- memoria_tecnica/tsconfig.json
- LGA · Línea General de Alimentación (ITC-BT-14)
- next.config.mjs
- LineSizing
- postcss.config.mjs
- Local-first promise
- ELEC-2 reference material
- DI ITC-BT-15
- ITC-BT-10 P1-P4 values
- Esquema unifilar · exportacion y memoria tecnica
- Pagina de ayuda con documentacion de uso
- ICP en calibre normalizado
- Cargar proyecto desde JSON
- Project-wide load, LGA and DI calculation
- lib/line-sizing.mjs: motor de dimensionado de líneas
- Convencion: las tablas normativas no se nombran en las etiquetas
- ExternalWiki
- Vite + React + TS scaffold
- React Table Transformation scaffold
- CPR / FACEL cable
- FENIE user annex
- ELEC-3 en .doc (Word 97-2003) con los valores completados
- Objetivo: adaptar la vista ELEC-3 al formulario oficial
- ELEC-3 por vivienda desde la pestaña Cuadros
- LGA + DI modules on real ITC-BT-19 tables
- Cargar ejemplo con reset completo de lineas
- Serie de ICP normalizada (1,5 · 3 · 3,5 · 5 · 7,5 · 10 · 16 · 20 · 25 · 32 · 40 · 50 · 63 A)
- meter-center.mjs
- hallmark-ui-audit.test.mjs
- Circuitos de vivienda · tabla 1 de la ITC-BT-25
- normative-tables.mjs
- line-state.mjs
- Tokens de movimiento (--ease-out, --ease-in-out, --ease-pop, --dur-fast/base/slow)
- MemoriaTramosTable.tsx
- Clasificación proyecto vs memoria técnica de diseño (ITC-BT-04 §3/§4)
- Tokens de movimiento (plan 001: --ease-out, --dur-*, --ease-pop)
- di-protection-select.test.mjs
- Five calculation modules
- contrast.test.mjs
- Imagen de marcador de posición (SVG con icono de imagen sobre fondo gris)
- Board de referencia del design system
- Principio: extender por bloque normativo
- Herramienta MCP read_excel
- Icono de marca: rayo cian sobre fondo #020617
- Símbolo unifilar de interruptor diferencial (IDif 40 A / 30 mA)
- Reglas de agente para la versión de Next.js del proyecto
- Verificaciones de combinaciones de la ITC-BT-16
- housingIga y maxAdmissiblePowerW en la derivación
- meter-center-card.tsx
- gammaFor
- elec3-xlsx.test.mjs
- interior-conductors.mjs
- housing-circuit-power.test.mjs
- explanation-mode.test.mjs
- clear-reset.test.mjs

## God Nodes (most connected - your core abstractions)
1. `LoadCalculator()` - 151 edges
2. `InteriorPanelBody()` - 77 edges
3. `formatPower()` - 44 edges
4. `Button()` - 34 edges
5. `dwellingDocumentInput()` - 33 edges
6. `sizeLine()` - 30 edges
7. `InteriorCircuitsPanel()` - 29 edges
8. `isRecord()` - 27 edges
9. `housingCircuitsFor()` - 26 edges
10. `DiPanel()` - 25 edges

## Surprising Connections (you probably didn't know these)
- `DGMP de la vivienda (IGA, ICP, diferenciales)` --conceptually_related_to--> `Cuadros · DGMP de vivienda y cuadro interior`  [INFERRED]
  odd/tasks/instalaciones-interiores.md → README.md
- `dwellingDocument()` --calls--> `buildDwellingDocument()`  [EXTRACTED]
  tests/elec3-xlsx.test.mjs → lib/elec3.mjs
- `handleFile()` --calls--> `readCalculatorExport()`  [EXTRACTED]
  data/memoria_tecnica/src/components/Elec3Sheet.tsx → lib/elec3.mjs
- `Card «Formas de contadores» (ITC-BT-16)` --conceptually_related_to--> `LGA · Línea General de Alimentación (ITC-BT-14)`  [INFERRED]
  odd/tasks/centralizacion-contadores.md → README.md
- `CPR y Guías FACEL · designación de cable` --conceptually_related_to--> `LGA · Línea General de Alimentación (ITC-BT-14)`  [INFERRED]
  docs/fuentes-normativas.md → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Animation improvement plans** — plans_001_motion_tokens, plans_002_tabs_sin_jank, plans_003_overlays_y_press, plans_004_acordeon, plans_005_didactico_y_reduced_motion, plans_006_feedback_destino_drag, plans_007_indice_guia_detalles [EXTRACTED 1.00]
- **El documento ELEC-3 y su cobertura campo por campo** — data_documentacion_elec3_model_memoria_tecnica_2024_hoja_1_derivaciones, data_documentacion_elec3_model_memoria_tecnica_2024_hoja_2_datos_generales, odd_tasks_elec3_cobertura_hoja_1_cobertura, odd_tasks_elec3_cobertura_hoja_2_cobertura, odd_tasks_elec3_por_vivienda_build_dwelling_document [EXTRACTED 1.00]
- **Contrato del impreso ELEC-3 (hojas, columnas, cabeceras e i18n)** — odd_tasks_elec3_formato_original_formulario_elec3, odd_tasks_elec3_formato_original_hoja1, odd_tasks_elec3_formato_original_hoja2, odd_tasks_elec3_formato_original_elec3_columns, odd_tasks_elec3_formato_original_elec3_header_groups, odd_tasks_elec3_formato_original_elec3_text [EXTRACTED 1.00]
- **Módulos de la aplicación (previsión, LGA, DI, cuadros, esquema, administrativos)** — readme_prevision_de_cargas, readme_lga_itc_bt_14, readme_di_itc_bt_15, readme_cuadros, readme_esquema_unifilar, readme_administrativos [EXTRACTED 1.00]
- **Product principles** — product_normative_traceability, product_one_formula_one_place, product_local_first [EXTRACTED 1.00]
- **Las tres rutas de exportación del esquema unifilar** — odd_tasks_esquema_unifilar_export_ruta_a_raster, odd_tasks_esquema_unifilar_export_ruta_b_pdf_vectorial, odd_tasks_esquema_unifilar_export_ruta_c_dxf, odd_tasks_esquema_unifilar_export_escena_compartida_unifilar [EXTRACTED 1.00]
- **Administrative fields flow from panel to derivation** — odd_tasks_administrativos_por_vivienda_administrativefields, odd_tasks_administrativos_por_vivienda_administrativepanel, odd_tasks_datos_administrativos_derivationadministrative [INFERRED 0.75]
- **C4 subdivision modes and circuit pair** — odd_tasks_c4_subdivision_circuitc4, odd_tasks_c4_subdivision_c4mode, odd_tasks_c4_subdivision_c4pair [INFERRED 0.75]
- **ITC-BT calculation blocks** — docs_fuentes_normativas_itc_bt_10, docs_fuentes_normativas_lga, docs_fuentes_normativas_di, docs_fuentes_normativas_tt [INFERRED 0.75]
- **Flujo del aviso no bloqueante de electrificación elevada** — odd_tasks_aviso_electrificacion_elevada_regla_electrificacion_elevada, odd_tasks_aviso_electrificacion_elevada_requiredgradefor, odd_tasks_aviso_electrificacion_elevada_electrificationgradewarning, odd_tasks_aviso_electrificacion_elevada_sonner, odd_tasks_aviso_electrificacion_elevada_disparadores_por_puntos [INFERRED 0.85]
- **Cadena de emisión del documento ELEC-3** — odd_tasks_elec3_formato_original_elec3_columns, odd_tasks_elec3_formato_original_elec3_i18n, odd_tasks_elec3_documento_doc_elec3_document, odd_tasks_elec3_documento_doc_build_elec3_doc [INFERRED 0.85]
- **Dimensionado normativo de líneas LGA y DI** — odd_tasks_lga_di_line_sizing_engine, odd_tasks_lga_di_cable_tables, odd_tasks_line_sizing_norm_lga_minimum_section, odd_tasks_line_sizing_norm_conductivity_gamma, odd_tasks_lga_di_trazabilidad_drop_percent_in [INFERRED 0.85]
- **Dimensionado de sección de conductor y protección** — public_ayuda_di_panel_derivacion_individual, public_ayuda_di_panel_resultado_di, public_ayuda_lga_panel_linea_general_alimentacion, public_ayuda_lga_panel_resultado_lga, public_ayuda_tablas_modal_tablas_referencia [INFERRED 0.85]
- **Esquema unifilar de protecciones de la Guía BT-25 (página 6)** — public_interruptor_diferencial_idif, public_interruptor_termomagnetico_pia, public_proteccion_contra_sobretensiones_dps [INFERRED 0.85]
- **Criterios y dependencias de la serie de planes de animación** — plans_readme_planes_de_animacion, plans_readme_tokens_de_movimiento, plans_readme_orden_de_ejecucion, plans_readme_presupuesto_de_frecuencia, plans_readme_personalidad_didactica [INFERRED 0.85]
- **Previsión de cargas por secciones P1–P5** — public_ayuda_viviendas_prevision_viviendas, public_ayuda_servicios_prevision_servicios_generales, public_ayuda_locales_prevision_locales, public_ayuda_garajes_prevision_garajes, public_ayuda_irve_prevision_irve, public_ayuda_didactico_desglose_calculo [INFERRED 0.85]
- **Sistema de movimiento tokenizado y sus consumidores** — plans_001_motion_tokens_motion_tokens, plans_002_tabs_sin_jank_tab_indicator_240, plans_003_overlays_y_press_duraciones_overlays, plans_005_didactico_y_reduced_motion_step_reveal_ease_pop, plans_007_indice_guia_detalles_details_content_transition [INFERRED 0.85]
- **Componentes del esquema unifilar ELEC 2** — public_elec2_esquema_unifilar_v3_cuadro_protecciones, public_elec2_esquema_unifilar_v3_interruptor_general_q1, public_elec2_esquema_unifilar_v3_icp, public_elec2_esquema_unifilar_v3_contador_energia, public_elec2_esquema_unifilar_v3_toma_de_tierra, public_elec2_esquema_unifilar_v3_cajetin [INFERRED 0.95]

## Communities (138 total, 34 thin omitted)

### Community 0 - "calculation-explanations.mjs"
Cohesion: 0.14
Nodes (35): housingPowerItems(), CONDUIT_LABEL, currentStep(), dropStep(), explainInterior(), explainInteriorCircuits(), explainLineCalculation(), explainLoadForecast() (+27 more)

### Community 1 - "ref_node_assert"
Cohesion: 0.04
Nodes (41): component, panel, root, root, appFiles, globals, root, root (+33 more)

### Community 2 - "load-calculator.tsx"
Cohesion: 0.05
Nodes (69): Page(), DocumentationToggles(), PowerRow(), CalculationSettings, ChoiceItem, defaultSettings, Derivation, DERIVATION_LABELS (+61 more)

### Community 3 - "housing-points.mjs"
Cohesion: 0.08
Nodes (32): applyPointOverrides(), circuitsDeclaredByRooms(), countsFor(), declarableCircuits(), DECLARED_CIRCUIT_ROOM_TYPES, DECLARED_POINT_CIRCUITS, declaredPointsWarnings(), declaredPointsWarningsByRoom() (+24 more)

### Community 4 - "elec3-doc.mjs"
Cohesion: 0.16
Nodes (21): buildElec3Doc(), cell(), CELL_BORDERS, cellText(), COLUMN_WEIGHTS, columnWidths(), elec3DocFileName(), FAINT (+13 more)

### Community 5 - "UnifilarDiagram.tsx"
Cohesion: 0.08
Nodes (45): App(), loadJson(), onDrop(), onFile(), InfoPanel(), kw(), Stat(), samplePrevision (+37 more)

### Community 6 - "memoria_tecnica/package.json"
Cohesion: 0.05
Nodes (52): dependencies, exceljs@^4.4.0, lucide-react@^0.446.0, react@^18.3.1, react-dom@^18.3.1, @supabase/supabase-js@^2.57.4, @tanstack/react-table@^8.21.3, devDependencies (+44 more)

### Community 7 - "esquema-unifiliar/package.json"
Cohesion: 0.05
Nodes (46): dependencies, lucide-react@^0.446.0, react@^18.3.1, react-dom@^18.3.1, @supabase/supabase-js@^2.57.4, devDependencies, eslint@^9.9.1, @eslint/js@^9.9.1 (+38 more)

### Community 8 - "unifilar-diagram.tsx"
Cohesion: 0.06
Nodes (75): amps(), DerivationColumn(), drop, InstallationKind, KindLegend(), LineLabel(), OriginColumn(), section() (+67 more)

### Community 9 - "requisitos/page.tsx"
Cohesion: 0.06
Nodes (54): metadata, Page(), Documentation, Group, InspectionGroup, inspectionValueText(), PageState, readPowerUnit() (+46 more)

### Community 10 - "line-modules.tsx"
Cohesion: 0.07
Nodes (32): DropOption, LineDropSelect(), LineDropSelectProps, computeLine(), CONDUCTOR_COLORS, ConductorColor, DiPanel(), DropField() (+24 more)

### Community 11 - "index.ts"
Cohesion: 0.06
Nodes (34): dependencies, exceljs@^4.4.0, @modelcontextprotocol/sdk@^1.10.0, description, devDependencies, @types/node@^22.0.0, typescript@^5.7.3, exceljs (+26 more)

### Community 12 - "housing-circuits.mjs"
Cohesion: 0.07
Nodes (40): CircuitSectionSelect(), CircuitSectionSelectProps, fmt(), differentialLabel(), circuitInput(), dwellingDocumentInput(), INSTALLATION_TYPES, kw() (+32 more)

### Community 13 - "interior-administrative-card.tsx"
Cohesion: 0.10
Nodes (44): AdministrativeChange, AdministrativeInfo, AdministrativePanel(), INSTALLATION_TYPE_ITEMS, INSTALLER_FIELDS, InstallerFields(), PROJECT_TEXT_FIELDS, ProjectDataFields() (+36 more)

### Community 14 - "line-sizing.mjs"
Cohesion: 0.13
Nodes (25): admissibleCurrent(), buriedAdmissibleCurrent(), buriedSpacingFactor(), correctedAdmissibleCurrent(), groupingFactor(), groupingReduction(), layerFactor(), tubesContactAirFactor() (+17 more)

### Community 15 - "elec3.mjs"
Cohesion: 0.10
Nodes (30): buildDocument(), buildDwellingDocument(), buildRow(), canalizacion(), dropParameters(), ELEC3_COLUMNS, EMPLAZAMIENTO_FIELDS, INSTALLATION_TYPE_LABELS (+22 more)

### Community 16 - "elec3-canalizacion.test.mjs"
Cohesion: 0.19
Nodes (8): DEFAULT_ELEC3_LOCALE, ELEC3_LOCALES, ELEC3_TEXT, rowLabels, derivation, root, preview, sheet2

### Community 17 - "isRecord"
Cohesion: 0.22
Nodes (26): garageParkingSpaces(), housingSurface(), isAdministrative(), isCircuitPowerOverride(), isDeclaredPoints(), isDerivation(), isDifferentialDevice(), isElevatorRow() (+18 more)

### Community 18 - "installation-config.test.mjs"
Cohesion: 0.31
Nodes (6): INSTALLATION_SCENARIOS, limitsForInstallation(), mismatchesLimit(), calc, lines, root

### Community 19 - "dependencies"
Cohesion: 0.09
Nodes (22): dependencies, @base-ui/react@^1.5.0, clsx@^2.1.1, cn@^0.5.0, doc-codec@6.1.28, lucide-react@^1.16.0, react@^19.3.1, react-dom@^19.3.1 (+14 more)

### Community 20 - "normative-tables.mjs"
Cohesion: 0.14
Nodes (15): guideAdmissibleCurrent(), pick(), BT14_AIR_ALUMINIUM, BT14_AIR_COPPER, BT14_BURIED_ALUMINIUM, BT14_BURIED_COPPER, BT15_C_SINGLE, BT15_C_THREE (+7 more)

### Community 22 - "rail-result.tsx"
Cohesion: 0.17
Nodes (25): colorRule(), ConductorList(), ResultElement, TableKey, CargasRailCard(), CuadrosRailCard(), DiRailCard(), EsquemaRailCard() (+17 more)

### Community 23 - "elec3-preview.tsx"
Cohesion: 0.10
Nodes (36): chartConfig, chartData, DifferentialTypesDialog(), WAVE_LABELS, Waveform(), Elec2Document, Elec2PreviewDialog(), AdministrativeBlock (+28 more)

### Community 24 - "interior-panel.tsx"
Cohesion: 0.06
Nodes (48): CIRCUIT_ROW_TINT, DeclaredCircuit, DIFFERENTIAL_TYPE_ITEMS, DifferentialDevice, DifferentialType, EMPTY_INTERIOR_ADMINISTRATIVE, EmptyInteriorPanel(), fmt() (+40 more)

### Community 25 - "elec3-pdf.mjs"
Cohesion: 0.17
Nodes (11): BAND, buildElec3Pdf(), cell(), FAINT, INK, LINE, number, jspdf@^4.2.1 (+3 more)

### Community 26 - "interior-administrative.test.mjs"
Cohesion: 0.10
Nodes (22): declaredNumber(), declaredText(), installationData(), isRecord(), resolveAdministrative(), resolvedUse(), USE_BY_KIND, projectInfo (+14 more)

### Community 27 - "calculator-storage.test.mjs"
Cohesion: 0.09
Nodes (19): marksClearedProject(), NEW_PROJECT_STORAGE_KEY, opensWithExample(), setClearedProjectMark(), validatePersistedCalculatorInputs(), exportedInputs, hojaTwoProjectInfo, installerCompanyIds (+11 more)

### Community 28 - "ref_node_test"
Cohesion: 0.08
Nodes (18): getSimultaneityCoefficient(), calculator, card, modules, at(), modules, panel(), baseResult() (+10 more)

### Community 29 - "project-model.mjs"
Cohesion: 0.12
Nodes (20): igaForHousingPower(), BT14_NEUTRAL_ROWS, LGA_TUBE_DIAMETER, buildDerivations(), buildProjectSummary(), calculateProject(), createDerivation(), mergeDerivations() (+12 more)

### Community 30 - "elec2-sheet.tsx"
Cohesion: 0.17
Nodes (19): ConductorMarks(), Elec2Sheet(), number, SheetData, value(), VerticalText(), Wire(), CONTACT_OFFSET (+11 more)

### Community 31 - "documentation-inputs.test.mjs"
Cohesion: 0.08
Nodes (17): autosaveInputs, calc, CARD_LABELS, cargas, p2, P2_LABELS, p3, P3_LABELS (+9 more)

### Community 32 - "project-documentation.test.mjs"
Cohesion: 0.13
Nodes (17): CALCULATOR_SNAPSHOT_VERSION, isDefaultDocumentation(), saveCalculatorInputs(), isDefaultMeterCenter(), classifyDocumentation(), DEFAULT_DOCUMENTATION, documentKindLabel(), FLAG_KEYS (+9 more)

### Community 33 - "administrative-panel.test.mjs"
Cohesion: 0.14
Nodes (15): applyVisibleOrder(), normalizeTabOrder(), orderVisibleTabs(), TAB_ORDER_STORAGE_KEY, computeVisibleTabs(), cuadrosHasEdits(), resolveActiveTab(), TAB_ORDER (+7 more)

### Community 34 - "capture-help-shots.mjs"
Cohesion: 0.15
Nodes (14): argv, baseUrl, capture(), Devtools, findChrome(), main(), manifestPath, outDir (+6 more)

### Community 35 - "compilerOptions"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, allowJs, baseUrl, isolatedModules, jsx, lib, module (+12 more)

### Community 36 - "meter-center-card.tsx"
Cohesion: 0.14
Nodes (24): SimpleTable(), EditableTable(), csValue(), pct(), ProjectSummary(), ProjectSummaryProps, SEVERITY_MARK, SummaryCriterion (+16 more)

### Community 37 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+11 more)

### Community 38 - "documentation-panel.tsx"
Cohesion: 0.07
Nodes (25): CARD_TOGGLE_KEYS, DOCUMENTATION_CRITERIA, DocumentationGroup, DocumentationPanel(), DocumentationPatch, GROUPS, P2_POWER_KEYS, P2_TOGGLE_KEYS (+17 more)

### Community 39 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 40 - "layout.tsx"
Cohesion: 0.17
Nodes (11): dmSans, geistMono, jetbrainsMono, metadata, RootLayout(), spaceMono, viewport, Toaster() (+3 more)

### Community 41 - "components.json"
Cohesion: 0.11
Nodes (17): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+9 more)

### Community 42 - "Desarrollo del cálculo (desglose P1–P5 con fórmulas)"
Cohesion: 0.13
Nodes (22): Panel Derivación Individual (formulario), Panel Resultado DI (16 mm², elementos de la instalación), Desarrollo del cálculo (desglose P1–P5 con fórmulas), Potencia total prevista (suma de P1 a P5), Previsión de garajes (P4, tabla editable), Previsión IRVE (P5, selector de escenario con coeficientes), Panel Línea General de Alimentación (formulario), Panel Resultado LGA (70 mm², 3x70 + N35 + PE35) (+14 more)

### Community 43 - "service-loads.test.mjs"
Cohesion: 0.36
Nodes (7): ITA_POWER_KW, itaPowerW(), largestMotorIncrement(), sumServiceGeneralPowers(), calc, root, settings

### Community 44 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, declaration, declarationMap, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution (+9 more)

### Community 45 - "steps"
Cohesion: 0.12
Nodes (16): jobs, verify, name, on, pull_request, push, branches, name (+8 more)

### Community 46 - "interior-circuits.mjs"
Cohesion: 0.12
Nodes (16): BOARD_SERIES, CIRCUIT_USE_LABELS, CIRCUIT_USES, circuitInput(), DEFAULT_CIRCUIT, generalSwitchFor(), INTERIOR_DROP_LIMITS, INTERIOR_DROP_LIMITS_OWN_TRANSFORMER (+8 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+7 more)

### Community 48 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+7 more)

### Community 50 - "Elec3Document"
Cohesion: 0.15
Nodes (15): AdministrativeFields, AdministrativePanel, Datos administrativos por vivienda en su propia card, Card de centralizacion accesible fuera de la pestaña LGA, MeterCenterCard, Centralizacion de contadores · ITC-BT-16, MeterCenterEvaluation, Seccion editable por circuito en la tabla de vivienda (+7 more)

### Community 51 - "package.json"
Cohesion: 0.14
Nodes (19): devDependencies, postcss@^8.5, tailwindcss@^4.3.3, @tailwindcss/postcss@^4.3.3, @types/node@^24, @types/react@^19.3.0, @types/react-dom@^19.3.0, typescript@^7.0.2 (+11 more)

### Community 52 - "Tab bar component"
Cohesion: 0.18
Nodes (10): Proposal A: right rail, Proposal B: left sidebar, calculation explanation mode, Color token system, Fondo blueprint en rejilla, Design system HTML board, Tab bar component, Tab panel motion (+2 more)

### Community 54 - "chart.tsx"
Cohesion: 0.18
Nodes (14): ChartConfig, ChartContainer(), ChartContext, ChartContextProps, ChartLegendContent(), ChartStyle(), ChartTooltipContent(), getPayloadConfigFromPayload() (+6 more)

### Community 55 - "ELEC-3 por vivienda (PDF y Word)"
Cohesion: 0.29
Nodes (4): Usuario primario: ingeniero / proyectista, Cuadros · DGMP de vivienda y cuadro interior, ELEC-3 por vivienda (PDF y Word), Exportación PDF · JSON · Markdown · texto

### Community 56 - "Memoria tecnica deliverable"
Cohesion: 0.18
Nodes (10): Derivacio individual field, Interruptor diferencial field, ELEC-3 memoria tecnica model, Titular / emplacament fields, CTE DB-HE 6, Guia-BT-52 Anexo 2, IRVE P5 / Guia-BT-52 Anexo 2, Engineer / proyectista user (+2 more)

### Community 57 - "requisitos-page.test.mjs"
Cohesion: 0.13
Nodes (12): readState(), clearProjectData(), DOCUMENTATION_SNAPSHOT_STORAGE_KEY, loadCalculatorInputs(), loadDocumentationSnapshot(), CHECKLIST_GROUPS, FORECAST_MODULES, imports (+4 more)

### Community 58 - "theme.test.mjs"
Cohesion: 0.26
Nodes (9): isTheme(), nextTheme(), resolveInitialTheme(), THEME_STORAGE_KEY, toggleLabel(), calc, globals, layout (+1 more)

### Community 59 - "power-units.mjs"
Cohesion: 0.17
Nodes (15): buildMarkdownReport(), buildPlainTextReport(), cell(), formatDate(), displayPower(), formatPowerValue(), POWER_UNITS, powerDigits() (+7 more)

### Community 60 - "rail-result.test.mjs"
Cohesion: 0.21
Nodes (10): asideAt, calc, cardBody(), lineModules(), rail, railResult(), read(), root (+2 more)

### Community 61 - "Card de datos administrativos por vivienda en la pestaña Administrativos"
Cohesion: 0.11
Nodes (18): Card de datos administrativos por vivienda en la pestaña Administrativos, derivation.administrative como camino del dato, Franja de identidad: escalón, IGA, P máx. y diferenciales exigidos, InteriorAdministrativeFields extraído a componente propio, buildElec3Doc: generación del .doc binario del impreso, doc-codec: escritor de .doc 97-2003 en JS puro, Elec3Document como fuente única de los valores impresos, ELEC3_TEXT[locale] para los rótulos del documento (+10 more)

### Community 62 - "Animation plans index"
Cohesion: 0.27
Nodes (10): Motion tokens, Motion tokens plan, Tabs without jank plan, Overlays and press plan, Accordion plan, Didactic and reduced-motion plan, Drag feedback plan, Help index plan (+2 more)

### Community 63 - "dialog-a11y-regression.test.mjs"
Cohesion: 0.22
Nodes (6): administrativePanel, button, calc, dialog, globals, root

### Community 64 - "calculator-storage.mjs"
Cohesion: 0.25
Nodes (14): ADMINISTRATIVE_KEYS, INSTALLATION_TYPES, isEmptySnapshot(), LINE_LAYOUTS, LINE_METHODS, nonNegative(), PROJECT_INFO_KEYS, readMeterCenter() (+6 more)

### Community 65 - "ELEC-3 hoja 1 · derivaciones y circuitos"
Cohesion: 0.16
Nodes (15): ELEC-3 hoja 1 · derivaciones y circuitos, ELEC-3 hoja 2 · datos generales y administrativos, Modelo oficial G146NSIN-157-00, Starter React «React Table Transformation» de la memoria técnica, resolveAdministrative(projectInfo, derivation), Snapshot v6 de localStorage, Tab «Administrativos», Conclusión: un ELEC-3 por derivación (+7 more)

### Community 66 - "use-tab-reorder.ts"
Cohesion: 0.38
Nodes (6): clamp(), Gesture, reorderFullOrder(), ReorderOptions, TAB_LABELS, useTabReorder()

### Community 68 - "Circuitos de vivienda · tabla 1 de la ITC-BT-25"
Cohesion: 0.22
Nodes (5): electrificationGradeWarning(...), housingDeclaredGrade (grado declarado en la derivación), MAX_POINTS (lib/housing-points.mjs), requiredGradeFor(...), sonner de shadcn (components/ui/sonner.tsx + <Toaster />)

### Community 69 - "app-loading.tsx"
Cohesion: 0.60
Nodes (3): Loading(), AppLoading(), Skeleton()

### Community 70 - "NormativeRegistry"
Cohesion: 0.33
Nodes (6): Documentacion exigible: proyecto o memoria tecnica de diseno (ITC-BT-04), DocumentationVerdict, Inspeccion inicial segun la ITC-BT-05 §4.1, InspectionInitial, NormativeRegistry, Registro normativo unico y validacion de los datos del proyecto

### Community 71 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, start, test, typecheck

### Community 72 - "pnpm-workspace.yaml"
Cohesion: 0.40
Nodes (4): allowBuilds, core-js, minimumReleaseAgeExclude, pmOnFail

### Community 73 - "excel"
Cohesion: 0.50
Nodes (3): EXCEL_PROJECTS_DIR, node, excel

### Community 74 - "MCP Excel Server"
Cohesion: 0.50
Nodes (4): list_projects tool, read_excel tool, MCP Excel Server, write_excel tool

### Community 76 - "ElectrificationGrade"
Cohesion: 0.50
Nodes (4): Aviso de electrificacion elevada exigida por la ITC-BT-25 §2.3.2, ElectrificationGrade, Instalaciones interiores · ITC-BT-25, InteriorInstallation

### Community 77 - "C4 subdivision opcional en circuitos de la vivienda"
Cohesion: 0.08
Nodes (24): c4Mode + c4Pair como fuente única persistida, C4 subdivision opcional en circuitos de la vivienda, C4Mode, C4Pair, CircuitC4, C4 subdividido no incrementa el número de diferenciales (Guía BT-25), Nota (8) de la tabla 1 ITC-BT-25: PIA de 16 A por circuito independiente, DifferentialTypesDialog con tabla y curva tiempo-corriente (+16 more)

### Community 78 - "CLAUDE.md references AGENTS.md"
Cohesion: 0.67
Nodes (3): Graphify usage rules, Next.js agent rules, CLAUDE.md references AGENTS.md

### Community 81 - "LGA · Línea General de Alimentación (ITC-BT-14)"
Cohesion: 0.06
Nodes (19): Prototipo Vite + React del esquema unifiliar, Panel de resultado oscuro, Normative corpus map, Corpus normativo local del REBT (507 MB, 453 archivos), CPR y Guías FACEL · designación de cable, REBT chronology, App discrepancies D1-D6, Guía-BT-52, Anexo 2 · método de previsión de cargas (+11 more)

### Community 83 - "LineSizing"
Cohesion: 0.67
Nodes (3): Trazabilidad y criterio de caida en LGA/DI, LineSizing, LGA/DI sizing corrected against the BT-14 and BT-15 guides

### Community 85 - "Local-first promise"
Cohesion: 0.50
Nodes (3): WCAG AA verified contrast, Web platform, Persistencia en localStorage sin backend

### Community 95 - "lib/line-sizing.mjs: motor de dimensionado de líneas"
Cohesion: 0.06
Nodes (38): MeterCenterCard habitable solo desde la pestaña LGA, Supuesto automático unifamiliar (single-user, DI 1,5 %), CircuitSectionSelect con UI SDK y marca de la recomendada, invalidReason y sectionOverrideWarning, recommendedSection = max(tabla 1, sección exigida por caída ≤ 3 %), sectionOverride por circuito en interior.sectionOverride, lib/cable-tables.mjs: tablas reales de la ITC-BT-19, Fórmulas de caída sin doble conteo de cos φ (+30 more)

### Community 111 - "Serie de ICP normalizada (1,5 · 3 · 3,5 · 5 · 7,5 · 10 · 16 · 20 · 25 · 32 · 40 · 50 · 63 A)"
Cohesion: 0.15
Nodes (11): Fuera de la serie: se muestra la corriente y se avisa, icpCurrentA conservada como dato de cálculo, icpRatingFor: menor calibre ≥ corriente, con tolerancia 1e-9, Serie de ICP normalizada (1,5 · 3 · 3,5 · 5 · 7,5 · 10 · 16 · 20 · 25 · 32 · 40 · 50 · 63 A), Serie moderna vs serie antigua del ICP-M, Validación todo-o-nada de la importación, Marca electrocalc-new-project retirada al cargar, readProjectExport / readInputs en calculator-storage (+3 more)

### Community 112 - "meter-center.mjs"
Cohesion: 0.07
Nodes (37): explainMeterCenter(), BASIC_MAX_SURFACE_M2, ELECTRIFICATION_GRADE_SOURCE, ELECTRIFICATION_TRIGGERS, electrificationGradeWarning(), pointOverflowReason(), requiredGradeFor(), SURFACE_FORMAT (+29 more)

### Community 113 - "hallmark-ui-audit.test.mjs"
Cohesion: 0.20
Nodes (8): allSource, calc, globals, modules, railResultCard, root, sourceFiles, tabs

### Community 114 - "Circuitos de vivienda · tabla 1 de la ITC-BT-25"
Cohesion: 0.18
Nodes (9): ELEC-2 relleno · electrificación básica, ELEC-2 relleno · electrificación elevada, Figura A de la Guía-BT-25 · protector contra sobretensiones, housingDeclaredGrade en la derivación, requiredGradeFor(...), Circuitos de vivienda · tabla 1 de la ITC-BT-25, Cuadro interior de locales y servicios generales (ITC-BT-19), DGMP de la vivienda (IGA, ICP, diferenciales) (+1 more)

### Community 116 - "normative-tables.mjs"
Cohesion: 0.09
Nodes (31): lgaResultElements(), conductorsStep(), lgaNeutralSection(), nextSectionAtLeast(), protectiveSection(), HOUSING_VOLTAGE, BT15_D_BURIED_SINGLE, BT15_D_BURIED_THREE (+23 more)

### Community 117 - "line-state.mjs"
Cohesion: 0.19
Nodes (8): groupingFor(), LGA_INSULATION, lineInputFromState(), NOMINAL_VOLTAGE, nominalVoltageFor(), COPPER_CONDUCTIVITY, root, root

### Community 118 - "Tokens de movimiento (--ease-out, --ease-in-out, --ease-pop, --dur-fast/base/slow)"
Cohesion: 0.20
Nodes (9): --ease-pop sobrescrito en el bloque didáctico, Tokens de movimiento (--ease-out, --ease-in-out, --ease-pop, --dur-fast/base/slow), .tab-dot con scale y opacity tokenizados, .tab-indicator a 240ms sin animar box-shadow, Duraciones de overlays dentro del presupuesto (200–300ms), Press del botón con scale-[0.97] asimétrico, Radio con transition-colors duration-150, Fila adoptada teñida sin movimiento (.step-chosen) (+1 more)

### Community 119 - "MemoriaTramosTable.tsx"
Cohesion: 0.10
Nodes (24): App(), Cell(), Elec3Sheet(), handleFile(), number, columnHelper, columns, formatValue() (+16 more)

### Community 120 - "Clasificación proyecto vs memoria técnica de diseño (ITC-BT-04 §3/§4)"
Cohesion: 0.22
Nodes (8): Aparcamiento con ventilación forzada exige proyecto (grupo g), Clasificación proyecto vs memoria técnica de diseño (ITC-BT-04 §3/§4), Grupo e evaluado por caja general de protección (P > 100 kW), Snapshot electrocalc-documentation-snapshot:v1, Vivienda unifamiliar > 50 kW exige proyecto (grupo f), lib/inspection.mjs: clasificador de la inspección inicial, Lista de inspección inicial de la ITC-BT-05 §4.1 (grupos a–h), «Potencia instalada» = potencia total prevista (supuesto A1)

### Community 121 - "Tokens de movimiento (plan 001: --ease-out, --dur-*, --ease-pop)"
Cohesion: 0.22
Nodes (5): AccordionPanel (components/ui/accordion.tsx), Token --ease-out, meter-center-card.tsx (acordeón «Requisitos del cuarto»), Planes de animación (auditoría sobre ffa90a2), Tokens de movimiento (plan 001: --ease-out, --dur-*, --ease-pop)

### Community 122 - "di-protection-select.test.mjs"
Cohesion: 0.20
Nodes (8): PROTECTION_SERIES, recommendedProtectionFor(), calc, di, help, modules, panel, root

### Community 123 - "Five calculation modules"
Cohesion: 0.33
Nodes (6): Export formats, Five calculation modules, README overview, localStorage persistence, Project structure, Test suite

### Community 124 - "contrast.test.mjs"
Cohesion: 0.19
Nodes (10): BLOCKS, css, luminance(), parseHex(), parseOklch(), ratio(), root, TEXT_PAIRS (+2 more)

### Community 125 - "Imagen de marcador de posición (SVG con icono de imagen sobre fondo gris)"
Cohesion: 0.40
Nodes (5): Imagen de marcador de posición (SVG con icono de imagen sobre fondo gris), Imagen de marcador de posición en blanco (JPG claro sin contenido), Logotipo de marcador de posición (SVG vectorial), Logotipo de marcador de posición (PNG), Avatar de usuario de marcador de posición (silueta de persona)

### Community 126 - "Board de referencia del design system"
Cohesion: 0.50
Nodes (3): Board de referencia del design system, Sombras card-lift y panel-lift, Tokens de radio (tab, control, card, panel)

### Community 127 - "Principio: extender por bloque normativo"
Cohesion: 0.50
Nodes (3): ITC-BT-18 · puestas a tierra (bloque futuro), Bloque futuro: cortocircuito y poder de corte, Bloque futuro: puestas a tierra

### Community 128 - "Herramienta MCP read_excel"
Cohesion: 0.67
Nodes (3): Herramienta MCP list_projects, Herramienta MCP read_excel, Herramienta MCP write_excel

### Community 129 - "Icono de marca: rayo cian sobre fondo #020617"
Cohesion: 0.67
Nodes (3): Favicon: rayo cian sobre cuadrado redondeado oscuro, Icono de marca: rayo cian sobre fondo #020617, Icono de electricidad: rayo turquesa

### Community 130 - "Símbolo unifilar de interruptor diferencial (IDif 40 A / 30 mA)"
Cohesion: 1.00
Nodes (3): Símbolo unifilar de interruptor diferencial (IDif 40 A / 30 mA), Símbolo unifilar de interruptor termomagnético (PIA 10 A), Símbolo unifilar de protección contra sobretensiones (DPS con puesta a tierra)

### Community 135 - "meter-center-card.tsx"
Cohesion: 0.12
Nodes (20): CONCENTRATED_ASSEMBLIES, LOCATION_ITEMS, MeterCenterEvaluation, MeterCenterState, PLACEMENT_CHOICE_LABELS, PLACEMENT_CHOICES, PlacementChoice, SCENARIO_LABELS (+12 more)

### Community 142 - "gammaFor"
Cohesion: 0.31
Nodes (9): ConductivityChoice, fmt(), LineConductivitySelect(), LineConductivitySelectProps, ConductivityField(), inputsStep(), gammaFor(), insulationFor() (+1 more)

### Community 144 - "elec3-xlsx.test.mjs"
Cohesion: 0.11
Nodes (27): sheet2DifferentialRows(), sheet2Rows(), address(), administrativeSheet(), arithmeticCell(), buildElec3Xlsx(), characterWidth(), ELEC3_XLSX_PARAMETERS (+19 more)

### Community 149 - "interior-conductors.mjs"
Cohesion: 0.50
Nodes (3): DEFAULT_INTERIOR_CONDUCTOR, INTERIOR_CONDUCTOR_VOLTAGE, INTERIOR_CONDUCTORS

### Community 150 - "housing-circuit-power.test.mjs"
Cohesion: 0.15
Nodes (8): CALCULATOR_INPUTS_STORAGE_KEY, readProjectExport(), readProjectInfo(), HOUSING_CIRCUIT_TABLE, baseInterior, line, rooms, root

### Community 151 - "explanation-mode.test.mjs"
Cohesion: 0.31
Nodes (6): EXPLANATION_MODE_STORAGE_KEY, EXPLANATION_MODES, explanationModeLabel(), nextExplanationMode(), resolveExplanationMode(), root

### Community 152 - "clear-reset.test.mjs"
Cohesion: 0.25
Nodes (6): defaultLineState(), calc, clearBody, lineState, root, engineDocument()

## Knowledge Gaps
- **140 isolated node(s):** `EXCEL_PROJECTS_DIR`, `node`, `React Table Transformation scaffold`, `CPR / FACEL cable`, `FENIE user annex` (+135 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 992 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **34 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@tanstack/react-table` connect `memoria_tecnica/package.json` to `MemoriaTramosTable.tsx`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **What connects `EXCEL_PROJECTS_DIR`, `node`, `React Table Transformation scaffold` to the rest of the system?**
  _140 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `calculation-explanations.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
- **Why does `ELEC3_COLUMNS` connect `elec3.mjs` to `elec3-doc.mjs`, `elec3-xlsx.test.mjs`, `elec3-canalizacion.test.mjs`, `elec3-preview.tsx`, `MemoriaTramosTable.tsx`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Should `ref_node_assert` be split into smaller, more focused modules?**
  _Cohesion score 0.03662122427158514 - nodes in this community are weakly interconnected._
- **Should `load-calculator.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.04842105263157895 - nodes in this community are weakly interconnected._
- **Should `housing-points.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.07770582793709528 - nodes in this community are weakly interconnected._