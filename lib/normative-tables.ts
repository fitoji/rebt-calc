/**
 * Every normative table the calculator consults, in one place.
 *
 * This file holds values only: no derivation, no thresholds, no functions. The
 * modules that size lines and loads import what they need and keep the logic.
 * The point is that a change against the BOE has exactly one place to land, and
 * an audit can read the numbers without reading the arithmetic around them.
 *
 * Where the numbers come from, and the reference conditions that make them
 * valid, are stated per group. The guides themselves are tracked in
 * `data/documentacion/` as the transcribed PDFs.
 *
 *   guia_bt_10_sep03R1.pdf   -> simultaneity coefficients, ITA powers
 *   guia_bt_14_sep03R1.pdf   -> LGA admissible currents, neutral and tube table
 *   guia_bt_15_sep03R1.pdf   -> DI admissible currents
 *   guia_bt_anexo_2_sep03R1.pdf -> conductivity at each reference temperature
 *
 * The ITC-BT-19 tables have no guide PDF in the repository: they are transcribed
 * from UNE 20460-5-523:2004 as reproduced by Guía-BT-19 (feb 09 rev. 2).
 */

/* ------------------------------------------------------------------------- */
/* Nominal sections and installation vocabulary                              */
/* ------------------------------------------------------------------------- */

/** Nominal cross-sections in mm², as published. */
export const SECTIONS = [1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300, 400, 500, 630]

export const INSULATIONS = ['PVC', 'XLPE']
export const METHODS = ['A1', 'A2', 'B1', 'B2', 'C', 'E', 'F']

/* ------------------------------------------------------------------------- */
/* ITC-BT-25 · Housing circuit and room-point tables                         */
/* ------------------------------------------------------------------------- */

/** Official source for the housing circuit and point prescriptions. */
export const HOUSING_CIRCUIT_SOURCE = 'ITC-BT-25 §3, tabla 1 (BOE-A-2002-18099; redacción vigente tras RD 1053/2014)'
export const HOUSING_POINTS_SOURCE = 'ITC-BT-25 §4, tabla 2 (BOE-A-2002-18099)'

/** Table 1 rows as published; additional circuits C6/C7/C12 are derived in the consumer. */
export const HOUSING_CIRCUITS = {
  C1: { name: 'Iluminación', powerPerPointW: 200, fs: 0.75, fu: 0.5, socket: 'Punto de luz', breakerA: 10, maxPoints: 30, section: 1.5, tube: 16, note: 'Incluye conductor de protección.' },
  C2: { name: 'Tomas de uso general', powerPerPointW: 3450, fs: 0.2, fu: 0.25, socket: 'Base 16 A 2p+T', breakerA: 16, maxPoints: 20, section: 2.5, tube: 20 },
  C3: { name: 'Cocina y horno', powerPerPointW: 5400, fs: 0.5, fu: 0.75, socket: 'Base 25 A 2p+T', breakerA: 25, maxPoints: 2, section: 6, tube: 25 },
  C4: { name: 'Lavadora, lavavajillas y termo eléctrico', powerPerPointW: 3450, fs: 0.66, fu: 0.75, socket: 'Base 16 A 2p+T con fusibles o PIA de 16 A', breakerA: 20, maxPoints: 3, section: 4, tube: 20, note: 'Cada toma puede conectarse con 2,5 mm² desde una caja de derivación del circuito de 4 mm².' },
  C5: { name: 'Baño y cuarto de cocina', powerPerPointW: 3450, fs: 0.4, fu: 0.5, socket: 'Base 16 A 2p+T', breakerA: 16, maxPoints: 6, section: 2.5, tube: 20 },
  C8: { name: 'Calefacción eléctrica', powerPerPointW: null, fs: null, fu: null, socket: 'Toma de calefacción', breakerA: 25, maxPoints: null, section: 6, tube: 25, note: 'Potencia máxima permisible por circuito: 5.750 W.' },
  C9: { name: 'Aire acondicionado', powerPerPointW: null, fs: null, fu: null, socket: 'Toma de aire acondicionado', breakerA: 25, maxPoints: null, section: 6, tube: 25, note: 'Potencia máxima permisible por circuito: 5.750 W.' },
  C10: { name: 'Secadora', powerPerPointW: 3450, fs: 1, fu: 0.75, socket: 'Base 16 A 2p+T', breakerA: 16, maxPoints: 1, section: 2.5, tube: 20 },
  C11: { name: 'Automatización, gestión técnica y seguridad', powerPerPointW: null, fs: null, fu: null, socket: '—', breakerA: 10, maxPoints: null, section: 1.5, tube: 16, note: 'Potencia máxima permisible por circuito: 2.300 W.' },
  C13: { name: 'Recarga del vehículo eléctrico', powerPerPointW: null, fs: null, fu: null, socket: 'Base según ITC-BT-52', breakerA: null, maxPoints: null, section: 2.5, tube: 20, note: 'Potencia por toma, base y protección según la ITC-BT-52.' },
}

/** Minimum room point rules from table 2; `area`/`length` thresholds are interpreted by housing-points. */
export const HOUSING_POINT_RULES = {
  acceso: { C1: 1 }, vestibulo: { C1: 1, C2: 1 },
  salon: { C1: { above10: 2, otherwise: 1 }, C2: { perM2: 6, minimum: 3 }, C8: { heating: true, above10: 2, otherwise: 1 }, C9: { cooling: true, above10: 2, otherwise: 1 } },
  dormitorio: { C1: { above10: 2, otherwise: 1 }, C2: { perM2: 6, minimum: 3 }, C8: { heating: true, fixed: 1 }, C9: { cooling: true, fixed: 1 } },
  bano: { C1: 1, C5: 1, C8: { heating: true, fixed: 1 } },
  pasillo: { C1: { perM: 5, minimum: 1 }, C2: { aboveM: 5, above: 2, otherwise: 1 } },
  cocina: { C1: { above10: 2, otherwise: 1 }, C2: 2, C3: 1, C4: 3, C5: 3, C8: { heating: true, fixed: 1 }, C10: { dryer: true, fixed: 1 } },
  terraza: { C1: { above10: 2, otherwise: 1 } },
  garaje: { C1: { above10: 2, otherwise: 1 }, C2: { above10: 2, otherwise: 1 }, C13: { irve: true, fixed: 1 } },
}

/** Additional project-only circuits inherit a base circuit; these are not table 1 rows. */
export const HOUSING_DERIVED_CIRCUITS = { C6: { base: 'C1', name: 'Adicional de iluminación (C1)' }, C7: { base: 'C2', name: 'Adicional de tomas de uso general (C2)' }, C12: { base: null, name: 'Adicional de C3, C4 o C5', note: 'Toma las características del circuito base al que amplía.' } }

/** Table 1 explanatory notes retained alongside the cited source values. */
export const HOUSING_CIRCUIT_NOTES = [
  'Tensión considerada: 230 V entre fase y neutro.',
  'C8 y C9: potencia máxima permisible por circuito, 5.750 W.',
  'C11: potencia máxima permisible por circuito, 2.300 W.',
  'La sección corresponde a dos conductores y tierra con aislamiento de PVC bajo tubo empotrado (tabla 1 de la ITC-BT-19); otras condiciones pueden exigir más sección.',
  HOUSING_CIRCUITS.C4.note,
  HOUSING_CIRCUITS.C13.note,
  'C6, C7 y C12 son circuitos adicionales de C1, C2 y C3/C4/C5: toman las características del circuito base al que amplían.',
]

/* ------------------------------------------------------------------------- */
/* Guía-BT-ANEXO 2 · Cálculo de las caídas de tensión — conductividad (γ)     */
/* ------------------------------------------------------------------------- */

/**
 * Conductivity γ of copper in m/(Ω·mm²), as Table 3 of the anexo tabulates it:
 * γ₂₀ = 56, γ₇₀ = 48 and γ₉₀ = 44. The same table gives aluminium 35 / 30 / 28,
 * which the calculator does not need yet: it sizes copper, and `material` only
 * reaches the buried reference tables.
 *
 * The guide tells you to simplify with the worst case, the maximum service
 * temperature of the conductor, so γ₂₀ never sizes a line. ITC-BT-07 fixes
 * those maxima at 70 °C for thermoplastic insulation (PVC) and 90 °C for
 * thermosetting insulation (XLPE/EPR).
 */
export const COPPER_CONDUCTIVITY = { 20: 56, 70: 48, 90: 44 }

/* ------------------------------------------------------------------------- */
/* ITC-BT-19 · Table A — admissible currents, copper, not buried             */
/* ------------------------------------------------------------------------- */

/**
 * Column number as printed in the source table -> admissible current per
 * section. Amperes at 40 °C ambient air.
 *
 * The published table is deliberately simplified: installation methods whose
 * values are practically equal share one column, so a (method, loaded
 * conductors, insulation) triple maps onto one of twelve columns. Columns are
 * numbered 2..13 as printed, so the table viewer can point at the exact column
 * of the official document.
 *
 * Known erratum in the source: at 400 mm² the printed values of columns 9 and
 * 10 (699 A and 645 A) break the monotonic growth seen in every other row and
 * look transposed. They are kept verbatim rather than silently corrected.
 */
export const COLUMN_VALUES = {
  2: [11, 15, 20, 25, 34, 45, 59, null, null, null, null, null, null, null, null, null, null, null, null],
  3: [11.5, 16, 21, 27, 37, 49, 64, 77, 94, null, null, null, null, null, null, null, null, null, null],
  4: [13, 17.5, 23, 30, 40, 54, 70, 86, 103, null, null, null, null, null, null, null, null, null, null],
  5: [13.5, 18.5, 24, 32, 44, 59, 77, 96, 117, 149, 180, 208, 236, 268, 315, 361, 431, 493, 565],
  6: [15, 21, 27, 36, 50, 66, 84, 104, 125, 160, 194, 225, 260, 297, 350, 401, 480, 551, 632],
  7: [16, 22, 30, 37, 52, 70, 88, 110, 133, 171, 207, 240, 278, 317, 374, 430, 515, 592, 681],
  8: [16.5, 23, 31, 40, 54, 73, 95, 119, 145, 185, 224, 260, 299, 341, 401, 461, 552, 633, 728],
  9: [19, 26, 34, 44, 60, 81, 103, 127, 155, 199, 241, 280, 322, 368, 435, 500, 699, 687, 790],
  10: [20, 26.5, 36, 46, 65, 87, 110, 137, 167, 214, 259, 301, 343, 391, 468, 538, 645, 741, 853],
  11: [21, 29, 38, 49, 68, 91, 116, 144, 175, 224, 271, 314, 363, 415, 490, 563, 674, 774, 890],
  12: [24, 33, 45, 57, 76, 105, 123, 154, 188, 244, 296, 348, 404, 464, 552, 638, 770, 889, 1_028],
  13: [null, null, null, null, null, null, 140, 174, 210, 269, 327, 380, 438, 500, 590, 678, 812, 931, 1_071],
}

/** Printed column that each installation variant uses. */
export const COLUMN_BY_VARIANT = {
  'A1|3|PVC': 3,
  'A1|2|PVC': 4,
  'A1|3|XLPE': 6,
  'A1|2|XLPE': 7,
  'A2|3|PVC': 2,
  'A2|2|PVC': 3,
  'A2|3|XLPE': 5,
  'A2|2|XLPE': 6,
  'B1|3|PVC': 5,
  'B1|2|PVC': 6,
  'B1|3|XLPE': 8,
  'B1|2|XLPE': 10,
  'B2|3|PVC': 4,
  'B2|2|PVC': 5,
  'B2|3|XLPE': 7,
  'B2|2|XLPE': 8,
  'C|3|PVC': 6,
  'C|2|PVC': 8,
  'C|3|XLPE': 9,
  'C|2|XLPE': 11,
  'E|3|PVC': 7,
  'E|2|PVC': 9,
  'E|3|XLPE': 10,
  'E|2|XLPE': 12,
  'F|3|PVC': 8,
  'F|2|PVC': 10,
  'F|3|XLPE': 11,
  'F|2|XLPE': 13,
}

/* ------------------------------------------------------------------------- */
/* ITC-BT-19 · Tables C to I — correction factors                            */
/* ------------------------------------------------------------------------- */

/**
 * Thermal resistivity of the ground by terrain type, Table C.
 * Used to state the reference condition of the buried table, which assumes
 * 1.5 K·m/W.
 */
export const SOIL_RESISTIVITY = [
  { terrain: 'Inundado', value: 0.4 },
  { terrain: 'Muy humedo', value: 0.5 },
  { terrain: 'Humedo', value: 0.7 },
  { terrain: 'Poco humedo', value: 0.85 },
  { terrain: 'Seco', value: 1.0 },
  { terrain: 'Arcilloso muy seco', value: 1.2 },
  { terrain: 'Arenoso muy seco', value: 1.5 },
  { terrain: 'De piedra arenisca', value: 2.0 },
  { terrain: 'De piedra caliza', value: 2.5 },
]

/**
 * Buried under tube, Table D. Reference conditions: soil thermal resistivity
 * 1.5 K·m/W, ground temperature 25 °C, burial depth 70 cm.
 * Only XLPE insulation is tabulated.
 */
export const BURIED_TUBE_CURRENT = {
  copper: {
    3: [23, 30, 39, 48, 64, 82, 105, 130, 155, 190, 225, 260, 300, 335, 400, 455, 530, 610, 710],
    2: [27, 36, 46, 58, 77, 100, 130, 155, 183, 225, 265, 305, 340, 385, 440, 500, 570, 660, 735],
  },
  aluminium: {
    3: [null, 23, 30, 37, 49, 62, 82, 98, 115, 145, 175, 200, 230, 260, 305, 350, 405, 465, 530],
    2: [null, 27, 36, 44, 58, 77, 98, 120, 139, 170, 205, 230, 265, 295, 340, 385, 445, 510, 575],
  },
}

/** Circuit counts tabulated by the grouping tables. */
export const GROUPING_COUNTS = [1, 2, 3, 4, 6, 9, 12, 16, 20]

/**
 * Grouping of several circuits, Table E (UNE 20460-5-523 Table A.52-3).
 * Rows 2 to 5 are only tabulated up to 9 circuits: beyond that the published
 * table states that no additional reduction applies, so the 9-circuit value
 * holds.
 */
export const GROUPING_LAYOUTS = {
  embedded: {
    label: 'Empotrados o embutidos',
    factors: [1, 0.8, 0.7, 0.7, 0.55, 0.5, 0.45, 0.4, 0.4],
    cappedAtNine: false,
  },
  'single-layer-wall': {
    label: 'Capa unica sobre pared, suelo o superficie sin perforar',
    factors: [1, 0.85, 0.8, 0.75, 0.7, 0.7],
    cappedAtNine: true,
  },
  'single-layer-ceiling': {
    label: 'Capa unica fijada bajo techo',
    factors: [0.95, 0.8, 0.7, 0.7, 0.65, 0.6],
    cappedAtNine: true,
  },
  'perforated-tray': {
    label: 'Capa unica en bandeja perforada vertical u horizontal',
    factors: [1, 0.9, 0.8, 0.75, 0.75, 0.7],
    cappedAtNine: true,
  },
  'ladder-tray': {
    label: 'Capa unica con apoyo de bandeja escalera o abrazaderas',
    factors: [1, 0.85, 0.8, 0.8, 0.8, 0.8],
    cappedAtNine: true,
  },
}

/** Additional factor for cables installed in several layers, Table F. */
export const LAYER_FACTORS = [
  { layers: 2, factor: 0.8 },
  { layers: 3, factor: 0.73 },
  { layers: 5, factor: 0.7 },
  { layers: 8, factor: 0.68 },
  { layers: 9, factor: 0.66 },
]

/**
 * Tubes in contact, horizontal, installed in air, Table G.
 * Rows are the number of vertical layers, columns the number of tubes in
 * horizontal, from 1 to 6.
 */
export const TUBES_CONTACT_AIR = [
  [1.0, 0.94, 0.91, 0.88, 0.87, 0.86],
  [0.92, 0.87, 0.84, 0.81, 0.8, 0.79],
  [0.85, 0.81, 0.78, 0.76, 0.75, 0.74],
  [0.82, 0.78, 0.74, 0.73, 0.72, 0.72],
  [0.8, 0.76, 0.72, 0.71, 0.7, 0.7],
  [0.79, 0.75, 0.71, 0.7, 0.69, 0.68],
]

/**
 * Multiconductor cables in buried tubes, one cable per tube, Table H.
 * Columns are the distance between tubes: in contact, 0.25 m, 0.50 m and 1.0 m.
 */
export const BURIED_CABLE_SPACING = {
  spacings: [0, 0.25, 0.5, 1.0],
  factors: {
    2: [0.85, 0.9, 0.95, 0.95],
    3: [0.75, 0.85, 0.9, 0.95],
    4: [0.7, 0.8, 0.85, 0.9],
    5: [0.65, 0.8, 0.85, 0.9],
    6: [0.6, 0.8, 0.8, 0.9],
  },
}

/**
 * Tubes in contact, buried or embedded in concrete, several layers, Table I.
 * Rows are the number of tubes in horizontal (2 to 6), columns the number of
 * vertical layers (1 to 6).
 */
export const TUBES_CONTACT_BURIED = {
  2: [0.87, 0.71, 0.62, 0.57, 0.53, 0.5],
  3: [0.77, 0.62, 0.53, 0.48, 0.45, 0.42],
  4: [0.72, 0.57, 0.48, 0.44, 0.4, 0.38],
  5: [0.68, 0.53, 0.45, 0.4, 0.37, 0.35],
  6: [0.65, 0.5, 0.42, 0.38, 0.35, 0.32],
}

/* ------------------------------------------------------------------------- */
/* ITC-BT-14 and ITC-BT-15 · instalaciones de enlace admissible currents     */
/* ------------------------------------------------------------------------- */

/**
 * These instructions do not send the LGA and DI to the ITC-BT-19 columns alone.
 * They reprint their own tables for the cable families those lines may use, and
 * the two sets disagree: at 10 mm² 3 loaded in air the ITC-BT-19 B1 column gives
 * 54 A while the guide's own table gives 60 A. Where a guide publishes a value
 * it wins, because it is the instruction that governs the line; everywhere else
 * the caller falls back to the ITC-BT-19 tables.
 */

export const SECTIONS_LGA = [10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240]
export const SECTIONS_DI = [6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240]

/**
 * Guía-BT-14 tabla A (copper RZ1-K) and tabla B (aluminium RZ1-Al): unipolar
 * cable, 40 °C ambient, three loaded conductors; buried rows already include the
 * 0.8 factor of ITC-BT-07 §3.1.3 with a 25 °C ground.
 */
export const BT14_AIR_COPPER = [60, 80, 106, 131, 159, 202, 245, 284, 338, 386, 455]
export const BT14_BURIED_COPPER = [77, 100, 128, 152, 184, 224, 268, 304, 340, 384, 440]
export const BT14_AIR_ALUMINIUM = [65, 82, 102, 124, 158, 192, 223, 258, 294, 372]
export const BT14_BURIED_ALUMINIUM = [78, 100, 120, 144, 186, 208, 236, 264, 300, 344]

/**
 * Guía-BT-15 tabla C (ES07Z1-K, 450/750 V), tabla D (RZ1-K unipolar) and tabla E
 * (RZ1-K multiconductor): method B column 8 at 40 °C in air, and ITC-BT-07
 * §3.1.3 at 25 °C buried.
 */
export const BT15_C_SINGLE = [36, 50, 66, 84, 104, null, null, null, null, null, null, null]
export const BT15_C_THREE = [32, 44, 59, 77, 96, 117, 149, 180, 208, 236, 268, 315]
export const BT15_D_AIR_SINGLE = [49, 68, 91, 116, 144, null, null, null, null, null, null, null]
export const BT15_D_AIR_THREE = [44, 60, 80, 106, 131, 159, 202, 245, 284, 338, 386, 455]
export const BT15_D_BURIED_SINGLE = [71, 94, 122, 157, 186, null, null, null, null, null, null, null]
export const BT15_D_BURIED_THREE = [58, 77, 100, 128, 152, 184, 224, 268, 304, 340, 384, 440]
export const BT15_E_AIR_SINGLE = [49, 68, 91, 116, 144, null, null, null, null, null, null, null]
export const BT15_E_AIR_THREE = [44, 60, 80, 106, 131, 159, 202, 245, 284, 338, 386, 455]
export const BT15_E_BURIED_SINGLE = [65, 86, 113, 147, 176, null, null, null, null, null, null, null]
export const BT15_E_BURIED_THREE = [53, 70, 92, 120, 144, 172, 208, 248, 284, 320, 360, 416]

/**
 * ITC-BT-14 tabla 1 · neutral section and tube diameter per phase section, as
 * printed. Two rows are split by material because aluminium has no 10 mm²
 * column: 10 (Cu) and 16 (Al).
 *
 * `LGA_NEUTRAL_SECTION` below is the same table reduced to the copper lookup the
 * calculator uses. Both shapes are kept because the printed one is shown to the
 * user verbatim and the numeric one is consulted; deriving one from the other
 * would rewrite the printed strings.
 */
export const BT14_NEUTRAL_ROWS = [
  ['10 (Cu)', '10 (Cu)', 75],
  ['16 (Cu)', '10 (Cu)', 75],
  ['16 (Al)', '16 (Al)', 75],
  ['25', '16', 110],
  ['35', '16', 110],
  ['50', '25', 125],
  ['70', '35', 140],
  ['95', '50', 140],
  ['120', '70', 160],
  ['150', '70', 160],
  ['185', '95', 180],
  ['240', '120', 200],
]

/** ITC-BT-14 tabla 1, copper phase → neutral, for lookup. */
export const LGA_NEUTRAL_SECTION = new Map([
  [10, 10],
  [16, 10],
  [25, 16],
  [35, 16],
  [50, 25],
  [70, 35],
  [95, 50],
  [120, 70],
  [150, 70],
  [185, 95],
  [240, 120],
])

/**
 * ITC-BT-14 tabla 1, phase section → outer tube diameter (mm). Both the copper
 * and the aluminium row of 16 mm² ask for the same tube.
 */
export const LGA_TUBE_DIAMETER = new Map([
  [10, 75],
  [16, 75],
  [25, 110],
  [35, 110],
  [50, 125],
  [70, 140],
  [95, 140],
  [120, 160],
  [150, 160],
  [185, 180],
  [240, 200],
])

/* ------------------------------------------------------------------------- */
/* ITC-BT-10 · simultaneity and elevator reference powers                    */
/* ------------------------------------------------------------------------- */

/** Coefficient table, indexed by dwelling count; beyond 21, ITC-BT-10 §3 continues in 0.5 steps. */
const DWELLING_SIMULTANEITY_COEFFICIENTS = [
  0, 1, 2, 3, 3.8, 4.6, 5.4, 6.2, 7, 7.8, 8.5,
  9.2, 9.9, 10.6, 11.3, 11.9, 12.5, 13.1, 13.7, 14.3, 14.8, 15.3,
]

/** ITA elevator types from ITC-BT-10, reference motor power in kW. */
export const ITA_POWER_KW = {
  'ITA-1': 4.5,
  'ITA-2': 7.5,
  'ITA-3': 11.5,
  'ITA-4': 18.5,
  'ITA-5': 29.5,
  'ITA-6': 46,
}

/**
 * La tabla de tipos de aparato elevador (ITA) de la ITC-BT-10, con la potencia
 * de su motor tomada de `ITA_POWER_KW`: las dos caras del mismo dato no pueden
 * separarse. `carga` en kg, `personas` de cabina, `velocidad` en m/s.
 *
 * Filas: [tipo, carga, personas, velocidad, potencia del motor (kW)].
 */
export const ITA_TYPES = [
  { type: 'ITA-1', carga: 400, personas: 5, velocidad: 0.63, potencia: ITA_POWER_KW['ITA-1'] },
  { type: 'ITA-2', carga: 400, personas: 5, velocidad: 1, potencia: ITA_POWER_KW['ITA-2'] },
  { type: 'ITA-3', carga: 630, personas: 8, velocidad: 1, potencia: ITA_POWER_KW['ITA-3'] },
  { type: 'ITA-4', carga: 630, personas: 8, velocidad: 1.6, potencia: ITA_POWER_KW['ITA-4'] },
  { type: 'ITA-5', carga: 1000, personas: 13, velocidad: 1.6, potencia: ITA_POWER_KW['ITA-5'] },
  { type: 'ITA-6', carga: 1000, personas: 13, velocidad: 2.5, potencia: ITA_POWER_KW['ITA-6'] },
]

/* ------------------------------------------------------------------------- */
/* ITC-BT-25 · dwelling power steps                                          */
/* ------------------------------------------------------------------------- */

/**
 * ITC-BT-25, tabla A — power steps foreseen for a dwelling on a single-phase
 * 230 V supply. The step fixes the rating of the general automatic switch
 * (IGA), so the two columns are read together.
 *
 * Rows: [grado de electrificación, potencia prevista (W), IGA (A)].
 */
const HOUSING_POWER_STEPS_VALUES = [
  ['Básica', 5750, 25],
  ['Básica', 7360, 32],
  ['Elevada', 9200, 40],
  ['Elevada', 11500, 50],
  ['Elevada', 14490, 63],
]

/* ------------------------------------------------------------------------- */
/* ICP · normalized contracting series                                       */
/* ------------------------------------------------------------------------- */

/**
 * Potencias de contratación normalizadas por ICP, in amperes, for a
 * single-phase supply. It is the modern contracting series — it brings 16 A and
 * 32 A and leaves out the 15 · 30 · 35 · 45 of the older ICP-M family of
 * UNE 20-317 — because it is the one tabla A already reads: 7 360 W is a 32 A
 * step there. The list is complete from 1,5 A because the ICP also exists in
 * premises and general services, not only in dwellings.
 */
const ICP_RATINGS_VALUES = [1.5, 3, 3.5, 5, 7.5, 10, 16, 20, 25, 32, 40, 50, 63]

/**
 * Normative basis and user-facing caveat for the single-user scenario, which
 * covers one or two supplies: without an LGA the measurement goes in a caja de
 * protección y medida. Quotes are verbatim from the consolidated RD 842/2002
 * (BOE-A-2002-18099).
 */
export const SINGLE_USER_SOURCE = {
  calculation: 'Sin línea general: con uno o dos suministros la medida va en caja de protección y medida.',
  didactic: 'ITC-BT-12 §2.1: «En este caso se podrán simplificar las instalaciones de enlace al coincidir en el mismo lugar la Caja General de Protección y la situación del equipo de medida y no existir, por tanto, la Línea general de alimentación». §2.2.1: «El esquema 2.1 puede generalizarse para dos usuarios alimentados desde el mismo lugar». ITC-BT-13 §2: «Para el caso de suministros para un único usuario o dos usuarios alimentados desde el mismo lugar… al no existir línea general de alimentación, podrá simplificarse la instalación colocando en un único elemento, la caja general de protección y el equipo de medida; dicho elemento se denominará caja de protección y medida». ITC-BT-15 §3 reserva la caída del 1,5 % para «derivaciones individuales en suministros para un único usuario en que no existe línea general de alimentación»; aplicarla a dos suministros es decisión del usuario.',
} as const

/**
 * Shared source of regulatory values and explicitly labeled project defaults.
 * Every entry binds its values either to an exact REBT provision or to a clear
 * non-regulatory explanation, so defaults cannot masquerade as requirements.
 */
export const NORMATIVE_REGISTRY = {
  'housing.power': {
    source: 'ITC-BT-10 §2.2; ITC-BT-25 §§2.1, 3',
    values: { voltageV: 230, steps: HOUSING_POWER_STEPS_VALUES },
  },
  'icp.ratings': {
    source: 'Potencias de contratación normalizadas por ICP (serie moderna); UNE 20-317 para la familia ICP-M',
    values: { ratingsA: ICP_RATINGS_VALUES },
  },
  'simultaneity.dwellings': {
    source: 'ITC-BT-10 §3.1, tabla 1',
    values: { coefficients: DWELLING_SIMULTANEITY_COEFFICIENTS, continuationStep: 0.5 },
  },
  'voltage-drop.enlace': {
    source: 'ITC-BT-14 §3; ITC-BT-15 §3',
    values: {
      scenarios: [
        { id: 'centralized', label: 'Contadores totalmente centralizados', lga: 0.5, di: 1 },
        { id: 'partial', label: 'Contadores en más de un lugar', lga: 1, di: 0.5 },
        { id: 'single-user', label: 'Usuario único o dos usuarios, sin LGA', lga: null, di: 1.5 },
      ],
    },
  },
  'differential.housing': {
    source: 'ITC-BT-25 §§2.1, 2.3.2',
    values: { sensitivityMa: 30, circuitsPerDifferential: 5 },
  },
  'loads.commercial': {
    source: 'ITC-BT-10 §§3.3, 4.1',
    values: { powerPerM2W: 100, minimumSupplyPowerW: 3450, simultaneity: 1 },
  },
  'loads.garage': {
    source: 'ITC-BT-10 §3.4',
    values: { naturalPowerPerM2W: 10, forcedPowerPerM2W: 20, minimumSupplyPowerW: 3450, simultaneity: 1 },
  },
  'loads.industry-concentration': {
    source: 'ITC-BT-10 §4.2',
    values: { powerPerM2W: 125, minimumSupplyPowerW: 10_350, simultaneity: 1 },
  },
  'loads.industry-specific-default': {
    source: 'Project default; ITC-BT-10 §4.2 applies only to buildings for a concentration of industries',
    values: { powerPerM2W: 125, minimumSupplyPowerW: 10_350 },
  },
  'voltage-drop.interior': {
    source: 'ITC-BT-19 §2.2.2',
    values: { dwelling: 3, lighting: 3, other: 5, industryOwnTransformerLighting: 4.5, industryOwnTransformerOther: 6.5 },
  },
  'housing.circuit-limits': {
    source: 'ITC-BT-25 §3, tabla 1, nota (2)',
    values: { C8: 5750, C9: 5750, maxDropPercent: 3 },
  },
  'service-load.project-defaults': {
    source: 'Project criteria; motorCoefficient is not a building load forecasting rule in ITC-BT-10',
    values: { motorCoefficient: 1.25 },
  },
  'documentation.classification': {
    source: 'ITC-BT-04 §3.1',
    values: {
      groups: {
        a: { title: 'Industrias en general', limitW: 20_000 },
        b: { title: 'Locales húmedos, polvorientos o con riesgo de corrosión; bombas de extracción o elevación de agua', limitW: 10_000 },
        c: { title: 'Locales mojados; generadores y convertidores; conductores aislados para caldeo', limitW: 10_000 },
        d: { title: 'Instalaciones de carácter temporal', limitW: 50_000 },
        e: { title: 'Edificios de viviendas, locales comerciales y oficinas (no pública concurrencia)', limitW: 100_000 },
        f: { title: 'Viviendas unifamiliares', limitW: 50_000 },
        g: { title: 'Aparcamientos con ventilación forzada', unconditional: true, limit: 'cualquiera que sea su ocupación' },
        h: { title: 'Aparcamientos con ventilación natural', limitSpaces: 5, limit: 'más de 5 plazas' },
        i: { title: 'Locales de pública concurrencia', unconditional: true, limit: 'sin límite' },
        j: { title: 'Líneas BT con apoyos comunes con AT; máquinas de elevación y transporte; tensiones especiales; rótulos luminosos; cercas eléctricas; redes de distribución', unconditional: true, limit: 'sin límite de potencia' },
        k: { title: 'Alumbrado exterior', limitW: 5_000 },
        l: { title: 'Locales con riesgo de incendio o explosión, excepto aparcamientos', unconditional: true, limit: 'sin límite' },
        m: { title: 'Quirófanos y salas de intervención', unconditional: true, limit: 'sin límite' },
        n: { title: 'Piscinas y fuentes', limitW: 5_000 },
        z: { title: 'Recarga de vehículo eléctrico', irveIndoorLimitW: 50_000, irveOutdoorLimitW: 10_000, irveMode4Unconditional: true, limit: 'P > 50 kW; en el exterior > 10 kW; modo 4 sin límite' },
      },
    },
  },
  'housing.interior-defaults': {
    source: 'Project defaults; not a regulatory prescription',
    values: { circuitsByGrade: { basic: 5, elevated: 10 } },
  },
  'inspection.initial': {
    source: 'ITC-BT-05 §4.1',
    values: {
      quote: 'Serán objeto de inspección, una vez ejecutadas las instalaciones, sus ampliaciones o modificaciones de importancia y previamente a ser documentadas ante el órgano competente…',
      groups: {
        a: { title: 'Instalaciones industriales que precisen proyecto', limitW: 100_000, limit: 'Potencia instalada > 100 kW' },
        b: { title: 'Locales de pública concurrencia', unconditional: true, limit: 'sin límite' },
        c: { title: 'Locales con riesgo de incendio o explosión, de clase I', unconditional: true, limit: 'excepto aparcamientos o estacionamientos de menos de 25 plazas' },
        d: { title: 'Locales mojados', limitW: 25_000, limit: 'Potencia instalada > 25 kW' },
        e: { title: 'Piscinas', limitW: 10_000, limit: 'Potencia instalada > 10 kW' },
        f: { title: 'Quirófanos y salas de intervención', unconditional: true, limit: 'sin límite' },
        g: { title: 'Instalaciones de alumbrado exterior', limitW: 5_000, limit: 'Potencia instalada > 5 kW' },
        h: { title: 'Estaciones de recarga para vehículo eléctrico que requieran proyecto', unconditional: true, limit: 'sin límite; el proyecto necesario ya filtra' },
      },
    },
  },
}

// Stable public names used by calculation and presentation modules.
export const HOUSING_POWER_STEPS = NORMATIVE_REGISTRY['housing.power'].values.steps
export const HOUSING_POWER_VOLTAGE = NORMATIVE_REGISTRY['housing.power'].values.voltageV
export const ICP_RATINGS = NORMATIVE_REGISTRY['icp.ratings'].values.ratingsA
export const ITC_BT_10_COEFFICIENTS = NORMATIVE_REGISTRY['simultaneity.dwellings'].values.coefficients
export const INTERIOR_VOLTAGE_DROP_LIMITS = NORMATIVE_REGISTRY['voltage-drop.interior'].values
export const HOUSING_CIRCUIT_POWER_LIMITS = NORMATIVE_REGISTRY['housing.circuit-limits'].values

/** Paso con el que la tabla 1 de la ITC-BT-10 continúa por encima de 21 viviendas. */
const SIMULTANEITY_CONTINUATION_STEP = NORMATIVE_REGISTRY['simultaneity.dwellings'].values.continuationStep

/**
 * La fila de continuación de la tabla 1 tal como se imprime, con las dos cifras
 * que ya están en el registro: la última publicada y el paso de continuación.
 */
const SIMULTANEITY_CONTINUATION_ROW = [
  'n > 21',
  `${String(ITC_BT_10_COEFFICIENTS.at(-1)).replace('.', ',')} + (n − 21) × ${String(SIMULTANEITY_CONTINUATION_STEP).replace('.', ',')}`,
]

/* ------------------------------------------------------------------------- */
/* Reference tables shown in the dialog                                      */
/* ------------------------------------------------------------------------- */

/**
 * Guía-BT-26 §6.1.1, ed. sep 03 rev 1: los conductores aislados habituales en
 * los circuitos interiores. El símbolo de cada clase viaja en la designación.
 */
export const ITC_BT_26_CONDUCTORS = [
  ['H07V-U', 'Conductor unipolar aislado de tensión asignada 450/750 V, con conductor de cobre clase 1 (–U) y aislamiento de policloruro de vinilo (V).', 'UNE 21.031-3'],
  ['H07V-R', 'Conductor unipolar aislado de tensión asignada 450/750 V, con conductor de cobre clase 2 (–R) y aislamiento de policloruro de vinilo (V).', 'UNE 21.031-3'],
  ['H07V-K', 'Conductor unipolar aislado de tensión asignada 450/750 V, con conductor de cobre clase 5 (–K) y aislamiento de policloruro de vinilo (V).', 'UNE 21.031-3'],
]

/** Each with the document it comes from, so the viewer can cite it. */
export const GUIDE_TABLES = [
  {
    key: 'BT14-A',
    title: 'Guía-BT-14 · tabla A — Cobre, cable unipolar RZ1-K (A)',
    doc: 'ITC-BT-14 §3. Ampliación no aplicable: los valores son de tres conductores cargados.',
    head: ['Instalación', ...SECTIONS_LGA.map(String)],
    rows: [
      ['Tubos empotrados, superficial, canal o conducto cerrado', ...BT14_AIR_COPPER],
      ['Tubos enterrados (ITC-BT-07, factor 0,8)', ...BT14_BURIED_COPPER],
    ],
  },
  {
    key: 'BT14-B',
    title: 'Guía-BT-14 · tabla B — Aluminio, cable unipolar RZ1-Al (A)',
    doc: 'ITC-BT-14 §3. Referencia: 16 a 240 mm², tres conductores cargados.',
    head: ['Instalación', ...SECTIONS_LGA.slice(1).map(String)],
    rows: [
      ['Tubos empotrados, superficial, canal o conducto cerrado', ...BT14_AIR_ALUMINIUM],
      ['Tubos enterrados (ITC-BT-07, factor 0,8)', ...BT14_BURIED_ALUMINIUM],
    ],
  },
  {
    key: 'BT14-1',
    title: 'Guía-BT-14 · tabla 1 — Sección del neutro y diámetro del tubo',
    doc: 'ITC-BT-14 §3. El neutro es aproximadamente el 50 % de la fase, nunca inferior a la tabla.',
    head: ['Fase (mm²)', 'Neutro (mm²)', 'Ø exterior del tubo (mm)'],
    rows: BT14_NEUTRAL_ROWS,
  },
  {
    key: 'BT15-C',
    title: 'Guía-BT-15 · tabla C — ES07Z1-K (450/750 V), método B (A)',
    doc: 'ITC-BT-15 §3. sm: suministro monofásico; st: trifásico. 40 °C de ambiente.',
    head: ['Instalación', ...SECTIONS_DI.map(String)],
    rows: [
      ['Tubos empotrados o en montaje superficial · sm', ...BT15_C_SINGLE],
      ['Tubos empotrados o en montaje superficial · st', ...BT15_C_THREE],
    ],
  },
  {
    key: 'BT15-D',
    title: 'Guía-BT-15 · tabla D — RZ1-K unipolar (0,6/1 kV) (A)',
    doc: 'ITC-BT-15 §3. Las filas enterradas parten de ITC-BT-07 §3.1.3, terreno a 25 °C.',
    head: ['Instalación', ...SECTIONS_DI.map(String)],
    rows: [
      ['Tubos enterrados · sm', ...BT15_D_BURIED_SINGLE],
      ['Tubos enterrados · st', ...BT15_D_BURIED_THREE],
      ['Empotrado, superficial, canal o conducto · sm', ...BT15_D_AIR_SINGLE],
      ['Empotrado, superficial, canal o conducto · st', ...BT15_D_AIR_THREE],
    ],
  },
  {
    key: 'BT15-E',
    title: 'Guía-BT-15 · tabla E — RZ1-K multiconductor (0,6/1 kV) (A)',
    doc: 'ITC-BT-15 §3. Es el cable que la instrucción pide para la derivación enterrada.',
    head: ['Instalación', ...SECTIONS_DI.map(String)],
    rows: [
      ['Tubos enterrados · sm', ...BT15_E_BURIED_SINGLE],
      ['Tubos enterrados · st', ...BT15_E_BURIED_THREE],
      ['Empotrado, superficial, canal o conducto · sm', ...BT15_E_AIR_SINGLE],
      ['Empotrado, superficial, canal o conducto · st', ...BT15_E_AIR_THREE],
    ],
  },
  {
    key: 'T25-A',
    title: 'Tabla A · Escalones de potencia prevista · ITC-BT-25',
    doc: 'ITC-BT-25 §2.1 y §3, tabla A. Suministros monofásicos a 230 V: el escalón fija el calibre del interruptor general automático (IGA).',
    head: ['Electrificación', 'Potencia (W)', 'IGA (A)'],
    rows: HOUSING_POWER_STEPS,
  },
  {
    key: 'T10-CS',
    title: 'Coeficiente de simultaneidad · ITC-BT-10 §3.1',
    doc: `ITC-BT-10 §3.1, tabla 1. Se aplica sobre la potencia media por vivienda; por encima de ${ITC_BT_10_COEFFICIENTS.length - 1} viviendas la serie continúa ${String(SIMULTANEITY_CONTINUATION_STEP).replace('.', ',')} por vivienda.`,
    head: ['N.º de viviendas (n)', 'Coeficiente de simultaneidad'],
    rows: [
      ...ITC_BT_10_COEFFICIENTS.slice(1).map((coefficient, index) => [index + 1, coefficient]),
      SIMULTANEITY_CONTINUATION_ROW,
    ],
  },
  {
    key: 'ITA',
    title: 'Tipos de ascensor · ITA',
    doc: 'ITC-BT-10. La potencia es orientativa: al elegir un ITA se precarga en Potencia real, y si el fabricante declara otra, prevalece la real.',
    head: ['Tipo', 'Carga (kg)', 'Personas', 'Velocidad (m/s)', 'Potencia (kW)'],
    rows: ITA_TYPES.map(ita => [ita.type, ita.carga, ita.personas, ita.velocidad, ita.potencia]),
  },
  {
    key: 'BT26',
    title: 'Guía-BT-26 · §6.1.1 — Conductores aislados de los circuitos interiores',
    doc: 'Guía-BT-26 §6.1.1 (ed. sep 03, rev 1). Los conductores activos son de cobre, aislados y con tensión asignada de 450/750 V como mínimo. La UNE 21 022 define las clases de conductor y el símbolo que lleva la designación: clase 1, conductor rígido de un solo alambre (–U); clase 2, conductor rígido de varios alambres cableados (–R); clase 5, conductor flexible de varios alambres finos, no apto para usos móviles (–K). La UNE 21.031-3 es la norma de aplicación de los tres productos.',
    head: ['Tipo', 'Producto', 'Norma de aplicación'],
    rows: ITC_BT_26_CONDUCTORS,
  },
]
