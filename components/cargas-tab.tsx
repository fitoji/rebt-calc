'use client'

import type { ChangeEvent, Dispatch, ReactNode, SetStateAction } from 'react'
import { Plus, Trash2, TriangleAlert } from 'lucide-react'

import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { BoeLink, BOE_ITC_BT_52, BOE_RD_450_2022, BOE_REBT, GUIA_BT_52, InfoHint, SourceNote } from '@/components/source-note'
import { CalculationSteps, type ExplanationStep } from '@/components/calculation-steps'
import { ChoiceSelect } from '@/components/calculation-settings-dialog'
import { DocumentationPanel, DocumentationToggles } from '@/components/documentation-panel'
import { TableButton } from '@/components/table-button'
import { ITA_TYPES } from '../lib/normative-tables.ts'
import { itaPowerW } from '../lib/service-loads.ts'
import { IRVE_OPTIONS } from '../lib/irve-forecast.ts'
import type { LoadForecastResult } from '../lib/load-forecast.ts'
import { housingPowerItems } from '../lib/load-forecast.ts'
import { previewGaragePower, previewLightingPower, previewLocalPower, sumLightingPowers } from '../lib/load-previews.ts'
import { ROOM_NAME_MAX_LENGTH } from '../lib/housing-points.ts'
import { formatPower, formatPowerValue, powerFieldValue, storePower } from '../lib/power-units.ts'
import { fmt, fmtDec } from '../lib/number-format.ts'
import { createRowId, localRowLabel, unitLabel } from '../lib/project-model.ts'
import { IRVE_OPTION_LABELS, LIGHTING_LABELS } from '../lib/load-report.ts'
import type { Documentation } from '../lib/project-documentation.ts'
import type { ExplanationMode } from '../lib/explanation-mode.ts'
import type { ExplanationDocument } from '../lib/calculation-explanations.ts'
import type { TableKey } from '@/lib/line-state.ts'
import type {
  CalculationSettings,
  ElevatorRow,
  GarageRow,
  HousingRow,
  LightingId,
  LightingRow,
  LocalRow,
  MotorRow,
  OtherLoadRow,
} from './load-calculator-types'

export type CargasTabProps = {
  housing: HousingRow[]
  setHousing: Dispatch<SetStateAction<HousingRow[]>>
  updateHousingLevel: (index: number, level: HousingRow['level']) => void
  updateHousingArea: (index: number, area: number) => void
  setDwellingName: (index: number, slot: number, value: string) => void
  firstDwellingNumber: (index: number) => number
  nonConformingHousing: Array<{ index: number; warning: { description: string } }>
  dwellingArea: number
  power: (watts: number) => string
  powerValue: (watts: number) => string
  powerUnit: 'W' | 'kW'
  result: LoadForecastResult
  settings: CalculationSettings
  locals: LocalRow[]
  setLocals: Dispatch<SetStateAction<LocalRow[]>>
  garages: GarageRow[]
  setGarages: Dispatch<SetStateAction<GarageRow[]>>
  garageParkingSpaces: number
  elevators: ElevatorRow[]
  setElevators: Dispatch<SetStateAction<ElevatorRow[]>>
  motors: MotorRow[]
  setMotors: Dispatch<SetStateAction<MotorRow[]>>
  otherLoads: OtherLoadRow[]
  setOtherLoads: Dispatch<SetStateAction<OtherLoadRow[]>>
  lighting: LightingRow[]
  setLighting: Dispatch<SetStateAction<LightingRow[]>>
  parking: number
  setParking: Dispatch<SetStateAction<number>>
  irveOption: number
  setIrveOption: Dispatch<SetStateAction<number>>
  documentation: Documentation
  setDocumentation: Dispatch<SetStateAction<Documentation>>
  openReferenceTable: (key: TableKey) => void
  explanationMode: ExplanationMode
  loadExplanation: ExplanationDocument
}

export function CargasTab({
  housing, setHousing, updateHousingLevel, updateHousingArea, setDwellingName, firstDwellingNumber,
  nonConformingHousing, dwellingArea, power, powerValue, powerUnit, result, settings,
  locals, setLocals, garages, setGarages, garageParkingSpaces, elevators, setElevators, motors,
  setMotors, otherLoads, setOtherLoads, lighting, setLighting, parking, setParking, irveOption,
  setIrveOption, documentation, setDocumentation, openReferenceTable, explanationMode, loadExplanation,
}: CargasTabProps) {
  return (
    <>
      {/* En móvil el desglose queda al final de la página: esta barra mantiene el
          total a la vista mientras se editan los bloques de la previsión. Es sticky
          y no fixed para no tapar el pie ni exigir relleno extra al final. */}
      <div className="sticky top-[var(--sticky-tabs-height)] z-30 -mx-5 mb-4 flex items-center justify-between gap-3 border-b border-panel-line bg-panel px-5 py-2.5 text-panel-foreground shadow-lg shadow-panel/20 lg:-mx-8 lg:px-8 xl:hidden">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-on-panel">Potencia total prevista</span>
        <span className="text-lg font-bold tabular-nums">{power(result.total)}</span>
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        <section className="rounded-card border border-line bg-paper p-5 shadow-card">
          <SectionTitle code="P1" title="Viviendas" info="Añade cada vivienda y selecciona su grado de electrificación" />
          <div className="grid gap-3 md:hidden">
            {housing.map((row, i) => <article key={row.id} className="rounded-control border border-line bg-paper p-4">
              <div className="mb-3 flex items-center justify-between"><h4 className="text-sm font-semibold">Vivienda {i + 1}</h4><Button type="button" variant="ghost" size="icon" aria-label={`Eliminar vivienda ${i + 1}`} onClick={() => setHousing(current => current.filter((_, index) => index !== i))}><Trash2 /></Button></div>
              <div className="grid gap-3">
                <label><span className="label">Electrificación</span><ChoiceSelect className="w-full" value={row.level} onChange={event => updateHousingLevel(i, event as HousingRow['level'])} items={['Básica', 'Elevada']} /></label>
                <label><span className="label">Potencia ({powerUnit})</span><ChoiceSelect className="w-full" label={`Potencia (${powerUnit}) · Vivienda ${i + 1}`} value={String(row.power)} onChange={watts => setHousing(current => current.map((house, index) => index === i ? { ...house, power: Number(watts) } : house))} items={housingPowerItems(row.level, row.power, powerUnit)} /></label>
                <label><span className="label">Superficie (m²/viv.)</span><Input aria-label="Superficie (m²/viv.)" className="w-full" type="number" min="0" value={row.area || ''} onChange={event => updateHousingArea(i, Number(event.target.value))} /></label>
                <label><span className="label">Viviendas (uds.)</span><Input className="w-full" type="number" min="0" value={row.homes} onChange={event => setHousing(current => current.map((house, index) => index === i ? { ...house, homes: Number(event.target.value) } : house))} /></label>
                <div><span className="label">Nombre (opcional)</span><div className="mt-1"><DwellingNamesField names={row.dwellingNames} firstNumber={firstDwellingNumber(i)} count={Math.max(0, Math.round(row.homes))} onChange={(slot, value) => setDwellingName(i, slot, value)} /></div></div>
                <div className="flex items-center justify-between rounded-lg bg-surface-muted px-3 py-2 text-sm"><span className="text-ink-faint">Subtotal</span><strong className="tabular-nums">{power(row.power * row.homes)}</strong></div>
              </div>
            </article>)}
          </div>
          <div className="hidden min-w-0 overflow-x-auto md:block">
            <Table className="w-full min-w-[700px] text-left text-sm">
              <TableHeader><TableRow className="border-b border-line text-xs uppercase tracking-wide text-ink-faint"><TableHead scope="col" className="pb-3">Vivienda</TableHead><TableHead scope="col" className="pb-3">Electrificación</TableHead><TableHead scope="col" className="pb-3">Potencia ({powerUnit})</TableHead><TableHead scope="col" className="pb-3">M² / Vivienda</TableHead><TableHead scope="col" className="pb-3">Viviendas (uds.)</TableHead><TableHead scope="col" className="pb-3">Nombre (opcional)</TableHead><TableHead scope="col" className="pb-3 text-right">Subtotal ({powerUnit})</TableHead><TableHead scope="col" className="pb-3" /></TableRow></TableHeader>
              <TableBody>{housing.map((row, i) => <TableRow key={row.id} className="border-b border-line-soft">
                <TableCell className="py-3 font-medium">Vivienda {i + 1}</TableCell>
                <TableCell className="py-3"><ChoiceSelect label={`Electrificación · Vivienda ${i + 1}`} value={row.level} onChange={event => updateHousingLevel(i, event as HousingRow['level'])} items={['Básica', 'Elevada']} /></TableCell>
                <TableCell className="py-3"><ChoiceSelect label={`Potencia (${powerUnit}) · Vivienda ${i + 1}`} className="w-32" value={String(row.power)} onChange={watts => setHousing(current => current.map((house, index) => index === i ? { ...house, power: Number(watts) } : house))} items={housingPowerItems(row.level, row.power, powerUnit)} /></TableCell>
                <TableCell className="py-3"><Input aria-label={`Superficie (m²/viv.) · Vivienda ${i + 1}`} className="w-20" type="number" min="0" value={row.area || ''} onChange={event => updateHousingArea(i, Number(event.target.value))} /></TableCell>
                <TableCell className="py-3"><Input aria-label={`Viviendas (uds.) · Vivienda ${i + 1}`} className="w-20" type="number" min="0" value={row.homes} onChange={event => setHousing(current => current.map((house, index) => index === i ? { ...house, homes: Number(event.target.value) } : house))} /></TableCell>
                <TableCell className="py-3"><DwellingNamesField names={row.dwellingNames} firstNumber={firstDwellingNumber(i)} count={Math.max(0, Math.round(row.homes))} onChange={(slot, value) => setDwellingName(i, slot, value)} /></TableCell>
                <TableCell className="py-3 text-right font-semibold tabular-nums">{powerValue(row.power * row.homes)}</TableCell>
                <TableCell className="py-3 text-right"><Button type="button" variant="ghost" size="icon" aria-label={`Eliminar vivienda ${i + 1}`} onClick={() => setHousing(current => current.filter((_, index) => index !== i))}><Trash2 /></Button></TableCell>
              </TableRow>)}</TableBody>
            </Table>
          </div>
          {nonConformingHousing.length > 0 && <p className="mt-4 flex items-start gap-2 rounded-control bg-brand-soft p-3 text-xs leading-5 text-brand-ink"><TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span>{nonConformingHousing.map(({ index, warning }) => `Vivienda ${index + 1}: ${warning.description}`).join(' ')}</span></p>}
          {housing.length === 0 && <p className="py-4 text-center text-sm text-ink-faint">No hay viviendas añadidas.</p>}
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><Button type="button" variant="outline" className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold sm:w-auto sm:flex-1" onClick={() => setHousing(current => [...current, { id: createRowId(), level: 'Básica', power: settings.basicHousingPower, homes: 1, area: 0 }])}><Plus data-icon="inline-start" /> Añadir vivienda</Button><Metric label="P1 · Viviendas" value={`${power(result.p1)}`} accent /></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Total viviendas" value={`${result.homes} uds.`} /><Metric label="Potencia media" value={`${power(result.average)}`} /><Metric label="Superficie construida · informativo" value={`${fmt(dwellingArea)} m²`} /><div className="rounded-control bg-surface-muted p-3">
            <p className="text-xs text-ink-faint">Coeficiente de simultaneidad</p>
            <div className="mt-1 flex items-center justify-between gap-2"><p className="font-bold tabular-nums">{fmtDec(result.cs)}</p><TableButton ariaLabel="Ver tabla del coeficiente de simultaneidad" onOpen={() => openReferenceTable('T10-CS')} /></div>
          </div></div>
          {settings.showSourceNotes && <SourceNote label="ITC-BT-25 tabla A e ITC-BT-10 §3.1">ITC-BT-25 tabla A (escalones de 5.750 y 7.360 W en electrificación básica; 9.200, 11.500 y 14.490 W en elevada) e ITC-BT-10 §3.1, que aplica la tabla 1 de coeficientes de simultaneidad sobre la potencia media por vivienda. La superficie por vivienda no interviene en la potencia de P1, pero la ITC-BT-25 §2.3.2 la usa para exigir electrificación elevada por encima de 160 m², y lo mismo hace con la calefacción eléctrica, el aire acondicionado y la secadora: el aviso lo muestra y no bloquea el dato. <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" /></SourceNote>}
        </section>
        <section className="rounded-card border border-line bg-paper shadow-card" aria-label="Bloques de previsión">
          <Accordion multiple defaultValue={['p2']} className="prevision-accordion">
            <AccordionItem value="p2" className="border-b border-line">
              <AccordionHeader>
                <AccordionTrigger className="px-5 py-4 text-sm font-bold text-ink sm:text-base">
                  <span className="flex items-center gap-2">
                    <span className="rounded-tab border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] leading-none tracking-[0.08em] text-brand-ink">P2</span>
                    Servicios generales
                  </span>
                  <span className="ml-auto mr-2 text-xs font-normal tabular-nums text-ink-faint">{power(result.p2)}</span>
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel>
                <div className="border-t border-line-soft px-5 py-5">
                  <div className="flex flex-col gap-4"><ServiceTable title="Ascensores" addLabel="Añadir ascensor" onAdd={() => setElevators(es => [...es, { name: `Ascensor ${es.length + 1}`, ita: 'ITA-1', power: itaPowerW('ITA-1'), unit: 'W' }])} headers={['Descripción', 'ITA', 'Potencia ITA', 'Potencia real', 'Unidad', '']} rows={elevators.map((row, i) => [<Input key="name" aria-label={`Descripción · Ascensor ${i + 1}`} className="w-32" value={row.name} onChange={e => setElevators(es => es.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />, <div key="ita-group" className="flex items-center gap-1"><ChoiceSelect key="ita" label={`Tipo ITA · ${row.name}`} value={row.ita} onChange={value => setElevators(es => es.map((x, j) => j === i ? { ...x, ita: value as ElevatorRow['ita'], power: itaPowerW(value as ElevatorRow['ita']), unit: 'W' } : x))} items={ITA_TYPES.map(ita => ita.type)} /><TableButton key="ita-info" ariaLabel="Ver tabla de tipos ITA" onOpen={() => openReferenceTable('ITA')} /></div>, <span key="ita-power" className="tabular-nums text-sm">{fmtDec(itaPowerW(row.ita) / 1000)} kW</span>, <Input key="power" aria-label={`Potencia real · ${row.name}`} className="w-24" type="number" min="0" value={row.power || ''} onChange={e => setElevators(es => es.map((x, j) => j === i ? { ...x, power: Number(e.target.value) } : x))} />, <ChoiceSelect key="unit" label={`Unidad · ${row.name}`} value={row.unit} onChange={e => setElevators(es => es.map((x, j) => j === i ? { ...x, unit: e as ElevatorRow['unit'] } : x))} items={['W', 'CV']} />, <Button key="remove" type="button" variant="ghost" size="icon" aria-label={`Eliminar ${row.name}`} onClick={() => setElevators(es => es.filter((_, j) => j !== i))}><Trash2 /></Button>])} /><ServiceTable title="Motores" addLabel="Añadir motor" onAdd={() => setMotors(ms => [...ms, { name: `Motor ${ms.length + 1}`, power: 0, unit: 'W' }])} headers={['Descripción', 'Potencia', 'Unidad', '']} rows={motors.map((row, i) => [<Input key="name" aria-label={`Descripción · Motor ${i + 1}`} className="w-36" value={row.name} onChange={e => setMotors(ms => ms.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />, <Input key="power" aria-label={`Potencia · ${row.name}`} className="w-24" type="number" min="0" value={row.power || ''} onChange={e => setMotors(ms => ms.map((x, j) => j === i ? { ...x, power: Number(e.target.value) } : x))} />, <ChoiceSelect key="unit" label={`Unidad · ${row.name}`} value={row.unit} onChange={e => setMotors(ms => ms.map((x, j) => j === i ? { ...x, unit: e as MotorRow['unit'] } : x))} items={['W', 'CV']} />, <Button key="remove" type="button" variant="ghost" size="icon" aria-label={`Eliminar ${row.name}`} onClick={() => setMotors(ms => ms.filter((_, j) => j !== i))}><Trash2 /></Button>])} /><ServiceTable title="Otras cargas" addLabel="Añadir carga" onAdd={() => setOtherLoads(ls => [...ls, { name: `Carga ${ls.length + 1}`, power: 0 }])} headers={['Descripción', `Potencia (${powerUnit})`, '']} rows={otherLoads.map((row, i) => [<Input key="name" aria-label={`Descripción · Carga ${i + 1}`} className="w-44" value={row.name} onChange={e => setOtherLoads(ls => ls.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />, <Input key="power" aria-label={`Potencia (${powerUnit}) · ${row.name}`} className="w-28" type="number" min="0" step={powerUnit === 'kW' ? '0.01' : '1'} value={powerFieldValue(row.power, powerUnit) || ''} onChange={e => setOtherLoads(ls => ls.map((x, j) => j === i ? { ...x, power: storePower(Number(e.target.value), powerUnit) } : x))} />, <Button key="remove" type="button" variant="ghost" size="icon" aria-label={`Eliminar ${row.name}`} onClick={() => setOtherLoads(ls => ls.filter((_, j) => j !== i))}><Trash2 /></Button>])} /><LightingTable rows={lighting} settings={settings} onChange={setLighting} /></div><Metric label="P2 · Servicios generales" value={`${power(result.p2)}`} accent />{settings.showSourceNotes && <SourceNote label="ITC-BT-10 §3.2">ITC-BT-10 §3.2: los servicios generales se suman sin factor de reducción por simultaneidad (CS = 1). La instrucción no fija coeficientes de mayoración: el 1,3 de ascensores, el 25 % del motor mayor y el 1,8 de lámparas de descarga son criterios de proyecto, editables en Parámetros de cálculo. <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" /></SourceNote>}<DocumentationToggles group="p2" documentation={documentation} onChange={patch => setDocumentation(current => ({ ...current, ...patch }))} powerUnit={powerUnit} /></div></AccordionPanel></AccordionItem>
            <AccordionItem value="p3" className="border-b border-line">
              <AccordionHeader>
                <AccordionTrigger className="px-5 py-4 text-sm font-bold text-ink sm:text-base">
                  <span className="flex items-center gap-2">
                    <span className="rounded-tab border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] leading-none tracking-[0.08em] text-brand-ink">P3</span>
                    Locales, oficinas e industrias
                  </span>
                  <span className="ml-auto mr-2 text-xs font-normal tabular-nums text-ink-faint">{power(result.p3)}</span>
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel>
                <div className="border-t border-line-soft px-5 py-5">
                  <EditableTable headers={['Descripción', 'Tipo', 'Superficie (m²)', `Previsión real (${powerUnit})`, `P prevista (${powerUnit})`]} rows={locals.map((row, i) => [<div key="label" className="flex items-center gap-2"><span className="text-sm font-medium">{localRowLabel(row, i)}</span><Input aria-label={`Nombre (opcional) · ${localRowLabel(row, i)}`} type="text" maxLength={ROOM_NAME_MAX_LENGTH} placeholder="Nombre (opcional)" className="h-8 min-w-0 flex-1 px-2 text-xs!" value={row.customName ?? ''} onChange={e => setLocals(ls => ls.map((x, j) => j === i ? { ...x, customName: e.target.value } : x))} /></div>, <ChoiceSelect key="type" label={`Tipo · ${row.name}`} value={row.type} onChange={value => setLocals(ls => ls.map((x, j) => j === i ? { ...x, type: value as LocalRow['type'] } : x))} items={['Comercial/oficina', 'Industria']} />, <Input key="a" aria-label={`Superficie (m²) · ${row.name}`} className="w-24" type="number" min="0" value={row.area || ''} onChange={e => setLocals(ls => ls.map((x, j) => j === i ? { ...x, area: Number(e.target.value) } : x))} />, <Input key="b" aria-label={`Previsión real (${powerUnit}) · ${row.name}`} className="w-28" type="number" min="0" step={powerUnit === 'kW' ? '0.01' : '1'} value={powerFieldValue(row.real, powerUnit) || ''} onChange={e => setLocals(ls => ls.map((x, j) => j === i ? { ...x, real: storePower(Number(e.target.value), powerUnit) } : x))} />, <div key="total" className="flex items-center justify-between gap-2"><strong className="tabular-nums">{powerValue(previewLocalPower(row, settings))}</strong><Button type="button" variant="ghost" size="icon" aria-label={`Eliminar ${row.name}`} onClick={() => setLocals(ls => ls.filter((_, j) => j !== i))}><Trash2 data-icon="inline-start" /></Button></div>])} />{locals.length === 0 && <p className="py-4 text-center text-sm text-ink-faint">No hay locales añadidos.</p>}<div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><Button type="button" variant="outline" className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold sm:w-auto sm:flex-1" onClick={() => setLocals(ls => [...ls, { id: createRowId(), name: `Local ${ls.length + 1}`, type: 'Comercial/oficina', area: 0, real: 0 }])}><Plus data-icon="inline-start" /> Añadir local</Button><Metric label="P3 · Locales y oficinas" value={`${power(result.p3)}`} accent /></div><DocumentationToggles group="p3" documentation={documentation} onChange={patch => setDocumentation(current => ({ ...current, ...patch }))} powerUnit={powerUnit} />
          {settings.showSourceNotes && <SourceNote label="ITC-BT-10 §3.3 y §4.2">ITC-BT-10 §3.3 para locales comerciales y oficinas (100 W/m² y planta, mínimo 3.450 W por local) y §4.2 «Edificios destinados a concentración de industrias» (125 W/m² y planta, mínimo 10.350 W), ambos con CS = 1. <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" /></SourceNote>}</div></AccordionPanel></AccordionItem>
            <AccordionItem value="p4" className="border-b border-line">
              <AccordionHeader>
                <AccordionTrigger className="px-5 py-4 text-sm font-bold text-ink sm:text-base">
                  <span className="flex items-center gap-2">
                    <span className="rounded-tab border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] leading-none tracking-[0.08em] text-brand-ink">P4</span>
                    Garajes
                  </span>
                  <span className="ml-auto mr-2 text-xs font-normal tabular-nums text-ink-faint">{power(result.p4)}</span>
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel>
                <div className="border-t border-line-soft px-5 py-5">
                  <EditableTable headers={['Descripción', 'Ventilación', 'Plazas', 'Superficie (m²)', `P prevista (${powerUnit})`, '']} rows={garages.map((row, i) => [row.name, <ChoiceSelect key="a" label={`Ventilación · ${row.name}`} value={row.ventilation} onChange={e => setGarages(gs => gs.map((x, j) => j === i ? { ...x, ventilation: e as GarageRow['ventilation'] } : x))} items={['Forzada', 'Natural']} />, <Input key="p" aria-label={`Plazas · ${row.name}`} className="w-20" type="number" min="0" step="1" value={row.plazas || ''} onChange={e => setGarages(gs => gs.map((x, j) => j === i ? { ...x, plazas: Number(e.target.value) } : x))} />, <Input key="b" aria-label={`Superficie (m²) · ${row.name}`} className="w-24" type="number" min="0" value={row.area || ''} onChange={e => setGarages(gs => gs.map((x, j) => j === i ? { ...x, area: Number(e.target.value) } : x))} />, <strong key="c" className="tabular-nums">{powerValue(previewGaragePower(row, settings))}</strong>, <Button key="d" type="button" variant="ghost" size="icon" aria-label={`Eliminar ${row.name}`} onClick={() => setGarages(gs => gs.filter((_, j) => j !== i))}><Trash2 data-icon="inline-start" /></Button>])} />{garages.length === 0 && <p className="py-4 text-center text-sm text-ink-faint">No hay garajes añadidos.</p>}<div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><Button type="button" variant="outline" className="w-full h-auto gap-2 rounded-control px-4 py-3 font-semibold sm:w-auto sm:flex-1" onClick={() => setGarages(gs => [...gs, { id: createRowId(), name: `Garaje ${gs.length + 1}`, ventilation: 'Forzada', area: 0, plazas: 0 }])}><Plus data-icon="inline-start" /> Añadir garaje</Button><div className="flex flex-wrap items-end gap-3"><Metric label="Plazas en estacionamientos · informativo" value={fmt(garageParkingSpaces)} /><Metric label="P4 · Garajes" value={`${power(result.p4)}`} accent /></div></div>{settings.showSourceNotes && <SourceNote label="ITC-BT-10 §3.4">ITC-BT-10 §3.4: 10 W/m² y planta con ventilación natural y 20 W/m² con ventilación forzada, con un mínimo de 3.450 W por garaje y CS = 1. El número de plazas de cada garaje es informativo: no interviene en P4, que se calcula por superficie; su total es el que la ITC-BT-10 §5.2 usa en el mínimo del 10 % de IRVE. <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" /></SourceNote>}</div></AccordionPanel></AccordionItem>
            <AccordionItem value="p5">
              <AccordionHeader>
                <AccordionTrigger className="px-5 py-4 text-sm font-bold text-ink sm:text-base">
                  <span className="flex items-center gap-2">
                    <span className="rounded-tab border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] leading-none tracking-[0.08em] text-brand-ink">P5</span>
                    Recarga de vehículos eléctricos
                  </span>
                  <span className="ml-auto mr-2 text-xs font-normal tabular-nums text-ink-faint">{power(result.p5)}</span>
                </AccordionTrigger>
              </AccordionHeader>
              <AccordionPanel>
                <div className="border-t border-line-soft px-5 py-5">
                  <div className="grid gap-3 sm:grid-cols-[180px_1fr]"><LabeledInput label="Plazas de aparcamiento" value={parking === 0 ? '' : String(parking)} suffix="uds." onChange={e => setParking(Number(e.target.value))} /><FieldSet><FieldLegend className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink-faint">Opción de cálculo<InfoHint label="Qué es el CTE DB-HE 6 y qué dotaciones exige"><strong className="font-semibold">CTE DB-HE 6 · Dotaciones mínimas para la infraestructura de recarga de vehículos eléctricos</strong>, sección del Documento Básico de Ahorro de Energía añadida por el RD 450/2022. No fija potencia: fija cuántas plazas llevan preinstalación y estaciones.<ul className="mt-1.5 list-disc space-y-0.5 pl-4"><li>Residencial privado: conductos para el 100 % de las plazas.</li><li>Uso distinto del residencial privado: conductos para al menos el 20 % y una estación cada 40 plazas o fracción (mínimo una).</li><li>Titularidad de la Administración General del Estado: una estación cada 20 plazas.</li><li>Plazas accesibles: una estación cada 5 plazas accesibles.</li></ul><p className="mt-1.5">El 15 % de preinstalación de la ITC-BT-52 original quedó derogado por el RD 542/2020, que remitió los porcentajes al CTE. La previsión de potencia de P5 sigue siendo la ITC-BT-10 §5.2 y la ITC-BT-52.</p><BoeLink href={BOE_RD_450_2022} label="RD 450/2022 · BOE-A-2022-9848" /></InfoHint></FieldLegend><RadioGroup value={irveOption} onValueChange={value => setIrveOption(Number(value))}>{IRVE_OPTION_LABELS.map((name, i) => <FieldLabel key={name} htmlFor={`irve-${i + 1}`} onClick={() => setIrveOption(i + 1)} className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm ${irveOption === i + 1 ? 'border-brand-mark bg-brand-soft' : 'border-line'}`}><RadioGroupItem id={`irve-${i + 1}`} value={i + 1} />{name}<span className="ml-auto text-xs text-ink-faint">Cs {i === 1 ? '0,3' : '1'}</span></FieldLabel>)}</RadioGroup></FieldSet></div><div className="mt-4 flex justify-end"><Metric label={`P5 · IRVE · ${result.plazas} plazas consideradas${irveOption === IRVE_OPTIONS.legalMinimum ? ' · 10 % al alza (criterio del programa)' : ''}`} value={`${power(result.p5)}`} accent /></div><DocumentationToggles group="p5" documentation={documentation} onChange={patch => setDocumentation(current => ({ ...current, ...patch }))} />
          {settings.showSourceNotes && <SourceNote label="ITC-BT-10 §5.2 y Guía-BT-52">ITC-BT-10 §5.2, incorporado por la disposición final 4.ª del RD 1053/2014 (en vigor desde el 30/06/2015): 3.680 W por el 10 % del total de las plazas de aparcamiento construidas, multiplicado por el factor de simultaneidad que corresponda según el esquema de la instalación y la disponibilidad de protección de la LGA, que fija la ITC-BT-52 (1 sin SPL, 0,3 con SPL: criterio que reproduce la Guía-BT-52, Anexo 2). La instrucción no publica regla de redondeo: redondear el 10 % hacia arriba es un criterio de este programa, y sin plazas declaradas la previsión es cero. Es previsión de potencia, no la preinstalación de conductos, que fija el CTE (DB-HE 6: 100 % de las plazas en residencial privado). Las opciones «todas las plazas» son una previsión ampliada. <BoeLink href={GUIA_BT_52} label="Guía-BT-52 · Anexo 2" /> · <BoeLink href={BOE_ITC_BT_52} label="RD 1053/2014 · BOE-A-2014-13681" /></SourceNote>}</div></AccordionPanel></AccordionItem>
          </Accordion>
        </section>
      </div>
      <DocumentationPanel documentation={documentation} onChange={patch => setDocumentation(current => ({ ...current, ...patch }))} />
      {explanationMode === 'didactic' && <CalculationSteps steps={loadExplanation.steps as ExplanationStep[]} />}
    </>
  )
}

function SectionTitle({ code, title, info }: { code: string; title: string; info: string }) { return <div className="mb-5"><h3 className="flex items-center gap-2 font-bold"><span className="rounded-tab border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] leading-none tracking-[0.08em] text-brand-ink">{code}</span>{' '}{title}<InfoHint label={`Cómo se declara ${title.toLowerCase()}`}>{info}</InfoHint></h3></div> }
function Metric({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) { return <div className={`rounded-control p-3 ${accent ? 'bg-brand-soft' : 'bg-surface-muted'}`}><p className="text-xs text-ink-faint">{label}</p><p className={`mt-1 font-bold tabular-nums ${accent ? 'text-brand' : ''}`}>{value}</p></div> }
/** Un campo de nombre por vivienda del grupo, sin partir el grupo en filas. */
function DwellingNamesField({ names, firstNumber, count, onChange }: { names?: string[]; firstNumber: number; count: number; onChange: (slot: number, value: string) => void }) {
  if (count <= 0) return null
  return <div className="grid gap-1">{Array.from({ length: count }, (_, slot) => {
    const number = firstNumber + slot
    // La etiqueta numerada sigue a la vista mientras se escribe, como en las estancias.
    const label = unitLabel(`Vivienda ${number}`, names?.[slot])
    return <div key={slot} className="flex items-center gap-1.5">
      <Input aria-label={`Nombre (opcional) · Vivienda ${number}`} type="text" maxLength={ROOM_NAME_MAX_LENGTH} placeholder="Nombre (opcional)" className="h-8 w-28 px-2 text-xs" value={names?.[slot] ?? ''} onChange={event => onChange(slot, event.target.value)} />
      <span title={label} className="max-w-28 truncate text-xs text-ink-faint">{label}</span>
    </div>
  })}</div>
}
function LabeledInput({ label, value, suffix, onChange }: { label: string; value: string; suffix: string; onChange?: (e: ChangeEvent<HTMLInputElement>) => void }) { return <label><span className="label">{label}</span><span className="relative block"><Input className="w-full pr-12" value={value} onChange={onChange} type={onChange ? 'number' : 'text'} readOnly={!onChange} /><span className="pointer-events-none absolute right-3 top-2.5 text-xs text-ink-faint">{suffix}</span></span></label> }
function LightingTable({ rows, settings, onChange }: { rows: LightingRow[]; settings: CalculationSettings; onChange: (updater: (current: LightingRow[]) => LightingRow[]) => void }) {
  const update = (id: LightingId, patch: Partial<LightingRow>) => onChange(current => current.map(row => row.id === id ? { ...row, ...patch } : row))
  const tableRows = rows.map(row => [
    <span key="label" className="text-sm font-medium">{LIGHTING_LABELS[row.id]}</span>,
    <ChoiceSelect key="lamp" label={`Tipo de lámpara · ${LIGHTING_LABELS[row.id]}`} value={row.lamp} onChange={value => update(row.id, { lamp: value as LightingRow['lamp'] })} items={['Incandescencia', 'Fluorescencia/LED']} />,
    row.id === 'known' ? <span key="area" className="text-sm text-ink-ghost">—</span> : <Input key="area" aria-label={`Superficie (m²) · ${LIGHTING_LABELS[row.id]}`} className="w-24" type="number" min="0" value={row.area || ''} onChange={event => update(row.id, { area: Number(event.target.value) })} />,
    <Input key="power" aria-label={`Potencia directa (${settings.powerUnit}) · ${LIGHTING_LABELS[row.id]}`} className="w-28" type="number" min="0" step={settings.powerUnit === 'kW' ? '0.01' : '1'} value={powerFieldValue(row.power, settings.powerUnit) || ''} onChange={event => update(row.id, { power: storePower(Number(event.target.value), settings.powerUnit) })} />,
    <strong key="total" className="tabular-nums">{formatPowerValue(previewLightingPower(row, settings), settings.powerUnit)}</strong>,
  ])
  return <div>
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h4 className="flex items-center gap-1.5 text-sm font-semibold text-ink-muted">Alumbrado<InfoHint label="Coeficiente de lámparas de descarga">×{fmtDec(settings.dischargeLampCoefficient)} solo en lámparas de descarga</InfoHint></h4></div>
    <EditableTable headers={['Concepto', 'Tipo de lámpara', 'Superficie (m²)', `Potencia directa (${settings.powerUnit})`, `P prevista (${settings.powerUnit})`]} rows={tableRows} />
    <div className="mt-3 flex items-center justify-between rounded-lg bg-surface-muted px-3 py-2 text-sm"><span className="text-ink-faint">Subtotal alumbrado</span><strong className="tabular-nums">{formatPower(sumLightingPowers(rows, settings), settings.powerUnit)}</strong></div>
  </div>
}
function ServiceTable({ title, addLabel, onAdd, headers, rows }: { title: string; addLabel: string; onAdd: () => void; headers: string[]; rows: ReactNode[][] }) { return <div><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold text-ink-muted">{title}</h4><Button type="button" variant="outline" className="w-full h-auto gap-2 rounded-control px-3 py-2 text-xs font-semibold sm:w-auto" onClick={onAdd}><Plus data-icon="inline-start" /> {addLabel}</Button></div><EditableTable headers={headers} rows={rows} />{rows.length === 0 && <p className="py-3 text-center text-sm text-ink-faint">No hay elementos añadidos.</p>}</div> }
function EditableTable({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  return <>
    <div className="grid gap-3 md:hidden">
      {rows.map((row, rowIndex) => <article key={`mobile-row-${rowIndex}`} className="rounded-control border border-line bg-paper p-3">
        <div className="grid gap-3">
          {row.map((cell, columnIndex) => {
            const header = headers[columnIndex]
            return header
              ? <div key={`${header}-${columnIndex}`} className="grid gap-1"><span className="text-xs font-semibold text-ink-faint">{header}</span><div className="min-w-0">{cell}</div></div>
              : <div key={`action-${columnIndex}`} className="flex justify-end">{cell}</div>
          })}
        </div>
      </article>)}
    </div>
    <div className="hidden min-w-0 overflow-x-auto md:block">
      <Table className="w-full min-w-[580px] text-left text-sm">
        <TableHeader><TableRow className="border-b border-line text-xs uppercase tracking-wide text-ink-faint">{headers.map(header => <TableHead scope="col" key={header} className="pb-3">{header}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{rows.map((row, rowIndex) => <TableRow key={rowIndex} className="border-b border-line-soft">{row.map((cell, columnIndex) => <TableCell key={columnIndex} className="py-3">{cell}</TableCell>)}</TableRow>)}</TableBody>
      </Table>
    </div>
  </>
}
