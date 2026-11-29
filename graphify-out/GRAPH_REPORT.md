# Graph Report - electro-calculos  (2026-11-29)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1855 nodes · 4653 edges · 88 communities (78 shown, 10 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 35 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `330d204c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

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
- Community 75
- Community 76
- Community 77
- Community 79
- Community 80
- Community 81
- Community 82
- Community 83

## God Nodes (most connected - your core abstractions)
1. `LoadCalculator()` - 145 edges
2. `InteriorPanelBody()` - 73 edges
3. `formatPower()` - 42 edges
4. `Button()` - 34 edges
5. `dwellingDocumentInput()` - 29 edges
6. `InteriorCircuitsPanel()` - 29 edges
7. `sizeLine()` - 27 edges
8. `isRecord()` - 27 edges
9. `DiPanel()` - 23 edges
10. `housingCircuitsFor()` - 23 edges

## Surprising Connections (you probably didn't know these)
- `build()` --calls--> `buildDerivations()`  [EXTRACTED]
  tests/electrification-grade-wiring.test.mjs → lib/project-model.mjs
- `DerivationColumn()` --calls--> `formatPower()`  [EXTRACTED]
  components/unifilar-diagram.tsx → lib/power-units.mjs
- `OriginColumn()` --calls--> `formatPower()`  [EXTRACTED]
  components/unifilar-diagram.tsx → lib/power-units.mjs
- `UnifilarPanel()` --calls--> `formatPower()`  [EXTRACTED]
  components/unifilar-panel.tsx → lib/power-units.mjs
- `InteriorPanelBody()` --calls--> `assignCircuit()`  [EXTRACTED]
  components/interior-panel.tsx → lib/differentials.mjs

## Import Cycles
- None detected.

## Communities (88 total, 10 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.06
Nodes (73): amps(), DerivationColumn(), drop, InstallationKind, KindLegend(), LineLabel(), OriginColumn(), section() (+65 more)

### Community 1 - "Community 1"
Cohesion: 0.05
Nodes (66): PowerFromForecastField(), housingPowerItems(), conductorsStep(), currentStep(), dropStep(), explainHousingPoints(), explainInterior(), explainInteriorCircuits() (+58 more)

### Community 2 - "Community 2"
Cohesion: 0.05
Nodes (67): Page(), DocumentationToggles(), CircuitRow, CircuitSupply, CalculationSettings, ChoiceItem, defaultSettings, Derivation (+59 more)

### Community 3 - "Community 3"
Cohesion: 0.06
Nodes (52): metadata, Page(), Documentation, Group, InspectionGroup, inspectionValueText(), PageState, RequisitosPage() (+44 more)

### Community 4 - "Community 4"
Cohesion: 0.08
Nodes (45): App(), loadJson(), onDrop(), onFile(), InfoPanel(), kw(), Stat(), samplePrevision (+37 more)

### Community 5 - "Community 5"
Cohesion: 0.08
Nodes (42): readPowerUnit(), colorRule(), ConductorList(), ResultElement, TableKey, CargasRailCard(), CuadrosRailCard(), DiRailCard() (+34 more)

### Community 6 - "Community 6"
Cohesion: 0.10
Nodes (40): AdministrativeChange, AdministrativeInfo, AdministrativePanel(), INSTALLATION_TYPE_ITEMS, INSTALLER_FIELDS, InstallerFields(), PROJECT_TEXT_FIELDS, ProjectDataFields() (+32 more)

### Community 7 - "Community 7"
Cohesion: 0.07
Nodes (44): devDependencies, eslint@^9.9.1, @eslint/js@^9.9.1, eslint-plugin-react-hooks@^5.1.0-rc.0, eslint-plugin-react-refresh@^0.4.11, globals@^15.9.0, tailwindcss@^4.0.0, @tailwindcss/vite@^4.0.0 (+36 more)

### Community 8 - "Community 8"
Cohesion: 0.08
Nodes (40): AdministrativeBlock, AdministrativeDifferential, Cell(), DIFFERENTIAL_COLUMNS, Elec3Document, Elec3Locale, Elec3Row, Field() (+32 more)

### Community 9 - "Community 9"
Cohesion: 0.07
Nodes (30): columnHelper, columns, formatValue(), MemoriaTramosTable(), handleExportCsv(), handleExportExcel(), runExport(), MemoriaTramo (+22 more)

### Community 10 - "Community 10"
Cohesion: 0.08
Nodes (19): root, appFiles, globals, root, build(), defaults, root, calc (+11 more)

### Community 11 - "Community 11"
Cohesion: 0.09
Nodes (34): CIRCUIT_ROW_TINT, DIFFERENTIAL_TYPE_ITEMS, DifferentialDevice, DifferentialType, EMPTY_INTERIOR_ADMINISTRATIVE, EmptyInteriorPanel(), fmt(), fmt2() (+26 more)

### Community 12 - "Community 12"
Cohesion: 0.09
Nodes (33): BT14_AIR_ALUMINIUM, BT14_AIR_COPPER, BT14_BURIED_ALUMINIUM, BT14_BURIED_COPPER, BT14_NEUTRAL_ROWS, BT15_C_SINGLE, BT15_C_THREE, BT15_D_AIR_SINGLE (+25 more)

### Community 13 - "Community 13"
Cohesion: 0.09
Nodes (26): BASIC_MAX_SURFACE_M2, ELECTRIFICATION_GRADE_SOURCE, ELECTRIFICATION_TRIGGERS, electrificationGradeWarning(), pointOverflowReason(), requiredGradeFor(), SURFACE_FORMAT, applyPointOverrides() (+18 more)

### Community 14 - "Community 14"
Cohesion: 0.11
Nodes (33): DropOption, LineDropSelect(), LineDropSelectProps, ConductivityField(), CONDUCTOR_COLORS, ConductorColor, DiPanel(), diResultElements() (+25 more)

### Community 15 - "Community 15"
Cohesion: 0.08
Nodes (35): dependencies, @base-ui/react@^1.5.0, class-variance-authority@^0.7.1, clsx@^2.1.1, cn@^0.5.0, doc-codec@6.1.28, jspdf@^4.2.1, jspdf-autotable@^5.0.8 (+27 more)

### Community 16 - "Community 16"
Cohesion: 0.12
Nodes (28): admissibleCurrent(), buriedAdmissibleCurrent(), buriedSpacingFactor(), correctedAdmissibleCurrent(), groupingFactor(), groupingReduction(), layerFactor(), tubesContactAirFactor() (+20 more)

### Community 17 - "Community 17"
Cohesion: 0.07
Nodes (25): CARD_TOGGLE_KEYS, DOCUMENTATION_CRITERIA, DocumentationGroup, DocumentationPanel(), DocumentationPatch, GROUPS, P2_POWER_KEYS, P2_TOGGLE_KEYS (+17 more)

### Community 18 - "Community 18"
Cohesion: 0.09
Nodes (21): BOE_ITC_BT_52, GUIA_BT_52, SourceNote(), Field(), FieldLabel(), FieldLegend(), FieldSeparator(), FieldSet() (+13 more)

### Community 19 - "Community 19"
Cohesion: 0.17
Nodes (22): chartConfig, chartData, DifferentialTypesDialog(), WAVE_LABELS, Waveform(), Elec2Document, Elec2PreviewDialog(), Elec3PreviewDialog() (+14 more)

### Community 20 - "Community 20"
Cohesion: 0.10
Nodes (22): declaredNumber(), declaredText(), installationData(), isRecord(), resolveAdministrative(), resolvedUse(), USE_BY_KIND, projectInfo (+14 more)

### Community 21 - "Community 21"
Cohesion: 0.09
Nodes (21): CALCULATOR_INPUTS_STORAGE_KEY, marksClearedProject(), NEW_PROJECT_STORAGE_KEY, opensWithExample(), readProjectExport(), readProjectInfo(), setClearedProjectMark(), exportedInputs (+13 more)

### Community 22 - "Community 22"
Cohesion: 0.13
Nodes (19): HOUSING_VOLTAGE, igaForHousingPower(), HOUSING_POWER_VOLTAGE, LGA_TUBE_DIAMETER, buildDerivations(), buildProjectSummary(), calculateProject(), createDerivation() (+11 more)

### Community 23 - "Community 23"
Cohesion: 0.14
Nodes (15): App(), Cell(), Elec3Sheet(), handleFile(), number, escapeCsvCell(), exportElec3ToCsv(), exportElec3ToExcel() (+7 more)

### Community 24 - "Community 24"
Cohesion: 0.22
Nodes (26): garageParkingSpaces(), housingSurface(), isAdministrative(), isCircuitPowerOverride(), isDerivation(), isDifferentialDevice(), isElevatorRow(), isFiniteNumber() (+18 more)

### Community 25 - "Community 25"
Cohesion: 0.17
Nodes (19): SimpleTable(), EditableTable(), csValue(), pct(), ProjectSummary(), ProjectSummaryProps, SEVERITY_MARK, SummaryCriterion (+11 more)

### Community 26 - "Community 26"
Cohesion: 0.16
Nodes (19): ConductorMarks(), Elec2Sheet(), number, SheetData, value(), VerticalText(), Wire(), CONTACT_OFFSET (+11 more)

### Community 27 - "Community 27"
Cohesion: 0.10
Nodes (23): typescript@^5.5.3, exceljs@^4.4.0, typescript@^5.5.3, dependencies, exceljs@^4.4.0, @modelcontextprotocol/sdk@^1.10.0, description, devDependencies (+15 more)

### Community 28 - "Community 28"
Cohesion: 0.08
Nodes (17): autosaveInputs, calc, CARD_LABELS, cargas, p2, P2_LABELS, p3, P3_LABELS (+9 more)

### Community 29 - "Community 29"
Cohesion: 0.16
Nodes (18): CalculationSteps(), ExplanationStep, fmt(), CONCENTRATED_ASSEMBLIES, LOCATION_ITEMS, MeterCenterCard(), MeterCenterEvaluation, MeterCenterState (+10 more)

### Community 30 - "Community 30"
Cohesion: 0.13
Nodes (17): CALCULATOR_SNAPSHOT_VERSION, isDefaultDocumentation(), saveCalculatorInputs(), isDefaultMeterCenter(), classifyDocumentation(), DEFAULT_DOCUMENTATION, documentKindLabel(), FLAG_KEYS (+9 more)

### Community 31 - "Community 31"
Cohesion: 0.13
Nodes (20): BASIC_CIRCUIT_IDS, C4_APPLIANCES, C4_MODES, C4_PAIRS, CIRCUITS, ELEVATED_CIRCUIT_IDS, HOUSING_CIRCUIT_GAMMA, HOUSING_CIRCUIT_MAX_DROP (+12 more)

### Community 32 - "Community 32"
Cohesion: 0.14
Nodes (15): applyVisibleOrder(), normalizeTabOrder(), orderVisibleTabs(), TAB_ORDER_STORAGE_KEY, computeVisibleTabs(), cuadrosHasEdits(), resolveActiveTab(), TAB_ORDER (+7 more)

### Community 33 - "Community 33"
Cohesion: 0.15
Nodes (14): argv, baseUrl, capture(), Devtools, findChrome(), main(), manifestPath, outDir (+6 more)

### Community 34 - "Community 34"
Cohesion: 0.10
Nodes (20): compilerOptions, allowImportingTsExtensions, allowJs, baseUrl, isolatedModules, jsx, lib, module (+12 more)

### Community 35 - "Community 35"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, baseUrl, isolatedModules, jsx, lib, module, moduleDetection (+11 more)

### Community 36 - "Community 36"
Cohesion: 0.12
Nodes (19): dependencies, lucide-react@^0.446.0, react@^18.3.1, react-dom@^18.3.1, @supabase/supabase-js@^2.57.4, react, dependencies, lucide-react@^0.446.0 (+11 more)

### Community 37 - "Community 37"
Cohesion: 0.13
Nodes (13): buildDwellingDocument(), housingCircuitsFor(), root, administrativeInput, EMPTY_EMPLAZAMIENTO, documentFor(), circuits, derivation (+5 more)

### Community 38 - "Community 38"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 39 - "Community 39"
Cohesion: 0.11
Nodes (17): aliases, components, hooks, lib, ui, utils, iconLibrary, rsc (+9 more)

### Community 40 - "Community 40"
Cohesion: 0.11
Nodes (17): compilerOptions, declaration, declarationMap, esModuleInterop, forceConsistentCasingInFileNames, lib, module, moduleResolution (+9 more)

### Community 41 - "Community 41"
Cohesion: 0.12
Nodes (16): jobs, verify, name, on, pull_request, push, branches, name (+8 more)

### Community 42 - "Community 42"
Cohesion: 0.24
Nodes (13): differentialLabel(), circuitInput(), dwellingDocumentInput(), INSTALLATION_TYPES, kw(), lgaContext(), num(), c4Branches() (+5 more)

### Community 43 - "Community 43"
Cohesion: 0.19
Nodes (12): buildDocument(), buildRow(), canalizacion(), EMPLAZAMIENTO_FIELDS, INSTALLATION_TYPE_LABELS, KIND_LABELS, num(), readAdministrative() (+4 more)

### Community 44 - "Community 44"
Cohesion: 0.15
Nodes (9): DEFAULT_ELEC3_LOCALE, ELEC3_LOCALES, ELEC3_TEXT, rowLabels, derivation, root, allText(), preview (+1 more)

### Community 45 - "Community 45"
Cohesion: 0.18
Nodes (14): BOARD_SERIES, CIRCUIT_USE_LABELS, CIRCUIT_USES, circuitInput(), DEFAULT_CIRCUIT, evaluateBoard(), generalSwitchFor(), INTERIOR_DROP_LIMITS (+6 more)

### Community 46 - "Community 46"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+7 more)

### Community 47 - "Community 47"
Cohesion: 0.12
Nodes (15): compilerOptions, allowImportingTsExtensions, isolatedModules, lib, module, moduleDetection, moduleResolution, noEmit (+7 more)

### Community 48 - "Community 48"
Cohesion: 0.13
Nodes (12): readState(), clearProjectData(), DOCUMENTATION_SNAPSHOT_STORAGE_KEY, loadCalculatorInputs(), loadDocumentationSnapshot(), CHECKLIST_GROUPS, FORECAST_MODULES, imports (+4 more)

### Community 49 - "Community 49"
Cohesion: 0.13
Nodes (15): @types/react@^18.3.5, @types/react-dom@^18.3.0, @types/react@^18.3.5, @types/react-dom@^18.3.0, devDependencies, postcss@^8.5, tailwindcss@^4.3.3, @tailwindcss/postcss@^4.3.3 (+7 more)

### Community 50 - "Community 50"
Cohesion: 0.25
Nodes (14): ADMINISTRATIVE_KEYS, INSTALLATION_TYPES, isEmptySnapshot(), LINE_LAYOUTS, LINE_METHODS, nonNegative(), PROJECT_INFO_KEYS, readMeterCenter() (+6 more)

### Community 51 - "Community 51"
Cohesion: 0.20
Nodes (10): ITA_POWER_KW, itaPowerW(), largestMotorIncrement(), sumServiceGeneralPowers(), PANEL_TABLE_KEYS, root, TABLES, calc (+2 more)

### Community 52 - "Community 52"
Cohesion: 0.19
Nodes (10): BLOCKS, css, luminance(), parseHex(), parseOklch(), ratio(), root, TEXT_PAIRS (+2 more)

### Community 53 - "Community 53"
Cohesion: 0.22
Nodes (12): ChartConfig, ChartContainer(), ChartContext, ChartContextProps, ChartLegendContent(), ChartStyle(), ChartTooltipContent(), getPayloadConfigFromPayload() (+4 more)

### Community 54 - "Community 54"
Cohesion: 0.21
Nodes (9): dmSans, geistMono, jetbrainsMono, metadata, RootLayout(), spaceMono, viewport, Toaster() (+1 more)

### Community 55 - "Community 55"
Cohesion: 0.23
Nodes (8): computeLine(), groupingFor(), LGA_INSULATION, lineInputFromState(), NOMINAL_VOLTAGE, nominalVoltageFor(), COPPER_CONDUCTIVITY, root

### Community 56 - "Community 56"
Cohesion: 0.21
Nodes (6): INSTALLATION_SCENARIOS, mismatchesLimit(), calc, lines, root, root

### Community 57 - "Community 57"
Cohesion: 0.26
Nodes (9): isTheme(), nextTheme(), resolveInitialTheme(), THEME_STORAGE_KEY, toggleLabel(), calc, globals, layout (+1 more)

### Community 58 - "Community 58"
Cohesion: 0.21
Nodes (10): asideAt, calc, cardBody(), lineModules(), rail, railResult(), read(), root (+2 more)

### Community 59 - "Community 59"
Cohesion: 0.22
Nodes (4): families, globals, panel, root

### Community 60 - "Community 60"
Cohesion: 0.22
Nodes (7): DEFAULT_INTERIOR_CONDUCTOR, INTERIOR_CONDUCTOR_VOLTAGE, INTERIOR_CONDUCTORS, interiorConductorCableType(), ITC_BT_26_CONDUCTORS, derivation, root

### Community 61 - "Community 61"
Cohesion: 0.20
Nodes (5): HOUSING_CIRCUIT_TABLE, baseInterior, line, rooms, root

### Community 62 - "Community 62"
Cohesion: 0.20
Nodes (8): allSource, calc, globals, modules, railResultCard, root, sourceFiles, tabs

### Community 63 - "Community 63"
Cohesion: 0.31
Nodes (6): EXPLANATION_MODE_STORAGE_KEY, EXPLANATION_MODES, explanationModeLabel(), nextExplanationMode(), resolveExplanationMode(), root

### Community 64 - "Community 64"
Cohesion: 0.22
Nodes (6): administrativePanel, button, calc, dialog, globals, root

### Community 65 - "Community 65"
Cohesion: 0.46
Nodes (6): lgaResultElements(), lgaNeutralSection(), nextSectionAtLeast(), protectiveSection(), LGA_NEUTRAL_SECTION, SECTIONS

### Community 66 - "Community 66"
Cohesion: 0.25
Nodes (6): asideAt, calc, lastPanelEnd, root, tabsAt, tabsEnd

### Community 68 - "Community 68"
Cohesion: 0.29
Nodes (5): defaultLineState(), calc, clearBody, lineState, root

### Community 69 - "Community 69"
Cohesion: 0.29
Nodes (4): calc, dialog, modules, root

### Community 70 - "Community 70"
Cohesion: 0.60
Nodes (3): Loading(), AppLoading(), Skeleton()

### Community 71 - "Community 71"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, typecheck

### Community 72 - "Community 72"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, preview, typecheck

### Community 73 - "Community 73"
Cohesion: 0.33
Nodes (6): scripts, build, dev, start, test, typecheck

### Community 74 - "Community 74"
Cohesion: 0.33
Nodes (3): calc, globals, root

### Community 75 - "Community 75"
Cohesion: 0.50
Nodes (4): CircuitSectionSelect(), CircuitSectionSelectProps, fmt(), HOUSING_CIRCUIT_SECTIONS

### Community 76 - "Community 76"
Cohesion: 0.40
Nodes (4): allowBuilds, core-js, minimumReleaseAgeExclude, pmOnFail

### Community 77 - "Community 77"
Cohesion: 0.50
Nodes (3): EXCEL_PROJECTS_DIR, node, excel

### Community 79 - "Community 79"
Cohesion: 0.67
Nodes (3): at(), modules, panel()

## Knowledge Gaps
- **2 isolated node(s):** `EXCEL_PROJECTS_DIR`, `node`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 753 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Community 3` to `Community 2`, `Community 15`, `Community 17`, `Community 54`, `Community 25`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **What connects `EXCEL_PROJECTS_DIR`, `node` to the rest of the system?**
  _2 weakly-connected nodes found - possible missing edges._
- **Should `Community 0` be split into smaller, more focused modules?**
  _Cohesion score 0.057203956161454156 - nodes in this community are weakly interconnected._
- **Why does `LoadCalculator()` connect `Community 2` to `Community 0`, `Community 1`, `Community 3`, `Community 5`, `Community 6`, `Community 11`, `Community 13`, `Community 14`, `Community 17`, `Community 18`, `Community 19`, `Community 21`, `Community 22`, `Community 25`, `Community 29`, `Community 30`, `Community 31`, `Community 32`, `Community 37`, `Community 42`, `Community 45`, `Community 48`, `Community 50`, `Community 51`, `Community 55`, `Community 57`, `Community 63`, `Community 65`, `Community 68`?**
  _High betweenness centrality (0.023) - this node is a cross-community bridge._
- **Should `Community 1` be split into smaller, more focused modules?**
  _Cohesion score 0.05258033106134372 - nodes in this community are weakly interconnected._
- **Why does `formatPower()` connect `Community 1` to `Community 0`, `Community 2`, `Community 3`, `Community 5`, `Community 6`, `Community 11`, `Community 14`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Should `Community 2` be split into smaller, more focused modules?**
  _Cohesion score 0.047760088855979266 - nodes in this community are weakly interconnected._