import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createMemoryProjectStore } from '../lib/project-store.ts'
import { createProjectsSession } from '../components/use-projects.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = file => readFileSync(path.join(root, file), 'utf8')
const locateWasm = () => fileURLToPath(new URL('../node_modules/sql.js/dist/sql-wasm.wasm', import.meta.url))

const sampleInputs = {
  housing: [{ id: 'a1b2c3d4', level: 'Básica', power: 5750, homes: 1, area: 90 }],
  locals: [{ id: 'b1c2d3e4', name: 'Local 1', type: 'Comercial/oficina', area: 40, real: 0 }],
  garages: [{ id: 'c1d2e3f4', name: 'Garaje 1', ventilation: 'Forzada', area: 120, plazas: 12 }],
  elevators: [{ name: 'Ascensor 1', ita: 'ITA-1', power: 4000, unit: 'W' }],
  motors: [{ name: 'Motor 1', power: 2, unit: 'CV' }],
  otherLoads: [{ name: 'Alumbrado', power: 500 }],
  lighting: [
    { id: 'portal', area: 30, lamp: 'Fluorescencia/LED', power: 0 },
    { id: 'stair', area: 20, lamp: 'Incandescencia', power: 0 },
    { id: 'known', area: 0, lamp: 'Fluorescencia/LED', power: 1500 },
  ],
  parking: 12,
  irveOption: 2,
}

const sampleProjectInfo = {
  companyName: 'Instalaciones Ejemplo S.L.',
  companyNif: 'B12345678',
  companyAddress: 'Calle Mayor 1',
  workAddress: 'Avenida Obra 2',
  phone: '600000000',
  email: 'info@ejemplo.test',
  installerNumber: 'INST-123',
  logo: '',
  titularName: 'Titular Ejemplo',
  uso: 'Vivienda',
  addressCity: 'Madrid',
  addressPostalCode: '28001',
  floors: '',
  installType: 'Interior',
  distributorName: 'Distribuidora Ejemplo',
}

const sampleSnapshot = {
  totalW: 12000,
  homes: 3,
  localPowers: [4000],
  localTypes: ['Comercial/oficina'],
  garages: [{ name: 'Garaje 1', ventilation: 'Forzada', plazas: 12 }],
  irvePowerW: 7400,
  cgpCount: 2,
  hasLiftingMachines: true,
}

function sessionOptions(store = createMemoryProjectStore()) {
  return {
    store,
    storage: null,
    locateWasm,
    lockManager: null,
    broadcastChannelFactory: null,
  }
}

test('guardar el proyecto activo persiste payload, membrete e instantánea en la misma fila', async () => {
  const store = createMemoryProjectStore()
  const session = createProjectsSession(sessionOptions(store))
  let activeId
  try {
    await session.start()
    await session.dismissExamples()
    const active = session.getState().activeProject
    assert.ok(active)
    activeId = active.id

    assert.equal(typeof session.saveActiveProject, 'function', 'la sesión expone el guardado del proyecto activo')
    const saved = await session.saveActiveProject({
      payload: sampleInputs,
      projectInfo: sampleProjectInfo,
      documentationSnapshot: sampleSnapshot,
    })
    assert.ok(saved)
    assert.equal(saved.id, activeId)
    assert.deepEqual(saved.payload, sampleInputs)
    assert.deepEqual(saved.projectInfo, sampleProjectInfo)
    assert.deepEqual(saved.documentationSnapshot, sampleSnapshot)
  } finally {
    await session.dispose()
  }

  const reloaded = createProjectsSession(sessionOptions(store))
  try {
    await reloaded.start()
    const state = reloaded.getState()
    assert.equal(state.activeProject.id, activeId)
    assert.deepEqual(state.activeProject.payload, sampleInputs)
    assert.deepEqual(state.activeProject.projectInfo, sampleProjectInfo)
    assert.deepEqual(state.activeProject.documentationSnapshot, sampleSnapshot)
  } finally {
    await reloaded.dispose()
  }
})

test('un payload inválido no reemplaza la fila guardada y deja el error visible', async () => {
  const session = createProjectsSession(sessionOptions())
  try {
    await session.start()
    await session.dismissExamples()
    assert.ok(await session.saveActiveProject({
      payload: sampleInputs,
      projectInfo: sampleProjectInfo,
      documentationSnapshot: sampleSnapshot,
    }))

    const rejected = await session.saveActiveProject({
      payload: { ...sampleInputs, parking: -1 },
      projectInfo: null,
      documentationSnapshot: null,
    })
    assert.equal(rejected, null, 'la validación de la capa rechaza el payload')
    assert.match(session.getState().error ?? '', /parking|non-negative/i)
    assert.deepEqual(session.getState().activeProject.payload, sampleInputs)
    assert.deepEqual(session.getState().activeProject.projectInfo, sampleProjectInfo)
    assert.deepEqual(session.getState().activeProject.documentationSnapshot, sampleSnapshot)
  } finally {
    await session.dispose()
  }
})

test('no guarda el proyecto activo antes de estar cargado el almacén', async () => {
  const session = createProjectsSession(sessionOptions())
  try {
    const saved = await session.saveActiveProject({
      payload: sampleInputs,
      projectInfo: sampleProjectInfo,
      documentationSnapshot: sampleSnapshot,
    })
    assert.equal(saved, null, 'las acciones esperan a que termine la carga')
  } finally {
    await session.dispose()
  }
})

test('el switcher del header se retiró: la pestaña Proyectos ofrece las acciones', () => {
  const switcher = read('components/project-switcher.tsx')
  const tab = read('components/proyectos-tab.tsx')
  const calc = read('components/load-calculator.tsx')

  assert.match(switcher, /export function ProjectStatusBanner\(/)
  assert.doesNotMatch(switcher, /export function ProjectSwitcher\(/, 'sin código muerto del selector')
  assert.doesNotMatch(calc, /<ProjectSwitcher/, 'el header ya no monta el selector')
  assert.match(calc, /<ProyectosTab/, 'la pestaña Proyectos reemplaza al selector')
  for (const action of ['Nuevo proyecto', 'Renombrar', 'Duplicar', 'Eliminar proyecto']) {
    assert.ok(tab.includes(action), `la pestaña ofrece «${action}»`)
  }
  assert.match(tab, /Se borra de este navegador y no se puede deshacer/, 'eliminar pide confirmación explícita')
  assert.match(tab, /'alert'/, 'los errores de la capa se anuncian')
  assert.doesNotMatch(tab, /clearProjectData/, 'eliminar un proyecto no limpia las claves del proyecto activo')
  assert.match(tab, /á|é|í|ó|ú|ñ/i, 'los nombres accesibles están en español')
})

test('el banner de solo lectura usa el texto del plan y llama a Tomar control', () => {
  const switcher = read('components/project-switcher.tsx')

  assert.ok(switcher.includes('El proyecto está abierto en otra pestaña'))
  assert.ok(switcher.includes('Tomar control'))
  assert.match(switcher, /onTakeControl\(\)/)
  assert.match(switcher, /readOnly/, 'el banner depende del estado de solo lectura del lock')
})

test('el banner usa tokens semánticos, sin paleta cruda', () => {
  const switcher = read('components/project-switcher.tsx')
  const rawPalette = /\b(?:bg|text|border(?:-[lrtb])?|ring|divide|from|to|via|fill|stroke|shadow)-(?:slate|cyan|emerald|violet|amber|red|white|black)(?:-\d{2,3})?(?:\/\d{1,3})?\b/
  assert.doesNotMatch(switcher, rawPalette)
  assert.doesNotMatch(switcher, /\b(?:bg|text|border|ring)-\[(?:#|rgb|hsl|oklch)/)
  for (const token of ['bg-warning-soft', 'border-line', 'text-warning-ink', 'text-ink-faint', 'rounded-card', 'rounded-control']) {
    assert.ok(switcher.includes(token), `usa el token semántico ${token}`)
  }
})

test('load-calculator integra useProjects, conserva el fallback localStorage y guarda la instantánea en la fila', () => {
  const calc = read('components/load-calculator.tsx')
  const persistence = read('components/use-project-persistence.ts')

  assert.match(calc, /import \{[^}]*useProjects[^}]*\} from '@\/components\/use-projects'/)
  assert.match(calc, /const projects = useProjects\(\)/)
  assert.match(calc, /projects\.loaded/, 'la capa de proyectos espera su carga antes de sembrar el estado')
  assert.match(calc, /loadCalculatorInputs\(window\.localStorage\)/, 'el camino localStorage sigue disponible como fallback')
  assert.match(calc, /projects\.activeProject/, 'el proyecto activo alimenta el estado de la calculadora')
  assert.match(calc, /scheduleSaveActiveProject/, 'los cambios agendan el guardado debounced de la fila del proyecto activo')
  assert.match(calc, /flushSaveActiveProject/, '«Guardar ahora» fuerza el flush inmediato del autosave')
  assert.doesNotMatch(calc, /projects\.saveActiveProject\(/, 'ningún cambio guarda la fila de forma síncrona en cada render')
  assert.match(calc, /documentationSnapshot:/, 'la fila guarda la instantánea de documentación junto al payload')
  assert.match(calc, /cgpCount: meterCenter\.concentrations/)
  const liftingMatches = calc.match(/hasLiftingMachines: elevators\.length > 0 \|\| motors\.length > 0/g) ?? []
  assert.ok(liftingMatches.length >= 2, 'la instantánea de la fila repite el dato derivado de la previsión')
  assert.match(persistence, /saveDocumentationSnapshot\(window\.localStorage, \{/, 'el fallback conserva la instantánea en localStorage')
  assert.match(calc, /<ProyectosTab/, 'la pestaña Proyectos se monta en la vista')
  assert.match(read('components/proyectos-tab.tsx'), /<ProjectStatusBanner/, 'el banner de lock se monta en la pestaña Proyectos')
  assert.match(calc, /projects\.takeControl/, 'Tomar control se conecta con la acción del hook')
  assert.equal((calc.match(/clearProjectData\(/g) ?? []).length, 1, 'Limpiar sigue siendo el único llamador de clearProjectData')
  const clearAt = calc.indexOf('const clear = () => {')
  const clearEnd = calc.indexOf('\n  }', clearAt)
  assert.ok(calc.slice(clearAt, clearEnd).includes('clearProjectData(window.localStorage)'), 'solo «Limpiar» vacía las claves del proyecto activo')
  assert.match(calc, /<SiteHeader titleAs="h1"[^>]*>/)
})

test('guardar el proyecto activo respeta la guarda de solo lectura de la sesión', () => {
  const source = read('components/use-projects.ts')
  const start = source.indexOf('async function saveActiveProject')
  assert.ok(start >= 0, 'la sesión define saveActiveProject')
  const body = source.slice(start, source.indexOf('\n  }', start))
  assert.match(body, /if \(!canWrite\(\) \|\| db == null\) return null/, 'una pestaña sin lock no escribe la fila')
  assert.match(body, /documentationSnapshot: content\.documentationSnapshot \?\? null/)
})
