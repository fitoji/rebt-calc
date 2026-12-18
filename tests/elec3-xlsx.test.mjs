import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

import * as XLSX from 'xlsx'

import { ELEC3_COLUMNS, buildDwellingDocument } from '../lib/elec3.mjs'
import { ELEC3_TEXT } from '../lib/elec3-i18n.mjs'
import { ELEC3_XLSX_PARAMETERS, buildElec3Xlsx, elec3XlsxFileName } from '../lib/elec3-xlsx.mjs'
import { housingCircuitSizing } from '../lib/housing-circuits.mjs'
import { defaultLineState, lineInputFromState } from '../lib/line-state.mjs'
import { sizeLine } from '../lib/line-sizing.mjs'

/** El documento real de una vivienda: la DI, dos circuitos y la hoja 2 declarada. */
function dwellingDocument(overrides = {}) {
  return buildDwellingDocument({
    obra: 'Carrer Major 1',
    data: '01/01/2026',
    totalKw: 5.75,
    lga: { potencia: 8.05, seccio: 10, proteccio: 40, neutre: 10, terra: 10, tub: 40, caiguda: 0.7 },
    aillament: 500,
    installationType: 'tuboEncastrado',
    derivation: {
      label: 'Derivación individual',
      powerW: 5750,
      simultaneitat: 100,
      lengthM: 20,
      installation: 'air',
      tubeDiameter: 32,
      result: {
        documentable: {
          finalSection: 10,
          effectiveSection: 10,
          ratedCurrent: 25,
          protection: 10,
          neutralSection: 10,
          protectiveSection: 10,
          dropPercent: 0.9,
          cableType: 'ES07Z1-K 450/750 V',
          momentKwM: (5750 / 1000) * 20,
        },
      },
    },
    circuits: [
      {
        id: 'C1',
        label: 'C1 · Iluminación',
        powerW: 1150,
        simultaneitat: 75,
        lengthM: 12,
        breakerA: 10,
        section: 1.5,
        momentKwM: (1150 / 1000) * 12,
        dropPercent: 0.5,
        cableType: 'H07V-K 450/750 V',
        neutralSection: 1.5,
        protectiveSection: 1.5,
        installation: 'air',
        tubeDiameter: 16,
      },
      {
        id: 'C2',
        label: 'C2 · Tomas de uso general',
        powerW: 3450,
        simultaneitat: 50,
        lengthM: 10,
        breakerA: 16,
        section: 2.5,
        momentKwM: (3450 / 1000) * 10,
        dropPercent: 1.25,
        cableType: 'H07V-K 450/750 V',
        neutralSection: 2.5,
        protectiveSection: 2.5,
        installation: 'air',
        tubeDiameter: 20,
      },
    ],
    administrative: {
      titular: 'Ana Pérez Ruiz',
      uso: 'Vivienda habitual',
      emplazamiento: { calle: 'Carrer Major', numero: '12', piso: '3º', puerta: 'B', localidad: 'Girona', codigoPostal: '17001' },
      instalacion: 'nueva',
      distribuidora: 'e-Distribución',
      resistenciaTierraOhm: 12.5,
      superficieLocalM2: 84.6,
      seccionDi: 10,
      potenciaMaximaAdmisibleKw: (25 * 230) / 1000,
      tensionV: 230,
      potenciaInstalarKw: 5.75,
      igaA: 25,
      diferenciales: [{ circuito: 'C1, C2', nombre: 'Tipo A', sensibilidadMa: 30 }],
    },
    ...overrides,
  })
}

/**
 * El documento de una vivienda con los números del motor: la DI que dimensiona
 * `sizeLine` con la misma entrada que arma el proyecto y dos circuitos con la
 * caída de `housingCircuitSizing`. Las fórmulas de la hoja tienen que reproducir
 * estos números, no unos literales de prueba.
 */
function engineDocument({ system = 'single-phase', insulation = 'PVC' } = {}) {
  const diInput = lineInputFromState(
    { ...defaultLineState('di'), powerW: 5750, lengthM: 20, protectionA: 10, tubeDiameter: 32, insulation },
    system,
    'di',
  )
  const diResult = sizeLine(diInput)

  const circuits = [
    { id: 'C1', label: 'C1 · Iluminación', powerW: 750, powerTerms: { powerPerPointW: 200, points: 10, fs: 0.75, fu: 0.5 }, breakerA: 10, tableSection: 1.5, lengthM: 12, tube: 16 },
    { id: 'C2', label: 'C2 · Tomas de uso general', powerW: 3450, powerTerms: { powerPerPointW: 3450, points: 20, fs: 0.2, fu: 0.25 }, breakerA: 16, tableSection: 2.5, lengthM: 10, tube: 20 },
  ].map(circuit => {
    const { documentable } = housingCircuitSizing(
      { id: circuit.id, breakerA: circuit.breakerA, section: circuit.tableSection },
      circuit.lengthM,
    )
    return {
      id: circuit.id,
      label: circuit.label,
      powerW: circuit.powerW,
      powerTerms: circuit.powerTerms,
      simultaneitat: 100,
      lengthM: circuit.lengthM,
      breakerA: circuit.breakerA,
      section: documentable.effectiveSection,
      momentKwM: (circuit.powerW / 1000) * circuit.lengthM,
      dropPercent: documentable.dropPercent,
      neutralSection: documentable.effectiveSection,
      protectiveSection: documentable.effectiveSection,
      installation: 'air',
      tubeDiameter: circuit.tube,
    }
  })

  return buildDwellingDocument({
    obra: 'Carrer Major 1',
    data: '01/01/2026',
    totalKw: 5.75,
    lga: { potencia: 8.05, seccio: 10, proteccio: 40, neutre: 10, terra: 10, tub: 40, caiguda: 0.7 },
    aillament: 500,
    installationType: 'tuboEncastrado',
    derivation: {
      label: 'Derivación individual',
      powerW: 5750,
      powerTerms: { powerW: 5750 },
      simultaneitat: 100,
      cosPhi: diInput.cosPhi,
      lengthM: 20,
      installation: 'air',
      tubeDiameter: 32,
      result: diResult,
    },
    circuits,
    administrative: {
      titular: 'Ana Pérez Ruiz',
      igaA: 25,
      potenciaMaximaAdmisibleKw: (25 * 230) / 1000,
      tensionV: 230,
    },
  })
}

/** Los bytes y el libro leído con SheetJS, con los formatos de número. */
function readWorkbook(document = dwellingDocument(), options = {}) {
  const bytes = buildElec3Xlsx({ document, text: ELEC3_TEXT.es, dwellingLabel: 'Vivienda 1', ...options })
  return { bytes, workbook: XLSX.read(bytes, { type: 'array', cellStyles: true }) }
}

/** La celda de una fila y columna 1-based, o `null` si el escritor la dejó vacía. */
function cellAt(sheet, row, column) {
  return sheet[XLSX.utils.encode_cell({ r: row - 1, c: column })] ?? null
}

/** El texto de una celda; vacío cuando no la hay. */
function textAt(sheet, row, column) {
  const cell = cellAt(sheet, row, column)
  return cell == null ? '' : String(cell.v)
}

/** La dirección de una celda, en la notación del libro. */
function ref(row, column) {
  return XLSX.utils.encode_cell({ r: row - 1, c: column })
}

/** La columna del modelo, por su clave. */
function columnIndex(key) {
  const index = ELEC3_COLUMNS.findIndex(column => column.key === key)
  assert.ok(index >= 0, `la columna «${key}」 está en el modelo`)
  return index
}

/** La fila de una hoja que lleva ese rótulo en su primera columna, 1-based. */
function rowOfLabel(sheet, label) {
  const range = XLSX.utils.decode_range(sheet['!ref'])
  for (let row = range.s.r; row <= range.e.r; row += 1) {
    const cell = sheet[XLSX.utils.encode_cell({ r: row, c: 0 })]
    if (cell != null && String(cell.v) === label) return row + 1
  }
  assert.fail(`la hoja no trae la fila «${label}」`)
}

/** La fila 1-based del bloque de parámetros que lleva ese parámetro. */
function parameterRow(sheet, key) {
  return rowOfLabel(sheet, ELEC3_XLSX_PARAMETERS[key])
}

/** El número del bloque de parámetros, tal como quedó escrito en la hoja. */
function parameterValue(sheet, key) {
  const cell = cellAt(sheet, parameterRow(sheet, key), 1)
  assert.ok(cell != null, `el bloque de parámetros lleva «${key}」`)
  assert.equal(cell.t, 'n', `el parámetro «${key}」 es un número`)
  return cell.v
}

/** Dos números que el documento imprime iguales: la comparación es la del impreso. */
function same(a, b) {
  return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b))
}

/**
 * El resultado de la fórmula, evaluado con los números de las celdas del propio
 * libro: un evaluador mínimo de las operaciones que el modelo escribe
 * —referencias relativas o absolutas, números, paréntesis, `+`, `-`, `*` y `/`—
 * para no suponer la forma de la fórmula. Exige que toda referencia sea un
 * número: si alguna fuera texto, la fórmula no reproduciría nada.
 */
function recompute(sheet, formula) {
  const compact = formula.replace(/\s+/g, '')
  const tokens = compact.match(/\$?[A-Z]{1,2}\$?\d+|\d+(?:\.\d+)?|[-+*/()]/g) ?? []
  assert.equal(tokens.join(''), compact, `la fórmula ${formula} solo lleva aritmética y referencias`)

  let index = 0
  const peek = () => tokens[index]
  const take = () => tokens[index++]

  const expression = () => {
    let value = term()
    while (peek() === '+' || peek() === '-') {
      const operator = take()
      const right = term()
      value = operator === '+' ? value + right : value - right
    }
    return value
  }

  const term = () => {
    let value = factor()
    while (peek() === '*' || peek() === '/') {
      const operator = take()
      const right = factor()
      value = operator === '*' ? value * right : value / right
    }
    return value
  }

  const factor = () => {
    const token = take()
    assert.ok(token != null, `la fórmula ${formula} no termina en un operando`)
    if (token === '(') {
      const value = expression()
      assert.equal(take(), ')', `la fórmula ${formula} cierra sus paréntesis`)
      return value
    }
    if (token === '-') return -factor()
    if (/^\d/.test(token)) return Number(token)
    const address = token.replace(/\$/g, '')
    const cell = sheet[address]
    assert.ok(cell != null, `la fórmula referencia la celda ${token}`)
    assert.equal(cell.t, 'n', `la celda ${token} de la fórmula lleva un número`)
    return cell.v
  }

  const value = expression()
  assert.equal(index, tokens.length, `la fórmula ${formula} se evalúa entera`)
  return value
}

/** Todas las celdas con fórmula del libro, con su hoja y su dirección. */
function formulasOf(workbook) {
  const found = []
  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name]
    for (const [address, cell] of Object.entries(sheet)) {
      if (address.startsWith('!')) continue
      if (cell?.f != null) found.push({ sheet: name, address, formula: cell.f, cell })
    }
  }
  return found
}

test('el libro es un .xlsx real con una hoja por hoja del impreso', () => {
  const { bytes, workbook } = readWorkbook()

  assert.ok(bytes instanceof Uint8Array, 'devuelve bytes')
  assert.deepEqual([...bytes.slice(0, 2)], [0x50, 0x4b], 'cabecera de un paquete ZIP: el .xlsx es OOXML')
  assert.deepEqual(workbook.SheetNames, ['ELEC-3', 'ELEC-3 hoja 2'], 'una hoja para la tabla de líneas y otra para la administrativa')
})

test('la hoja 1 lleva el título, las dos cabeceras y una fila por línea, en el orden del modelo', () => {
  const document = dwellingDocument()
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3']
  const range = XLSX.utils.decode_range(sheet['!ref'])

  assert.equal(range.e.c - range.s.c + 1, ELEC3_COLUMNS.length, 'las 19 columnas del modelo')
  // El título, las dos cabeceras y una fila por línea, más la fila en blanco y el
  // bloque de parámetros de la caída, que va debajo de la tabla.
  assert.equal(range.e.r - range.s.r + 1, 3 + document.files.length + 6, 'título, dos cabeceras, una fila por línea y el bloque de parámetros')

  assert.match(textAt(sheet, 1, 0), /MEMORIA TÉCNICA/, 'el título del impreso')
  assert.match(textAt(sheet, 1, 0), /Vivienda 1/, 'el título nombra la vivienda')
  assert.ok(
    sheet['!merges'].some(merge => merge.s.r === 0 && merge.s.c === 0 && merge.e.c === ELEC3_COLUMNS.length - 1),
    'el título ocupa el ancho de la tabla',
  )

  assert.equal(textAt(sheet, 2, columnIndex('nom')), ELEC3_TEXT.es.groups.nom, 'la cabecera de grupo de TRAM')
  assert.equal(textAt(sheet, 3, columnIndex('nom')), '', 'las columnas sueltas no repiten su rótulo en la segunda fila')
  assert.equal(textAt(sheet, 2, columnIndex('caigudaParcial')), ELEC3_TEXT.es.groups.caiguda, 'el grupo de la caída')
  assert.equal(textAt(sheet, 3, columnIndex('caigudaParcial')), ELEC3_TEXT.es.columns.caigudaParcial, 'su parcial')
  assert.equal(textAt(sheet, 3, columnIndex('caigudaTotal')), ELEC3_TEXT.es.columns.caigudaTotal, 'su total')
  assert.ok(
    sheet['!merges'].some(merge => merge.s.r === 1 && merge.s.c === columnIndex('caigudaParcial') && merge.e.c === columnIndex('caigudaTotal')),
    'el grupo de la caída abarca sus dos columnas',
  )
  assert.ok(
    sheet['!merges'].some(merge => merge.s.r === 1 && merge.s.c === columnIndex('senseTub') && merge.e.c === columnIndex('enterratProfunditat')),
    'el grupo de canalizaciones abarca sus cuatro columnas',
  )

  assert.equal(textAt(sheet, 4, columnIndex('nom')), document.files[0].nom, 'la primera fila es la derivación individual')
  assert.equal(textAt(sheet, 5, columnIndex('nom')), document.files[1].nom, 'después, los circuitos de la vivienda')
})

test('los anchos de la hoja 1 salen de los del modelo, en el mismo orden', () => {
  const { workbook } = readWorkbook()
  const columns = workbook.Sheets['ELEC-3']['!cols']

  assert.equal(columns.length, ELEC3_COLUMNS.length, 'un ancho por columna')
  ELEC3_COLUMNS.forEach((column, index) => {
    assert.ok(columns[index].wch > 0, `la columna «${column.key}」 tiene ancho`)
    const expected = column.width / ELEC3_COLUMNS[0].width
    assert.ok(
      Math.abs(columns[index].wch / columns[0].wch - expected) < 0.02,
      `el ancho de «${column.key}」 guarda la proporción del modelo`,
    )
  })
})

test('cada celda de la tabla lleva el valor que imprime el documento', () => {
  const document = dwellingDocument()
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3']

  document.files.forEach((row, index) => {
    ELEC3_COLUMNS.forEach((column, columnPosition) => {
      const cell = cellAt(sheet, 4 + index, columnPosition)
      assert.ok(cell != null, `la fila ${4 + index} tiene la celda «${column.key}」`)
      const value = row[column.key]
      if (value == null) {
        assert.equal(cell.v, '—', `la celda pendiente «${column.key}」 es el guion del documento, nunca un cero`)
        return
      }
      if (typeof value === 'number') {
        assert.equal(cell.t, 'n', `la celda numérica «${column.key}」 es un número`)
        assert.ok(same(cell.v, value), `la celda «${column.key}」 vale ${value}`)
        assert.ok(cell.z, `la celda numérica «${column.key}」 declara su formato`)
        return
      }
      assert.equal(cell.v, value.trim(), `la celda de texto «${column.key}」 vale «${value}」`)
    })
  })
})

test('el momento eléctrico de cada fila es una fórmula: potencia × longitud', () => {
  const document = dwellingDocument()
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3']

  document.files.forEach((row, index) => {
    const line = 4 + index
    const cell = cellAt(sheet, line, columnIndex('moment'))

    assert.equal(
      cell.f,
      `${ref(line, columnIndex('potencia'))}*${ref(line, columnIndex('longitud'))}`,
      `la fila ${line} lleva la fórmula de su momento, con la potencia y la longitud de su propia fila`,
    )
    assert.ok(same(cell.v, row.moment), 'el valor cacheado es el que imprime el documento')
    assert.ok(same(recompute(sheet, cell.f), row.moment), 'evaluar la fórmula reproduce el número impreso')
  })
})

test('la potencia de cada fila es una fórmula: P/toma × puntos × fs × fu / 1000', () => {
  const document = engineDocument()
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3']

  const expected = ['5750/1000', '200*10*0.75*0.5/1000', '3450*20*0.2*0.25/1000']
  document.files.forEach((row, index) => {
    const line = 4 + index
    const cell = cellAt(sheet, line, columnIndex('potencia'))
    assert.equal(cell.f, expected[index], `la fila ${line} lleva la fórmula de su potencia`)
    assert.ok(same(cell.v, row.potencia), 'el valor cacheado es el que imprime el documento')
    assert.ok(same(recompute(sheet, cell.f), row.potencia), 'evaluar la fórmula reproduce el número impreso')
  })
})

test('sin fs ni fu publicados la fórmula de potencia los omite', () => {
  const document = buildDwellingDocument({
    derivation: { powerW: 5750 },
    circuits: [{
      id: 'C8',
      label: 'C8 · Calefacción eléctrica',
      powerW: 3000,
      powerTerms: { powerPerPointW: 1500, points: 2, fs: null, fu: null },
      simultaneitat: 100,
      lengthM: 10,
      momentKwM: 30,
    }],
  })
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3']
  const cell = cellAt(sheet, 5, columnIndex('potencia'))

  assert.equal(cell.f, '1500*2/1000')
  assert.ok(same(cell.v, 3), 'el valor cacheado es el que imprime el documento')
  assert.ok(same(recompute(sheet, cell.f), 3), 'evaluar la fórmula reproduce el número impreso')
})

test('la caída total de cada circuito es una fórmula: su parcial más la de la DI', () => {
  const document = dwellingDocument()
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3']
  const parcial = columnIndex('caigudaParcial')
  const diRow = 4

  document.files.slice(1).forEach((row, index) => {
    const line = 5 + index
    const cell = cellAt(sheet, line, columnIndex('caigudaTotal'))

    assert.equal(cell.f, `${ref(line, parcial)}+${ref(diRow, parcial)}`, `la fila ${line} suma su parcial con la de la derivación individual`)
    assert.ok(same(cell.v, row.caigudaTotal), 'el valor cacheado es el que imprime el documento')
    assert.ok(same(recompute(sheet, cell.f), row.caigudaTotal), 'evaluar la fórmula reproduce el número impreso')
  })

  // La derivación individual suma su parcial con la LGA, que no es una celda de
  // la hoja: su total viaja como valor.
  const diTotal = cellAt(sheet, diRow, columnIndex('caigudaTotal'))
  assert.equal(diTotal.f, undefined, 'el total de la DI no es una fórmula de la hoja')
  assert.ok(same(diTotal.v, document.files[0].caigudaTotal), 'la DI conserva el total del documento')
})

test('el bloque de parámetros lleva la tensión, la conductividad, el cos φ y el factor de sistema del motor', () => {
  const document = engineDocument()
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3']
  const range = XLSX.utils.decode_range(sheet['!ref'])

  assert.equal(range.e.c - range.s.c + 1, ELEC3_COLUMNS.length, 'el bloque no agrega columnas a las 19 del modelo')
  const heading = rowOfLabel(sheet, ELEC3_XLSX_PARAMETERS.heading)
  assert.ok(heading > 3 + document.files.length, 'el bloque va debajo de la tabla, en su propia área')

  assert.ok(same(parameterValue(sheet, 'tensioV'), 230), 'la tensión de la línea monofásica')
  assert.ok(same(parameterValue(sheet, 'gamma'), 48), 'la conductividad del PVC a 70 °C')
  assert.ok(same(parameterValue(sheet, 'cosPhi'), 1), 'el cos φ con el que se dimensionó')
  assert.ok(same(parameterValue(sheet, 'k'), 2), 'el factor de la monofásica: ida y vuelta')
})

test('la caída parcial de la derivación individual es una fórmula con sus celdas y el bloque de parámetros', () => {
  const document = engineDocument()
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3']
  const line = 4
  const cell = cellAt(sheet, line, columnIndex('caigudaParcial'))

  assert.ok(cell.f != null, 'la derivación individual lleva la fórmula de su caída')
  for (const key of ['intensitat', 'longitud', 'seccio']) {
    assert.ok(cell.f.includes(ref(line, columnIndex(key))), `la fórmula usa «${key}」 de la propia fila`)
  }
  for (const key of ['tensioV', 'gamma', 'cosPhi', 'k']) {
    assert.ok(
      cell.f.includes(`$B$${parameterRow(sheet, key)}`),
      `la fórmula usa «${key}」 del bloque de parámetros, en referencia absoluta`,
    )
  }
  assert.ok(same(cell.v, document.files[0].caigudaParcial), 'el valor cacheado es el que imprime el documento')
  assert.ok(same(recompute(sheet, cell.f), document.files[0].caigudaParcial), 'evaluar la fórmula reproduce el número impreso')
})

test('la caída parcial de un circuito es una fórmula: su intensidad, su longitud y su sección', () => {
  const document = engineDocument()
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3']
  const line = 5
  const cell = cellAt(sheet, line, columnIndex('caigudaParcial'))

  assert.ok(cell.f != null, 'el circuito lleva la fórmula de su caída')
  for (const key of ['intensitat', 'longitud', 'seccio']) {
    assert.ok(cell.f.includes(ref(line, columnIndex(key))), `la fórmula usa «${key}」 de la propia fila`)
  }
  assert.ok(same(cell.v, document.files[1].caigudaParcial), 'el valor cacheado es el que imprime el documento')
  assert.ok(same(recompute(sheet, cell.f), document.files[1].caigudaParcial), 'evaluar la fórmula reproduce el número impreso')
})

test('una derivación trifásica mueve el bloque y la fila que no se reproduce queda como valor', () => {
  // La DI trabaja a 400 V con 44 m/(Ω·mm²) y √3: los circuitos, a 230 V con 48 y
  // 2. El bloque es el de la línea del proyecto, así que el circuito no puede
  // reproducirse y su celda vuelve a ser el número del documento.
  const document = engineDocument({ system: 'three-phase', insulation: 'XLPE' })
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3']

  assert.ok(same(parameterValue(sheet, 'tensioV'), 400), 'el bloque toma la tensión de la línea trifásica')
  assert.ok(same(parameterValue(sheet, 'gamma'), 44), 'y la conductividad del XLPE a 90 °C')
  assert.ok(same(parameterValue(sheet, 'k'), Math.sqrt(3)), 'y el factor de la trifásica')

  const di = cellAt(sheet, 4, columnIndex('caigudaParcial'))
  assert.ok(di.f != null, 'la DI sigue llevando su fórmula: el bloque es el de su línea')
  assert.ok(same(recompute(sheet, di.f), document.files[0].caigudaParcial), 'y reproduce el número impreso')

  const circuit = cellAt(sheet, 5, columnIndex('caigudaParcial'))
  assert.equal(circuit.f, undefined, 'la caída del circuito no se reproduce con el bloque y queda como valor')
  assert.ok(same(circuit.v, document.files[1].caigudaParcial), 'con el número que imprime el documento')
  assert.equal(
    cellAt(sheet, 5, columnIndex('caigudaTotal')).f,
    `${ref(5, columnIndex('caigudaParcial'))}+${ref(4, columnIndex('caigudaParcial'))}`,
    'el total sigue encadenando la parcial del circuito con la de la DI',
  )
})

test('la potencia máxima admisible de la hoja 2 es una fórmula: IGA × 230 / 1000', () => {
  const document = dwellingDocument()
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3 hoja 2']

  const row = rowOfLabel(sheet, ELEC3_TEXT.es.sheet2.fields.potenciaMax)
  const igaRow = rowOfLabel(sheet, ELEC3_TEXT.es.sheet2.fields.iga)
  const cell = cellAt(sheet, row, 1)

  assert.equal(cell.f, `B${igaRow}*230/1000`, 'la fórmula multiplica el IGA del propio libro por la tensión')
  assert.ok(same(cell.v, document.administrative.potenciaMaximaAdmisibleKw), 'el valor cacheado es el que imprime el documento')
  assert.ok(same(recompute(sheet, cell.f), document.administrative.potenciaMaximaAdmisibleKw), 'evaluar la fórmula reproduce el número impreso')
  assert.equal(textAt(sheet, igaRow, 1), '25', 'la fila del IGA lleva su calibre')
})

test('solo son fórmula las celdas aritméticas; el resto es valor', () => {
  const document = engineDocument()
  const { workbook } = readWorkbook(document)
  const formulas = formulasOf(workbook)

  const expected = document.files.length /* momento */
    + document.files.length /* potencia */
    + document.files.length /* caída parcial */
    + (document.files.length - 1) /* caída total de cada circuito */
    + 1 /* potencia máxima de la hoja 2 */
  assert.equal(formulas.length, expected, 'un momento y una potencia por fila, una caída parcial por fila, un total por circuito y la potencia máxima')

  // Consulta de tabla o decisión normativa: nunca una fórmula, aunque el número
  // se pueda recalcular. `intensitat` imprime el PIA de la tabla 1, no la Ib.
  const valueOnly = [
    'simultaneitat', 'cosPhi', 'intensitat', 'seccio', 'longitud',
    'conductor', 'tensio', 'senseTub', 'tubEncastrat', 'tubSenseEncastrar',
    'enterratProfunditat', 'aillament', 'neutre', 'proteccio',
  ]
  const sheet = workbook.Sheets['ELEC-3']
  for (const key of valueOnly) {
    for (let index = 0; index < document.files.length; index += 1) {
      const cell = cellAt(sheet, 4 + index, columnIndex(key))
      assert.equal(cell.f, undefined, `«${key}」 de la fila ${4 + index} es un valor, no una fórmula`)
    }
  }

  for (const key of ['seccio', 'intensitat']) {
    document.files.forEach((row, index) => {
      const cell = cellAt(sheet, 4 + index, columnIndex(key))
      assert.equal(cell.t, 'n', `«${key}」 lleva un número`)
      assert.ok(same(cell.v, row[key]), `«${key}」 vale lo que imprime el documento`)
    })
  }
})

test('cada celda de la hoja 2 lleva su rótulo y su valor, con las tres filas de diferencial', () => {
  const document = dwellingDocument()
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3 hoja 2']
  const administrative = document.administrative

  assert.match(textAt(sheet, 1, 0), /MEMORIA TÉCNICA · Hoja 2/, 'la hoja 2 lleva su cabecera')

  for (const [label, value] of [
    [ELEC3_TEXT.es.sheet2.fields.titular, administrative.titular],
    [ELEC3_TEXT.es.sheet2.fields.carrer, administrative.emplazamiento.calle],
    [ELEC3_TEXT.es.sheet2.fields.terra, administrative.resistenciaTierraOhm],
    [ELEC3_TEXT.es.sheet2.fields.modalitat, administrative.instalacion],
  ]) {
    const row = rowOfLabel(sheet, label)
    const cell = cellAt(sheet, row, 1)
    if (typeof value === 'number') {
      assert.ok(same(cell.v, value), `la fila «${label}」 lleva su número`)
    } else {
      assert.equal(cell.v, value, `la fila «${label}」 lleva su texto`)
    }
  }

  const differentialHeader = rowOfLabel(sheet, ELEC3_TEXT.es.sheet2.differential.circuito)
  assert.equal(textAt(sheet, differentialHeader, 2), ELEC3_TEXT.es.sheet2.differential.inA, 'la cabecera del diferencial, en su orden')
  assert.equal(textAt(sheet, differentialHeader, 3), ELEC3_TEXT.es.sheet2.differential.sensibilidadMa, 'la sensibilidad cierra la fila')
  assert.equal(textAt(sheet, differentialHeader + 1, 0), 'C1, C2', 'el diferencial declarado, con sus circuitos')
  assert.ok(same(cellAt(sheet, differentialHeader + 1, 3).v, 30), 'su sensibilidad, numérica')
  assert.equal(textAt(sheet, differentialHeader + 3, 0), '—', 'las filas de diferencial que la app no declara quedan pendientes')
})

test('una fórmula nunca cambia el número: un dato que no es su aritmética viaja como valor', () => {
  // El motor no expone este momento, y una potencia máxima declarada distinta de
  // IGA · 230: la planilla guarda el número del documento, sin fórmula.
  const document = dwellingDocument({
    derivation: {
      powerW: 5750,
      simultaneitat: 100,
      lengthM: 20,
      result: { documentable: { dropPercent: 0.9, momentKwM: 118, ratedCurrent: 25 } },
    },
    circuits: [],
    administrative: { igaA: 25, potenciaMaximaAdmisibleKw: 5 },
  })
  const { workbook } = readWorkbook(document)

  const moment = cellAt(workbook.Sheets['ELEC-3'], 4, columnIndex('moment'))
  assert.equal(moment.f, undefined, 'sin aritmética que lo reproduzca, el momento es un valor')
  assert.ok(same(moment.v, 118), 'y conserva el número del documento')

  // El resultado tampoco trae la tensión ni la conductividad con las que se
  // dimensionó la línea: sin bloque de parámetros no hay fórmula de la caída.
  const parcial = cellAt(workbook.Sheets['ELEC-3'], 4, columnIndex('caigudaParcial'))
  assert.equal(parcial.f, undefined, 'sin parámetros en el documento, la caída parcial es un valor')
  assert.ok(same(parcial.v, 0.9), 'con el número que imprime el documento')

  const sheet2 = workbook.Sheets['ELEC-3 hoja 2']
  const power = cellAt(sheet2, rowOfLabel(sheet2, ELEC3_TEXT.es.sheet2.fields.potenciaMax), 1)
  assert.equal(power.f, undefined, 'una potencia máxima que no es IGA · 230 / 1000 queda como valor')
  assert.ok(same(power.v, 5), 'con el número que imprime el documento')
  assert.equal(formulasOf(workbook).length, 0, 'sin fórmulas que cambien un número')
})

test('la hoja 2 se escribe aunque no haya bloque administrativo: todo pendiente', () => {
  const document = dwellingDocument({ administrative: undefined })
  const { workbook } = readWorkbook(document)
  const sheet = workbook.Sheets['ELEC-3 hoja 2']

  assert.ok(sheet, 'la hoja administrativa existe igual')
  assert.equal(textAt(sheet, rowOfLabel(sheet, ELEC3_TEXT.es.sheet2.fields.titular), 1), '—', 'lo que nadie declara queda pendiente')
  assert.equal(
    formulasOf(workbook).length,
    document.files.length + (document.files.length - 1),
    'sin IGA no hay fórmula de potencia máxima; sin parámetros en el documento, la caída tampoco',
  )
})

test('el nombre del archivo acompaña a la vivienda, como el .doc y el PDF', () => {
  assert.equal(elec3XlsxFileName('Vivienda 1'), 'ELEC-3 Vivienda 1.xlsx')
  assert.equal(elec3XlsxFileName(null), 'ELEC-3.xlsx')
  assert.equal(elec3XlsxFileName('  '), 'ELEC-3.xlsx')
})

test('el visor ofrece la tercera descarga .xlsx junto a las otras dos', () => {
  const preview = readFileSync(new URL('../components/elec3-preview.tsx', import.meta.url), 'utf8')

  assert.match(preview, /Descargar \.xlsx/, 'el botón se rotula en el diálogo')
  assert.match(preview, /await import\('@\/lib\/elec3-xlsx\.mjs'\)/, 'el escritor se carga al pulsar, como el .doc')
  assert.match(
    preview,
    /application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet/,
    'el Blob declara el tipo de la planilla OOXML',
  )
  assert.match(preview, /link\.download = elec3XlsxFileName\(label\)/, 'el archivo toma el nombre de la vivienda')
  assert.match(preview, /disabled=\{document == null \|\| busyXlsx\}/, 'el botón se deshabilita mientras escribe, como el .doc')
  assert.ok(
    preview.indexOf('Descargar .doc') < preview.indexOf('Descargar .xlsx'),
    'la planilla se ofrece después del Word y antes del PDF',
  )
})

test('la ayuda menciona el formato y que la planilla conserva las fórmulas', () => {
  const help = readFileSync(new URL('../components/help-doc.tsx', import.meta.url), 'utf8')

  assert.match(help, /planilla de cálculo/, 'la ayuda nombra el formato')
  assert.match(help, /<code>\.xlsx<\/code>/, 'y su extensión')
  assert.match(help, /fórmula las celdas que son aritmética/, 'y dice qué celdas quedan como fórmula')
})
