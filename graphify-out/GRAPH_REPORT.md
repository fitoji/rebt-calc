# Graph Report - electro-calculos  (2026-11-29)

## Corpus Check
- 308 files · ~248,174 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 13 file(s) not represented in the graph (top: (none) 6, .css 3, .pptx 2)

## Summary
- 1990 nodes · 4741 edges · 110 communities (79 shown, 31 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 63 edges (avg confidence: 0.82)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Community 0
- Community 1
- Community 2
- Community 3
- Community 4
- Community 5
- Community 6
- Community 7
- Community 8
- Community 9
- Community 10
- Community 11
- Community 12
- Community 13
- Community 14
- Community 15
- Community 16
- Community 17
- Community 18
- Community 19
- Community 20
- Community 21
- Community 22
- Community 23
- Community 24
- Community 25
- Community 26
- Community 27
- Community 28
- Community 29
- Community 30
- Community 31
- Community 32
- Community 33
- Community 34
- Community 35
- Community 36
- Community 37
- Community 38
- Community 39
- Community 40
- Community 41
- Community 42
- Community 43
- Community 44
- Community 45
- Community 46
- Community 47
- Community 48
- Community 49
- Community 50
- Community 51
- Community 52
- Community 53
- Community 54
- Community 55
- Community 56
- Community 57
- Community 58
- Community 59
- Community 60
- Community 61
- Community 62
- Community 63
- Community 64
- Community 65
- Community 66
- Community 68
- Community 69
- Community 70
- Community 71
- Community 72
- Community 73
- Community 74
- Community 76
- Community 77
- Community 78
- Community 79
- Community 80
- Community 81
- Community 82
- Community 83
- Community 84
- Community 85
- Community 87
- Community 88
- Community 89
- Community 90
- Community 91
- Community 92
- Community 93
- Community 94
- Community 95
- Community 96
- Community 97
- Community 98
- Community 100
- Community 103
- Community 104
- Community 105
- Community 106
- Community 107
- Community 108
- Community 109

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
- `inspectionValueText()` --calls--> `formatPower()`  [EXTRACTED]
  app/requisitos/page.tsx → lib/power-units.mjs
- `RequisitosPage()` --calls--> `SiteFooter()`  [EXTRACTED]
  app/requisitos/page.tsx → components/site-footer.tsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Animation improvement plans** — plans_001_motion_tokens, plans_002_tabs_sin_jank, plans_003_overlays_y_press, plans_004_acordeon, plans_005_didactico_y_reduced_motion, plans_006_feedback_destino_drag, plans_007_indice_guia_detalles [EXTRACTED 1.00]
- **Product principles** — product_normative_traceability, product_one_formula_one_place, product_local_first [EXTRACTED 1.00]
- **Administrative fields flow from panel to derivation** — odd_tasks_administrativos_por_vivienda_administrativefields, odd_tasks_administrativos_por_vivienda_administrativepanel, odd_tasks_datos_administrativos_derivationadministrative [INFERRED 0.75]
- **C4 subdivision modes and circuit pair** — odd_tasks_c4_subdivision_circuitc4, odd_tasks_c4_subdivision_c4mode, odd_tasks_c4_subdivision_c4pair [INFERRED 0.75]
- **ITC-BT calculation blocks** — docs_fuentes_normativas_itc_bt_10, docs_fuentes_normativas_lga, docs_fuentes_normativas_di, docs_fuentes_normativas_tt [INFERRED 0.75]

## Communities (110 total, 31 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.05
Nodes (76): colorRule(), ConductivityField(), ConductorList(), ResultElement, TableKey, housingPowerItems(), CargasRailCard(), CuadrosRailCard() (+68 more)

### Community 1 - "Community 1"
Cohesion: 0.04
Nodes (46): ELEC3_TEXT, defaultLineState(), root, calc, clearBody, lineState, root, appFiles (+38 more)

### Community 2 - "Community 2"
Cohesion: 0.05
Nodes (72): Page(), PowerRow(), manualPower(), LgaPanel(), CalculationSettings, ChoiceItem, defaultSettings, Derivation (+64 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (46): BASIC_MAX_SURFACE_M2, ELECTRIFICATION_GRADE_SOURCE, ELECTRIFICATION_TRIGGERS, electrificationGradeWarning(), pointOverflowReason(), requiredGradeFor(), SURFACE_FORMAT, applyPointOverrides() (+38 more)

### Community 4 - "Community 4"
Cohesion: 0.06
Nodes (46): AdministrativeBlock, AdministrativeDifferential, Cell(), DIFFERENTIAL_COLUMNS, Elec3Document, Elec3Locale, Elec3Row, Field() (+38 more)

### Community 5 - "Community 5"
Cohesion: 0.08
Nodes (45): App(), loadJson(), onDrop(), onFile(), InfoPanel(), kw(), Stat(), samplePrevision (+37 more)

### Community 6 - "Community 6"
Cohesion: 0.05
Nodes (52): dependencies, exceljs@^4.4.0, lucide-react@^0.446.0, react@^18.3.1, react-dom@^18.3.1, @supabase/supabase-js@^2.57.4, @tanstack/react-table@^8.21.3, devDependencies (+44 more)

### Community 7 - "Community 7"
Cohesion: 0.05
Nodes (46): dependencies, lucide-react@^0.446.0, react@^18.3.1, react-dom@^18.3.1, @supabase/supabase-js@^2.57.4, devDependencies, eslint@^9.9.1, @eslint/js@^9.9.1 (+38 more)

### Community 8 - "Community 8"
Cohesion: 0.13
Nodes (39): amps(), DerivationColumn(), drop, InstallationKind, KindLegend(), LineLabel(), OriginColumn(), section() (+31 more)

### Community 9 - "Community 9"
Cohesion: 0.10
Nodes (31): metadata, Page(), Bullets(), DataTable(), HelpDoc(), Note(), Section(), Shot() (+23 more)

### Community 10 - "Community 10"
Cohesion: 0.08
Nodes (38): DropOption, LineDropSelect(), LineDropSelectProps, computeLine(), CONDUCTOR_COLORS, ConductorColor, DiPanel(), DropField() (+30 more)

### Community 11 - "Community 11"
Cohesion: 0.06
Nodes (34): dependencies, exceljs@^4.4.0, @modelcontextprotocol/sdk@^1.10.0, description, devDependencies, @types/node@^22.0.0, typescript@^5.7.3, exceljs (+26 more)

### Community 12 - "Community 12"
Cohesion: 0.07
Nodes (30): explainInterior(), BASIC_CIRCUIT_IDS, C4_APPLIANCES, C4_MODES, C4_PAIRS, CIRCUITS, ELEVATED_CIRCUIT_IDS, HOUSING_CIRCUIT_GAMMA (+22 more)

### Community 13 - "Community 13"
Cohesion: 0.13
Nodes (32): AdministrativeChange, AdministrativeInfo, AdministrativePanel(), INSTALLATION_TYPE_ITEMS, INSTALLER_FIELDS, InstallerFields(), PROJECT_TEXT_FIELDS, ProjectDataFields() (+24 more)

### Community 14 - "Community 14"
Cohesion: 0.13
Nodes (30): CircuitRow, CircuitSupply, DropCell(), fmt(), InteriorCircuitsPanel(), newCircuitId(), SimpleTable(), EditableTable() (+22 more)

### Community 15 - "Community 15"
Cohesion: 0.09
Nodes (27): buildDocument(), buildDwellingDocument(), buildRow(), canalizacion(), ELEC3_COLUMNS, EMPLAZAMIENTO_FIELDS, INSTALLATION_TYPE_LABELS, KIND_LABELS (+19 more)

### Community 16 - "Community 16"
Cohesion: 0.10
Nodes (24): App(), Cell(), Elec3Sheet(), handleFile(), number, columnHelper, columns, formatValue() (+16 more)

### Community 17 - "Community 17"
Cohesion: 0.19
Nodes (34): ADMINISTRATIVE_KEYS, garageParkingSpaces(), housingSurface(), INSTALLATION_TYPES, isAdministrative(), isCircuitPowerOverride(), isDerivation(), isDifferentialDevice() (+26 more)

### Community 18 - "Community 18"
Cohesion: 0.12
Nodes (25): differentialLabel(), circuitInput(), dwellingDocumentInput(), INSTALLATION_TYPES, kw(), lgaContext(), num(), c4Branches() (+17 more)

### Community 19 - "Community 19"
Cohesion: 0.08
Nodes (34): dependencies, @base-ui/react@^1.5.0, class-variance-authority@^0.7.1, clsx@^2.1.1, cn@^0.5.0, jspdf@^4.2.1, jspdf-autotable@^5.0.8, lucide-react@^1.16.0 (+26 more)

### Community 20 - "Community 20"
Cohesion: 0.10
Nodes (29): guideAdmissibleCurrent(), pick(), HOUSING_VOLTAGE, BT14_AIR_ALUMINIUM, BT14_AIR_COPPER, BT14_BURIED_ALUMINIUM, BT14_BURIED_COPPER, BT14_NEUTRAL_ROWS (+21 more)

### Community 21 - "Community 21"
Cohesion: 0.10
Nodes (17): BOE_ITC_BT_52, GUIA_BT_52, SourceNote(), Field(), FieldDescription(), FieldLabel(), FieldSeparator(), fieldVariants (+9 more)

### Community 22 - "Community 22"
Cohesion: 0.12
Nodes (24): Documentation, Group, InspectionGroup, inspectionValueText(), PageState, readPowerUnit(), readState(), RequisitosPage() (+16 more)

### Community 23 - "Community 23"
Cohesion: 0.17
Nodes (21): chartConfig, chartData, DifferentialTypesDialog(), WAVE_LABELS, Waveform(), Elec2Document, Elec2PreviewDialog(), Elec3PreviewDialog() (+13 more)

### Community 24 - "Community 24"
Cohesion: 0.10
Nodes (28): CIRCUIT_ROW_TINT, DIFFERENTIAL_TYPE_ITEMS, DifferentialDevice, DifferentialType, EMPTY_INTERIOR_ADMINISTRATIVE, EmptyInteriorPanel(), fmt(), fmt2() (+20 more)

### Community 25 - "Community 25"
Cohesion: 0.13
Nodes (26): admissibleCurrent(), buriedAdmissibleCurrent(), buriedSpacingFactor(), correctedAdmissibleCurrent(), groupingFactor(), groupingReduction(), layerFactor(), tubesContactAirFactor() (+18 more)

### Community 26 - "Community 26"
Cohesion: 0.10
Nodes (22): declaredNumber(), declaredText(), installationData(), isRecord(), resolveAdministrative(), resolvedUse(), USE_BY_KIND, projectInfo (+14 more)

### Community 27 - "Community 27"
Cohesion: 0.09
Nodes (19): CALCULATOR_INPUTS_STORAGE_KEY, marksClearedProject(), NEW_PROJECT_STORAGE_KEY, opensWithExample(), setClearedProjectMark(), exportedInputs, hojaTwoProjectInfo, installerCompanyIds (+11 more)

### Community 28 - "Community 28"
Cohesion: 0.11
Nodes (22): addDifferential(), assignCircuit(), canAssignCircuit(), deviceFrom(), DIFFERENTIAL_RATED_CURRENTS_A, DIFFERENTIAL_TRIP_TIMES, DIFFERENTIAL_TYPE_INFO, DIFFERENTIAL_TYPE_LABELS (+14 more)

### Community 29 - "Community 29"
Cohesion: 0.13
Nodes (18): declaredGradeOf(), igaForHousingPower(), LGA_TUBE_DIAMETER, buildDerivations(), buildProjectSummary(), calculateProject(), createDerivation(), mergeDerivations() (+10 more)

### Community 30 - "Community 30"
Cohesion: 0.16
Nodes (19): ConductorMarks(), Elec2Sheet(), number, SheetData, value(), VerticalText(), Wire(), CONTACT_OFFSET (+11 more)

### Community 31 - "Community 31"
Cohesion: 0.08
Nodes (17): autosaveInputs, calc, CARD_LABELS, cargas, p2, P2_LABELS, p3, P3_LABELS (+9 more)

### Community 32 - "Community 32"
Cohesion: 0.13
Nodes (17): CALCULATOR_SNAPSHOT_VERSION, isDefaultDocumentation(), saveCalculatorInputs(), isDefaultMeterCenter(), classifyDocumentation(), DEFAULT_DOCUMENTATION, documentKindLabel(), FLAG_KEYS (+9 more)

### Community 33 - "Community 33"
Cohesion: 0.14
Nodes (15): applyVisibleOrder(), normalizeTabOrder(), orderVisibleTabs(), TAB_ORDER_STORAGE_KEY, computeVisibleTabs(), cuadrosHasEdits(), resolveActiveTab(), TAB_ORDER (+7 more)

### Community 34 - "Community 34"
Cohesion: 0.15
Nodes (14): argv, baseUrl, capture(), Devtools, findChrome(), main(), manifestPath, outDir (+6 more)

### Community 35 - "Community 35"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, allowJs, baseUrl, isolatedModules, jsx, lib, module (+12 more)

### Community 36 - "Community 36"
Cohesion: 0.12
Nodes (18): CalculationSteps(), ExplanationStep, fmt(), CONCENTRATED_ASSEMBLIES, LOCATION_ITEMS, MeterCenterEvaluation, MeterCenterState, PLACEMENT_CHOICE_LABELS (+10 more)

### Community 37 - "Community 37"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+11 more)

### Community 38 - "Community 38"
Cohesion: 0.12
Nodes (17): CARD_TOGGLE_KEYS, DOCUMENTATION_CRITERIA, DocumentationGroup, DocumentationPanel(), DocumentationPatch, DocumentationToggles(), GROUPS, P2_POWER_KEYS (+9 more)

### Community 39 - "Community 39"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 40 - "Community 40"
Cohesion: 0.13
Nodes (15): dmSans, geistMono, jetbrainsMono, metadata, RootLayout(), spaceMono, viewport, Toaster() (+7 more)

### Community 41 - "Community 41"
Cohesion: 0.11
Nodes (17): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+9 more)

### Community 42 - "Community 42"
Cohesion: 0.16
Nodes (13): EXPLANATION_MODE_STORAGE_KEY, EXPLANATION_MODES, explanationModeLabel(), nextExplanationMode(), resolveExplanationMode(), ITA_POWER_KW, itaPowerW(), largestMotorIncrement() (+5 more)

### Community 43 - "Community 43"
Cohesion: 0.22
Nodes (15): CIRCUITS_PER_DIFFERENTIAL, circuitsForDifferentials(), DEFAULT_CIRCUITS, DEFAULT_INTERIOR, defaultCircuitsFor(), DIFFERENTIAL_SENSITIVITY_MA, differentialsFor(), evaluateInterior() (+7 more)

### Community 44 - "Community 44"
Cohesion: 0.11
Nodes (17): compilerOptions, declaration, declarationMap, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution (+9 more)

### Community 45 - "Community 45"
Cohesion: 0.12
Nodes (16): jobs, verify, name, on, pull_request, push, branches, name (+8 more)

### Community 46 - "Community 46"
Cohesion: 0.18
Nodes (14): BOARD_SERIES, CIRCUIT_USE_LABELS, CIRCUIT_USES, circuitInput(), DEFAULT_CIRCUIT, evaluateBoard(), generalSwitchFor(), INTERIOR_DROP_LIMITS (+6 more)

### Community 47 - "Community 47"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+7 more)

### Community 48 - "Community 48"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+7 more)

### Community 49 - "Community 49"
Cohesion: 0.21
Nodes (12): diResultElements(), fmt(), lgaResultElements(), LineSectionField(), fmt(), LineSectionSelect(), LineSectionSelectProps, lgaNeutralSection() (+4 more)

### Community 50 - "Community 50"
Cohesion: 0.15
Nodes (15): AdministrativeFields, AdministrativePanel, Datos administrativos por vivienda en su propia card, Card de centralizacion accesible fuera de la pestaña LGA, MeterCenterCard, Centralizacion de contadores · ITC-BT-16, MeterCenterEvaluation, Seccion editable por circuito en la tabla de vivienda (+7 more)

### Community 51 - "Community 51"
Cohesion: 0.13
Nodes (15): devDependencies, postcss@^8.5, tailwindcss@^4.3.3, @tailwindcss/postcss@^4.3.3, @types/node@^24, @types/react@^19.3.0, @types/react-dom@^19.3.0, typescript@^7.0.2 (+7 more)

### Community 52 - "Community 52"
Cohesion: 0.15
Nodes (14): Proposal A: right rail, Proposal B: left sidebar, calculation explanation mode, Color token system, Design system HTML board, Tab bar component, Tab panel motion, Mono typography in calculation (+6 more)

### Community 53 - "Community 53"
Cohesion: 0.19
Nodes (10): BLOCKS, css, luminance(), parseHex(), parseOklch(), ratio(), root, TEXT_PAIRS (+2 more)

### Community 54 - "Community 54"
Cohesion: 0.22
Nodes (12): ChartConfig, ChartContainer(), ChartContext, ChartContextProps, ChartLegendContent(), ChartStyle(), ChartTooltipContent(), getPayloadConfigFromPayload() (+4 more)

### Community 55 - "Community 55"
Cohesion: 0.23
Nodes (9): CircuitSectionSelect(), CircuitSectionSelectProps, fmt(), SwitchField(), SwitchFieldProps, Switch(), SwitchProps, HOUSING_CIRCUIT_SECTIONS (+1 more)

### Community 56 - "Community 56"
Cohesion: 0.18
Nodes (10): Derivacio individual field, Interruptor diferencial field, ELEC-3 memoria tecnica model, Titular / emplacament fields, CTE DB-HE 6, Guia-BT-52 Anexo 2, IRVE P5 / Guia-BT-52 Anexo 2, Engineer / proyectista user (+2 more)

### Community 57 - "Community 57"
Cohesion: 0.17
Nodes (9): clearProjectData(), DOCUMENTATION_SNAPSHOT_STORAGE_KEY, CHECKLIST_GROUPS, FORECAST_MODULES, imports, page, root, snapshot (+1 more)

### Community 58 - "Community 58"
Cohesion: 0.26
Nodes (9): isTheme(), nextTheme(), resolveInitialTheme(), THEME_STORAGE_KEY, toggleLabel(), calc, globals, layout (+1 more)

### Community 59 - "Community 59"
Cohesion: 0.17
Nodes (9): at(), modules, panel(), asideAt, calc, lastPanelEnd, root, tabsAt (+1 more)

### Community 60 - "Community 60"
Cohesion: 0.21
Nodes (10): asideAt, calc, cardBody(), lineModules(), rail, railResult(), read(), root (+2 more)

### Community 61 - "Community 61"
Cohesion: 0.25
Nodes (7): groupingFor(), LGA_INSULATION, lineInputFromState(), NOMINAL_VOLTAGE, nominalVoltageFor(), COPPER_CONDUCTIVITY, root

### Community 62 - "Community 62"
Cohesion: 0.27
Nodes (10): Motion tokens, Motion tokens plan, Tabs without jank plan, Overlays and press plan, Accordion plan, Didactic and reduced-motion plan, Drag feedback plan, Help index plan (+2 more)

### Community 63 - "Community 63"
Cohesion: 0.22
Nodes (6): administrativePanel, button, calc, dialog, globals, root

### Community 64 - "Community 64"
Cohesion: 0.43
Nodes (8): isEmptySnapshot(), nonNegative(), readSnapshot(), readSnapshotGarage(), readSnapshotGarages(), readSnapshotPowers(), readSnapshotTypes(), saveDocumentationSnapshot()

### Community 65 - "Community 65"
Cohesion: 0.36
Nodes (4): ITC_BT_10_COEFFICIENTS, getSimultaneityCoefficient(), baseResult(), settings

### Community 66 - "Community 66"
Cohesion: 0.38
Nodes (6): clamp(), Gesture, reorderFullOrder(), ReorderOptions, TAB_LABELS, useTabReorder()

### Community 68 - "Community 68"
Cohesion: 0.29
Nodes (4): calc, dialog, modules, root

### Community 69 - "Community 69"
Cohesion: 0.60
Nodes (3): Loading(), AppLoading(), Skeleton()

### Community 70 - "Community 70"
Cohesion: 0.33
Nodes (6): Documentacion exigible: proyecto o memoria tecnica de diseno (ITC-BT-04), DocumentationVerdict, Inspeccion inicial segun la ITC-BT-05 §4.1, InspectionInitial, NormativeRegistry, Registro normativo unico y validacion de los datos del proyecto

### Community 71 - "Community 71"
Cohesion: 0.33
Nodes (6): scripts, build, dev, start, test, typecheck

### Community 72 - "Community 72"
Cohesion: 0.40
Nodes (4): allowBuilds, core-js, minimumReleaseAgeExclude, pmOnFail

### Community 73 - "Community 73"
Cohesion: 0.50
Nodes (3): EXCEL_PROJECTS_DIR, node, excel

### Community 74 - "Community 74"
Cohesion: 0.50
Nodes (4): list_projects tool, read_excel tool, MCP Excel Server, write_excel tool

### Community 76 - "Community 76"
Cohesion: 0.50
Nodes (4): Aviso de electrificacion elevada exigida por la ITC-BT-25 §2.3.2, ElectrificationGrade, Instalaciones interiores · ITC-BT-25, InteriorInstallation

### Community 77 - "Community 77"
Cohesion: 0.67
Nodes (4): C4 subdivision opcional en circuitos de la vivienda, C4Mode, C4Pair, CircuitC4

### Community 78 - "Community 78"
Cohesion: 0.67
Nodes (3): Graphify usage rules, Next.js agent rules, CLAUDE.md references AGENTS.md

### Community 81 - "Community 81"
Cohesion: 0.67
Nodes (3): Normative corpus map, REBT chronology, App discrepancies D1-D6

### Community 83 - "Community 83"
Cohesion: 0.67
Nodes (3): Trazabilidad y criterio de caida en LGA/DI, LineSizing, LGA/DI sizing corrected against the BT-14 and BT-15 guides

## Knowledge Gaps
- **68 isolated node(s):** `node`, `EXCEL_PROJECTS_DIR`, `Graphify usage rules`, `Next.js agent rules`, `Engineer / proyectista user` (+63 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 820 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **31 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@tanstack/react-table` connect `Community 6` to `Community 16`?**
  _High betweenness centrality (0.022) - this node is a cross-community bridge._
- **What connects `node`, `EXCEL_PROJECTS_DIR`, `Graphify usage rules` to the rest of the system?**
  _68 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.05311542390194075 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Community 40` to `Community 2`, `Community 38`, `Community 9`, `Community 14`, `Community 19`, `Community 22`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.04073436603557085 - nodes in this community are weakly interconnected._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.04803635183382019 - nodes in this community are weakly interconnected._
- **Should `Community 3` be split into smaller, more focused modules?**
  _Cohesion score 0.05573770491803279 - nodes in this community are weakly interconnected._