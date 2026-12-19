import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const calc = readFileSync(path.join(root, 'components/load-calculator.tsx'), 'utf8')
const settingsDialog = readFileSync(path.join(root, 'components/calculation-settings-dialog.tsx'), 'utf8')
const settingsDefault = readFileSync(path.join(root, 'lib/calculation-settings.ts'), 'utf8')

const notes = [...calc.matchAll(/<SourceNote\b([\s\S]*?)<\/SourceNote>/g)].map(match => match[1])

test('every load card documents its regulatory source', () => {
  assert.equal(notes.length, 5, 'the five previsión cards carry a source note')
  for (const note of notes) {
    assert.match(note, /BoeLink/, 'each note links to its source')
  }
  for (const note of notes.slice(0, 4)) {
    assert.match(note, /ITC-BT-10 §/, 'each load note cites the ITC-BT-10 section')
  }
  assert.match(notes[4], /Guía-BT-52/, 'the EV forecast cites the guide that fixes it')
})

test('source notes cite the verified sections', () => {
  const [housing, services, premises, garages, irve] = notes
  assert.match(housing, /ITC-BT-25 tabla A/, 'dwelling power steps come from ITC-BT-25 table A')
  assert.match(housing, /5\.750[\s\S]*7\.360[\s\S]*9\.200[\s\S]*11\.500[\s\S]*14\.490/, 'all five power steps are cited')
  assert.match(housing, /§3\.1/, 'simultaneity comes from ITC-BT-10 §3.1')
  assert.match(services, /§3\.2/, 'services come from ITC-BT-10 §3.2')
  assert.match(premises, /§3\.3/, 'commercial premises come from ITC-BT-10 §3.3')
  assert.match(premises, /§4\.2/, 'industry concentration comes from ITC-BT-10 §4.2')
  assert.match(garages, /§3\.4/, 'garages come from ITC-BT-10 §3.4')
  assert.match(irve, /Guía-BT-52/, 'EV charging also cites Guía-BT-52, the application guide')
  assert.match(irve, /ITC-BT-10 §5\.2/, 'the 10 % forecast is ITC-BT-10 §5.2, added by RD 1053/2014')
})

test('the normative map records ITC-BT-10 §5.2 as the source of the EV forecast', () => {
  const map = readFileSync(path.join(root, 'docs/fuentes-normativas.md'), 'utf8')

  assert.match(map, /ITC-BT-10 §5\.2/, 'el mapa nombra el apartado 5.2 de la ITC-BT-10')
  assert.match(
    map,
    /RD 1053\/2014[\s\S]{0,240}disposici[oó]n final 4/, 'atribuye el apartado 5 a la disposición final 4.ª del RD 1053/2014',
  )
  assert.match(
    map,
    /3\.680 W,\s+por el 10 % del total de las plazas de aparcamiento construidas/,
    'cita el texto literal de la previsión de recarga',
  )
  assert.match(map, /Suministro monofásico[^\n]*§7/, 'renumera: suministros monofásicos es el §7 vigente')
  assert.match(map, /Previsión de cargas[^\n]*§6/, 'renumera: la previsión de cargas es el §6 vigente')
  assert.doesNotMatch(map, /ni un «§5\.2»/, 'ya no niega un apartado que la instrucción publica')
  assert.doesNotMatch(
    map, /El apartado 5\s+se titula «Previsión de cargas»/, 'ya no describe la numeración anterior a 2015',
  )
})

test('BOE links point to the consolidated regulation', () => {
  const shared = readFileSync(path.join(root, 'components/source-note.tsx'), 'utf8')

  assert.match(shared, /https:\/\/www\.boe\.es\/buscar\/act\.php\?id=BOE-A-2002-18099/, 'REBT consolidated text')
  assert.match(shared, /https:\/\/www\.boe\.es\/buscar\/doc\.php\?id=BOE-A-2014-13681/, 'RD 1053/2014 for the EV section')
  assert.match(shared, /guia_bt_52_nov17R1\.pdf/, 'Guía-BT-52, the source of the 10 % forecast')
})

test('source notes can be switched off from the calculation settings', () => {
  assert.equal(
    [...calc.matchAll(/\{settings\.showSourceNotes && <SourceNote\b/g)].length,
    5,
    'every source note is behind the toggle',
  )
  assert.match(settingsDefault, /showSourceNotes: true/, 'legends are visible by default')
  assert.match(settingsDialog, /<Checkbox checked=\{settings\.showSourceNotes\}/, 'the dialog exposes a checkbox')
  assert.match(settingsDialog, /Leyendas en el pie de cada card/, 'the checkbox is labelled in plain language')
  assert.equal(
    [...calc.matchAll(/<SourceNote\b/g)].length,
    [...calc.matchAll(/\{settings\.showSourceNotes && <SourceNote\b/g)].length,
    'no note renders unconditionally',
  )
})

test('the line modules cite their own norm and follow the same toggle', () => {
  const panels = readFileSync(path.join(root, 'components/line-panels.tsx'), 'utf8')
  const tables = readFileSync(path.join(root, 'components/line-tables-dialog.tsx'), 'utf8')
  const lines = `${panels}\n${tables}`
  const notes = [...lines.matchAll(/<SourceNote\b([\s\S]*?)<\/SourceNote>/g)].map(match => match[1])
  const panelNotes = notes.slice(0, 2)

  assert.ok(notes.length >= 2, 'the guide tables add their own source notes')
  assert.match(notes[0], /ITC-BT-14 §3/, 'LGA cites ITC-BT-14')
  assert.match(notes[0], /0,5 %/, 'LGA cites the centralised-meter limit')
  assert.match(notes[1], /ITC-BT-15 §3/, 'DI cites ITC-BT-15')
  assert.match(notes[1], /0,5 %[\s\S]*1 %[\s\S]*1,5 %/, 'DI cites all three drop limits')
  for (const note of panelNotes) assert.match(note, /BoeLink/, 'each panel note links to the BOE')
  assert.match(tables, /<SourceNote label=\{table\.doc\.split\('\.'\)\[0\]\}/, 'each guide table cites its source')

  assert.equal(
    [...panels.matchAll(/\{showSourceNotes && <SourceNote\b/g)].length,
    2,
    'both panel notes are behind the settings toggle',
  )
  assert.match(panels, /showSourceNotes\?: boolean/, 'the panels accept the toggle as a prop')
})

test('the on-screen note is only the short reference; the detail lives in the hover card', () => {
  const calc = readFileSync(path.join(root, 'components/load-calculator.tsx'), 'utf8')
  const panels = readFileSync(path.join(root, 'components/line-panels.tsx'), 'utf8')
  const shared = readFileSync(path.join(root, 'components/source-note.tsx'), 'utf8')

  const labels = ['ITC-BT-25 tabla A e ITC-BT-10 §3.1', 'ITC-BT-10 §3.2', 'ITC-BT-10 §3.3 y §4.2', 'ITC-BT-10 §3.4', 'ITC-BT-10 §5.2 y Guía-BT-52', 'Guía-BT-52 · Anexo 2', 'ITC-BT-14 §3', 'ITC-BT-15 §3']
  for (const label of labels) assert.ok(`${calc}\n${panels}`.includes(`label="${label}"`), `short label present: ${label}`)

  assert.match(shared, /<HoverCard>/, 'the note uses the shadcn hover card')
  assert.match(shared, /<HoverCardTrigger/, 'the trigger carries the short reference')
  assert.match(shared, /<HoverCardContent/, 'the full text lives in the popup')
  assert.match(shared, /Fuente: \{label\}/, 'the visible text is Fuente + short label')
  assert.match(shared, /type="button"/, 'the trigger is a real button, so keyboard users get the detail on focus')
})
