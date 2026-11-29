# Graph Report - electro-calculos  (2026-11-29)

## Corpus Check
- 225 files · ~249,526 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 13 file(s) not represented in the graph (top: (none) 6, .css 3, .pptx 2)

## Summary
- 1997 nodes · 4760 edges · 120 communities (88 shown, 32 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 63 edges (avg confidence: 0.82)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `db46aae9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- rail-result.tsx
- ref_node_assert
- load-calculator.tsx
- housing-points-overrides.test.mjs
- elec3-doc.mjs
- UnifilarDiagram.tsx
- memoria_tecnica/package.json
- esquema-unifiliar/package.json
- unifilar-diagram.tsx
- requisitos/page.tsx
- line-modules.tsx
- index.ts
- housing-circuits.mjs
- interior-circuits-panel.tsx
- meter-center-card.tsx
- elec3.mjs
- Elec3Sheet.tsx
- isRecord
- interior-conductor.test.mjs
- package.json
- normative-tables.mjs
- ref_react
- housing-circuit-power.test.mjs
- differential-types-dialog.tsx
- interior-panel.tsx
- line-sizing.mjs
- interior-administrative.test.mjs
- calculator-storage.test.mjs
- calculation-explanations.mjs
- project-model.mjs
- elec2-sheet.tsx
- documentation-inputs.test.mjs
- project-documentation.test.mjs
- administrative-panel.test.mjs
- capture-help-shots.mjs
- compilerOptions
- meter-center.mjs
- compilerOptions
- documentation-panel.tsx
- compilerOptions
- layout.tsx
- components.json
- normative-tables.test.mjs
- cable-tables.mjs
- compilerOptions
- steps
- interior-circuits.mjs
- compilerOptions
- compilerOptions
- protectiveSection
- Elec3Document
- devDependencies
- Tab bar component
- contrast.test.mjs
- chart.tsx
- circuit-section-select.tsx
- Memoria tecnica deliverable
- requisitos-page.test.mjs
- theme.test.mjs
- project-rail.test.mjs
- rail-result.test.mjs
- line-state.mjs
- Animation plans index
- dialog-a11y-regression.test.mjs
- calculator-storage.mjs
- load-explanation.test.mjs
- use-tab-reorder.ts
- line-modules.test.mjs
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
- Normative corpus map
- next.config.mjs
- LineSizing
- postcss.config.mjs
- Web platform
- ELEC-2 reference material
- DI ITC-BT-15
- ITC-BT-10 P1-P4 values
- Esquema unifilar · exportacion y memoria tecnica
- Pagina de ayuda con documentacion de uso
- ICP en calibre normalizado
- Cargar proyecto desde JSON
- Project-wide load, LGA and DI calculation
- SwitchField para todos los switches de la app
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
- elec3-preview.tsx
- elec3-canalizacion.test.mjs
- elec3-pdf.mjs
- hallmark-ui-audit.test.mjs
- explanation-mode.test.mjs
- installation-config.test.mjs
- source-note.tsx
- line-conductivity-select.tsx
- line-panel-order.test.mjs

## God Nodes (most connected - your core abstractions)
1. `LoadCalculator()` - 145 edges
2. `InteriorPanelBody()` - 73 edges
3. `formatPower()` - 42 edges
4. `Button()` - 34 edges
5. `InteriorCircuitsPanel()` - 29 edges
6. `dwellingDocumentInput()` - 29 edges
7. `isRecord()` - 27 edges
8. `sizeLine()` - 27 edges
9. `DiPanel()` - 23 edges
10. `housingCircuitsFor()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `handleFile()` --calls--> `readCalculatorExport()`  [EXTRACTED]
  data/memoria_tecnica/src/components/Elec3Sheet.tsx → lib/elec3.mjs
- `Page()` --calls--> `HelpDoc()`  [EXTRACTED]
  app/ayuda/page.tsx → components/help-doc.tsx
- `Page()` --calls--> `LoadCalculator()`  [EXTRACTED]
  app/page.tsx → components/load-calculator.tsx
- `readState()` --calls--> `loadCalculatorInputs()`  [EXTRACTED]
  app/requisitos/page.tsx → lib/calculator-storage.mjs
- `inspectionValueText()` --calls--> `formatPower()`  [EXTRACTED]
  app/requisitos/page.tsx → lib/power-units.mjs

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Animation improvement plans** — plans_001_motion_tokens, plans_002_tabs_sin_jank, plans_003_overlays_y_press, plans_004_acordeon, plans_005_didactico_y_reduced_motion, plans_006_feedback_destino_drag, plans_007_indice_guia_detalles [EXTRACTED 1.00]
- **Product principles** — product_normative_traceability, product_one_formula_one_place, product_local_first [EXTRACTED 1.00]
- **Administrative fields flow from panel to derivation** — odd_tasks_administrativos_por_vivienda_administrativefields, odd_tasks_administrativos_por_vivienda_administrativepanel, odd_tasks_datos_administrativos_derivationadministrative [INFERRED 0.75]
- **C4 subdivision modes and circuit pair** — odd_tasks_c4_subdivision_circuitc4, odd_tasks_c4_subdivision_c4mode, odd_tasks_c4_subdivision_c4pair [INFERRED 0.75]
- **ITC-BT calculation blocks** — docs_fuentes_normativas_itc_bt_10, docs_fuentes_normativas_lga, docs_fuentes_normativas_di, docs_fuentes_normativas_tt [INFERRED 0.75]

## Communities (120 total, 32 thin omitted)

### Community 0 - "rail-result.tsx"
Cohesion: 0.09
Nodes (40): colorRule(), ConductorList(), ResultElement, TableKey, CargasRailCard(), CuadrosRailCard(), DiRailCard(), EsquemaRailCard() (+32 more)

### Community 1 - "ref_node_assert"
Cohesion: 0.05
Nodes (36): defaultLineState(), root, calc, clearBody, lineState, root, root, appFiles (+28 more)

### Community 2 - "load-calculator.tsx"
Cohesion: 0.05
Nodes (62): Page(), DocumentationToggles(), PowerRow(), CircuitRow, CircuitSupply, EMPTY_INTERIOR_ADMINISTRATIVE, CalculationSettings, ChoiceItem (+54 more)

### Community 3 - "housing-points-overrides.test.mjs"
Cohesion: 0.09
Nodes (26): BASIC_MAX_SURFACE_M2, ELECTRIFICATION_GRADE_SOURCE, ELECTRIFICATION_TRIGGERS, electrificationGradeWarning(), pointOverflowReason(), requiredGradeFor(), SURFACE_FORMAT, applyPointOverrides() (+18 more)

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
Nodes (69): amps(), DerivationColumn(), drop, InstallationKind, KindLegend(), LineLabel(), OriginColumn(), section() (+61 more)

### Community 9 - "requisitos/page.tsx"
Cohesion: 0.06
Nodes (56): metadata, Page(), Documentation, Group, InspectionGroup, inspectionValueText(), PageState, readPowerUnit() (+48 more)

### Community 10 - "line-modules.tsx"
Cohesion: 0.11
Nodes (31): DropOption, LineDropSelect(), LineDropSelectProps, CONDUCTOR_COLORS, ConductorColor, DiPanel(), diResultElements(), DropField() (+23 more)

### Community 11 - "index.ts"
Cohesion: 0.06
Nodes (34): dependencies, exceljs@^4.4.0, @modelcontextprotocol/sdk@^1.10.0, description, devDependencies, @types/node@^22.0.0, typescript@^5.7.3, exceljs (+26 more)

### Community 12 - "housing-circuits.mjs"
Cohesion: 0.09
Nodes (36): differentialLabel(), circuitInput(), dwellingDocumentInput(), INSTALLATION_TYPES, kw(), lgaContext(), num(), BASIC_CIRCUIT_IDS (+28 more)

### Community 13 - "interior-circuits-panel.tsx"
Cohesion: 0.12
Nodes (35): AdministrativeChange, AdministrativeInfo, AdministrativePanel(), INSTALLATION_TYPE_ITEMS, INSTALLER_FIELDS, InstallerFields(), PROJECT_TEXT_FIELDS, ProjectDataFields() (+27 more)

### Community 14 - "meter-center-card.tsx"
Cohesion: 0.11
Nodes (28): CalculationSteps(), ExplanationStep, fmt(), CONCENTRATED_ASSEMBLIES, LOCATION_ITEMS, MeterCenterCard(), MeterCenterEvaluation, MeterCenterState (+20 more)

### Community 15 - "elec3.mjs"
Cohesion: 0.09
Nodes (27): buildDocument(), buildDwellingDocument(), buildRow(), canalizacion(), ELEC3_COLUMNS, EMPLAZAMIENTO_FIELDS, INSTALLATION_TYPE_LABELS, KIND_LABELS (+19 more)

### Community 16 - "Elec3Sheet.tsx"
Cohesion: 0.10
Nodes (24): App(), Cell(), Elec3Sheet(), handleFile(), number, columnHelper, columns, formatValue() (+16 more)

### Community 17 - "isRecord"
Cohesion: 0.24
Nodes (25): garageParkingSpaces(), housingSurface(), isAdministrative(), isCircuitPowerOverride(), isDerivation(), isDifferentialDevice(), isElevatorRow(), isFiniteNumber() (+17 more)

### Community 18 - "interior-conductor.test.mjs"
Cohesion: 0.28
Nodes (5): DEFAULT_INTERIOR_CONDUCTOR, INTERIOR_CONDUCTOR_VOLTAGE, INTERIOR_CONDUCTORS, derivation, root

### Community 19 - "package.json"
Cohesion: 0.08
Nodes (32): dependencies, @base-ui/react@^1.5.0, class-variance-authority@^0.7.1, clsx@^2.1.1, cn@^0.5.0, lucide-react@^1.16.0, react@^19.3.1, react-dom@^19.3.1 (+24 more)

### Community 20 - "normative-tables.mjs"
Cohesion: 0.10
Nodes (27): HOUSING_VOLTAGE, BT14_AIR_ALUMINIUM, BT14_AIR_COPPER, BT14_BURIED_ALUMINIUM, BT14_BURIED_COPPER, BT14_NEUTRAL_ROWS, BT15_C_SINGLE, BT15_C_THREE (+19 more)

### Community 21 - "ref_react"
Cohesion: 0.22
Nodes (5): Field(), FieldSeparator(), fieldVariants, Separator(), cn

### Community 22 - "housing-circuit-power.test.mjs"
Cohesion: 0.15
Nodes (8): loadCalculatorInputs(), readProjectExport(), readProjectInfo(), HOUSING_CIRCUIT_TABLE, baseInterior, line, rooms, root

### Community 23 - "differential-types-dialog.tsx"
Cohesion: 0.14
Nodes (25): chartConfig, chartData, DifferentialTypesDialog(), WAVE_LABELS, Waveform(), Elec2Document, Elec2PreviewDialog(), Elec3PreviewDialog() (+17 more)

### Community 24 - "interior-panel.tsx"
Cohesion: 0.07
Nodes (54): ADMINISTRATIVE_FIELDS, AdministrativeFieldSpec, EmptyAdministrativeCard(), InteriorAdministrativeCard(), InteriorAdministrativeCardProps, InteriorAdministrativeFields(), CIRCUIT_ROW_TINT, DIFFERENTIAL_TYPE_ITEMS (+46 more)

### Community 25 - "line-sizing.mjs"
Cohesion: 0.20
Nodes (17): admissibleCurrent(), buriedAdmissibleCurrent(), guideAdmissibleCurrent(), pick(), maxAdmissiblePowerW(), baseCurrent(), cableTypeFor(), chooseProtection() (+9 more)

### Community 26 - "interior-administrative.test.mjs"
Cohesion: 0.10
Nodes (22): declaredNumber(), declaredText(), installationData(), isRecord(), resolveAdministrative(), resolvedUse(), USE_BY_KIND, projectInfo (+14 more)

### Community 27 - "calculator-storage.test.mjs"
Cohesion: 0.09
Nodes (20): CALCULATOR_INPUTS_STORAGE_KEY, marksClearedProject(), NEW_PROJECT_STORAGE_KEY, opensWithExample(), setClearedProjectMark(), validatePersistedCalculatorInputs(), exportedInputs, hojaTwoProjectInfo (+12 more)

### Community 28 - "calculation-explanations.mjs"
Cohesion: 0.15
Nodes (33): PowerFromForecastField(), housingPowerItems(), currentStep(), dropStep(), explainHousingPoints(), explainInterior(), explainInteriorCircuits(), explainLineCalculation() (+25 more)

### Community 29 - "project-model.mjs"
Cohesion: 0.14
Nodes (18): igaForHousingPower(), LGA_TUBE_DIAMETER, buildDerivations(), buildProjectSummary(), calculateProject(), createDerivation(), mergeDerivations(), sourceIndex() (+10 more)

### Community 30 - "elec2-sheet.tsx"
Cohesion: 0.16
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

### Community 36 - "meter-center.mjs"
Cohesion: 0.10
Nodes (25): explainMeterCenter(), ASSEMBLIES, ASSEMBLY_LABELS, CABINET_LABELS, CABINETS, DEFAULT_METER_CENTER, evaluateMeterCenter(), FLOOR_LABELS (+17 more)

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
Cohesion: 0.18
Nodes (11): dmSans, geistMono, jetbrainsMono, metadata, RootLayout(), spaceMono, viewport, Toaster() (+3 more)

### Community 41 - "components.json"
Cohesion: 0.11
Nodes (17): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+9 more)

### Community 42 - "normative-tables.test.mjs"
Cohesion: 0.20
Nodes (10): ITA_POWER_KW, itaPowerW(), largestMotorIncrement(), sumServiceGeneralPowers(), PANEL_TABLE_KEYS, root, TABLES, calc (+2 more)

### Community 43 - "cable-tables.mjs"
Cohesion: 0.12
Nodes (21): buriedSpacingFactor(), correctedAdmissibleCurrent(), groupingFactor(), groupingReduction(), layerFactor(), tubesContactAirFactor(), tubesContactBuriedFactor(), PROTECTION_SERIES (+13 more)

### Community 44 - "compilerOptions"
Cohesion: 0.11
Nodes (17): compilerOptions, declaration, declarationMap, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution (+9 more)

### Community 45 - "steps"
Cohesion: 0.12
Nodes (16): jobs, verify, name, on, pull_request, push, branches, name (+8 more)

### Community 46 - "interior-circuits.mjs"
Cohesion: 0.16
Nodes (15): BOARD_SERIES, CIRCUIT_USE_LABELS, CIRCUIT_USES, circuitInput(), DEFAULT_CIRCUIT, evaluateBoard(), generalSwitchFor(), INTERIOR_DROP_LIMITS (+7 more)

### Community 47 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+7 more)

### Community 48 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+7 more)

### Community 49 - "protectiveSection"
Cohesion: 0.42
Nodes (7): lgaResultElements(), conductorsStep(), lgaNeutralSection(), nextSectionAtLeast(), protectiveSection(), LGA_NEUTRAL_SECTION, SECTIONS

### Community 50 - "Elec3Document"
Cohesion: 0.15
Nodes (15): AdministrativeFields, AdministrativePanel, Datos administrativos por vivienda en su propia card, Card de centralizacion accesible fuera de la pestaña LGA, MeterCenterCard, Centralizacion de contadores · ITC-BT-16, MeterCenterEvaluation, Seccion editable por circuito en la tabla de vivienda (+7 more)

### Community 51 - "devDependencies"
Cohesion: 0.13
Nodes (15): devDependencies, postcss@^8.5, tailwindcss@^4.3.3, @tailwindcss/postcss@^4.3.3, @types/node@^24, @types/react@^19.3.0, @types/react-dom@^19.3.0, typescript@^7.0.2 (+7 more)

### Community 52 - "Tab bar component"
Cohesion: 0.15
Nodes (14): Proposal A: right rail, Proposal B: left sidebar, calculation explanation mode, Color token system, Design system HTML board, Tab bar component, Tab panel motion, Mono typography in calculation (+6 more)

### Community 53 - "contrast.test.mjs"
Cohesion: 0.19
Nodes (10): BLOCKS, css, luminance(), parseHex(), parseOklch(), ratio(), root, TEXT_PAIRS (+2 more)

### Community 54 - "chart.tsx"
Cohesion: 0.22
Nodes (12): ChartConfig, ChartContainer(), ChartContext, ChartContextProps, ChartLegendContent(), ChartStyle(), ChartTooltipContent(), getPayloadConfigFromPayload() (+4 more)

### Community 55 - "circuit-section-select.tsx"
Cohesion: 0.50
Nodes (4): CircuitSectionSelect(), CircuitSectionSelectProps, fmt(), HOUSING_CIRCUIT_SECTIONS

### Community 56 - "Memoria tecnica deliverable"
Cohesion: 0.18
Nodes (10): Derivacio individual field, Interruptor diferencial field, ELEC-3 memoria tecnica model, Titular / emplacament fields, CTE DB-HE 6, Guia-BT-52 Anexo 2, IRVE P5 / Guia-BT-52 Anexo 2, Engineer / proyectista user (+2 more)

### Community 57 - "requisitos-page.test.mjs"
Cohesion: 0.17
Nodes (9): clearProjectData(), DOCUMENTATION_SNAPSHOT_STORAGE_KEY, CHECKLIST_GROUPS, FORECAST_MODULES, imports, page, root, snapshot (+1 more)

### Community 58 - "theme.test.mjs"
Cohesion: 0.26
Nodes (9): isTheme(), nextTheme(), resolveInitialTheme(), THEME_STORAGE_KEY, toggleLabel(), calc, globals, layout (+1 more)

### Community 59 - "project-rail.test.mjs"
Cohesion: 0.25
Nodes (6): asideAt, calc, lastPanelEnd, root, tabsAt, tabsEnd

### Community 60 - "rail-result.test.mjs"
Cohesion: 0.21
Nodes (10): asideAt, calc, cardBody(), lineModules(), rail, railResult(), read(), root (+2 more)

### Community 61 - "line-state.mjs"
Cohesion: 0.28
Nodes (12): computeLine(), ConductivityField(), inputsStep(), CONDUCTIVITY_CHOICES, gammaFor(), groupingFor(), insulationFor(), LGA_INSULATION (+4 more)

### Community 62 - "Animation plans index"
Cohesion: 0.27
Nodes (10): Motion tokens, Motion tokens plan, Tabs without jank plan, Overlays and press plan, Accordion plan, Didactic and reduced-motion plan, Drag feedback plan, Help index plan (+2 more)

### Community 63 - "dialog-a11y-regression.test.mjs"
Cohesion: 0.22
Nodes (6): administrativePanel, button, calc, dialog, globals, root

### Community 64 - "calculator-storage.mjs"
Cohesion: 0.25
Nodes (14): ADMINISTRATIVE_KEYS, INSTALLATION_TYPES, isEmptySnapshot(), LINE_LAYOUTS, LINE_METHODS, nonNegative(), PROJECT_INFO_KEYS, readMeterCenter() (+6 more)

### Community 65 - "load-explanation.test.mjs"
Cohesion: 0.36
Nodes (4): ITC_BT_10_COEFFICIENTS, getSimultaneityCoefficient(), baseResult(), settings

### Community 66 - "use-tab-reorder.ts"
Cohesion: 0.38
Nodes (6): clamp(), Gesture, reorderFullOrder(), ReorderOptions, TAB_LABELS, useTabReorder()

### Community 68 - "line-modules.test.mjs"
Cohesion: 0.29
Nodes (4): calc, dialog, modules, root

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
Cohesion: 0.67
Nodes (4): C4 subdivision opcional en circuitos de la vivienda, C4Mode, C4Pair, CircuitC4

### Community 78 - "CLAUDE.md references AGENTS.md"
Cohesion: 0.67
Nodes (3): Graphify usage rules, Next.js agent rules, CLAUDE.md references AGENTS.md

### Community 81 - "Normative corpus map"
Cohesion: 0.67
Nodes (3): Normative corpus map, REBT chronology, App discrepancies D1-D6

### Community 83 - "LineSizing"
Cohesion: 0.67
Nodes (3): Trazabilidad y criterio de caida en LGA/DI, LineSizing, LGA/DI sizing corrected against the BT-14 and BT-15 guides

### Community 110 - "elec3-preview.tsx"
Cohesion: 0.18
Nodes (15): AdministrativeBlock, AdministrativeDifferential, Cell(), DIFFERENTIAL_COLUMNS, Elec3Document, Elec3Locale, Elec3Row, Field() (+7 more)

### Community 111 - "elec3-canalizacion.test.mjs"
Cohesion: 0.19
Nodes (8): DEFAULT_ELEC3_LOCALE, ELEC3_LOCALES, ELEC3_TEXT, rowLabels, derivation, root, preview, sheet2

### Community 112 - "elec3-pdf.mjs"
Cohesion: 0.17
Nodes (11): BAND, buildElec3Pdf(), cell(), FAINT, INK, LINE, number, jspdf@^4.2.1 (+3 more)

### Community 113 - "hallmark-ui-audit.test.mjs"
Cohesion: 0.20
Nodes (8): allSource, calc, globals, modules, railResultCard, root, sourceFiles, tabs

### Community 114 - "explanation-mode.test.mjs"
Cohesion: 0.31
Nodes (6): EXPLANATION_MODE_STORAGE_KEY, EXPLANATION_MODES, explanationModeLabel(), nextExplanationMode(), resolveExplanationMode(), root

### Community 115 - "installation-config.test.mjs"
Cohesion: 0.31
Nodes (6): INSTALLATION_SCENARIOS, limitsForInstallation(), mismatchesLimit(), calc, lines, root

### Community 116 - "source-note.tsx"
Cohesion: 0.46
Nodes (6): BOE_ITC_BT_52, GUIA_BT_52, SourceNote(), HoverCard(), HoverCardContent(), HoverCardTrigger()

### Community 118 - "line-conductivity-select.tsx"
Cohesion: 0.50
Nodes (4): ConductivityChoice, fmt(), LineConductivitySelect(), LineConductivitySelectProps

### Community 119 - "line-panel-order.test.mjs"
Cohesion: 0.67
Nodes (3): at(), modules, panel()

## Knowledge Gaps
- **68 isolated node(s):** `node`, `EXCEL_PROJECTS_DIR`, `React Table Transformation scaffold`, `CPR / FACEL cable`, `FENIE user annex` (+63 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 822 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **32 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@tanstack/react-table` connect `memoria_tecnica/package.json` to `Elec3Sheet.tsx`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **What connects `node`, `EXCEL_PROJECTS_DIR`, `React Table Transformation scaffold` to the rest of the system?**
  _68 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `rail-result.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.08888888888888889 - nodes in this community are weakly interconnected._
- **Why does `ELEC3_COLUMNS` connect `elec3.mjs` to `Elec3Sheet.tsx`, `elec3-doc.mjs`, `elec3-preview.tsx`, `elec3-canalizacion.test.mjs`?**
  _High betweenness centrality (0.021) - this node is a cross-community bridge._
- **Should `ref_node_assert` be split into smaller, more focused modules?**
  _Cohesion score 0.04832572298325723 - nodes in this community are weakly interconnected._
- **Should `load-calculator.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.04774083546462063 - nodes in this community are weakly interconnected._
- **Should `housing-points-overrides.test.mjs` be split into smaller, more focused modules?**
  _Cohesion score 0.0915915915915916 - nodes in this community are weakly interconnected._