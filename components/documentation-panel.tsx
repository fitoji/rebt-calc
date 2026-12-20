'use client'

import { InfoHint } from '@/components/source-note'
import { Input } from '@/components/ui/input'
import { SwitchField } from '@/components/ui/switch-field'
import { powerFieldValue, storePower } from '../lib/power-units.ts'
import type { Documentation } from '../lib/project-documentation.ts'
import { POWER_FIELDS, TOGGLES, type PowerKey, type ToggleKey } from '../lib/documentation-criteria.ts'

/** Cambio parcial del bloque: el panel no conoce el almacenamiento ni el cálculo. */
export type DocumentationPatch = Partial<Documentation>


/**
 * Reparto de los nueve criterios y de las dos potencias: cada dato se lee donde
 * se decide el bloque que lo provoca, y solo lo que no depende de ningún bloque
 * se queda en la card. El estado y el parche son los mismos en todos los destinos.
 */
/** P2 · Servicios generales: el alumbrado exterior y lo que la elevación no revela. */
const P2_TOGGLE_KEYS: ReadonlyArray<ToggleKey> = ['liftingMachines']
/** P3 · Locales, oficinas e industrias. */
const P3_TOGGLE_KEYS: ReadonlyArray<ToggleKey> = ['publicConcurrence', 'fireRisk', 'fireRiskParking', 'operatingRooms', 'dampLocales', 'wetLocales']
/** P5 · Recarga de vehículo eléctrico. */
const P5_TOGGLE_KEYS: ReadonlyArray<ToggleKey> = ['irveOutdoor', 'irveMode4']
/** Sin bloque de previsión propio: la única que no depende de ninguna sección. */
const CARD_TOGGLE_KEYS: ReadonlyArray<ToggleKey> = ['temporary']

/** El alumbrado exterior se declara en P2, donde viven las cargas comunes. */
const P2_POWER_KEYS: ReadonlyArray<PowerKey> = ['outdoorLightingW']
/** Piscinas y fuentes se declaran en P3, donde viven los locales. */
const P3_POWER_KEYS: ReadonlyArray<PowerKey> = ['poolsW']

/** Los bloques de previsión que montan su grupo de documentación dentro de la sección. */
type DocumentationGroup = 'p2' | 'p3' | 'p5'

/** Por qué el alumbrado exterior, como el resto de los datos de documentación, no suma a P2. */
const OUTDOOR_LIGHTING_INFO = 'ITC-BT-04 §3.1 j y k: estas líneas y el alumbrado exterior deciden si la instalación exige proyecto. Son datos de documentación: no suman a P2 porque el alumbrado exterior es una instalación propia con su suministro (ITC-BT-09 §1) y la ITC-BT-10 no le da bloque en la previsión del edificio.'

const GROUPS: Record<DocumentationGroup, { keys: ReadonlyArray<ToggleKey>; powerKeys: ReadonlyArray<PowerKey>; note?: string }> = {
  p2: {
    keys: P2_TOGGLE_KEYS,
    powerKeys: P2_POWER_KEYS,
  },
  p3: {
    keys: P3_TOGGLE_KEYS,
    powerKeys: P3_POWER_KEYS,
    note: 'ITC-BT-04 §3.1 b, c, i, l, m y n: estas categorías y las piscinas deciden si la instalación exige proyecto. Son datos de documentación: no suman a P3 porque piscinas y fuentes son una instalación propia (ITC-BT-09 §1 las excluye) y la ITC-BT-10 no les da bloque en la previsión del edificio.',
  },
  p5: {
    keys: P5_TOGGLE_KEYS,
    powerKeys: [],
    note: 'Estas categorías deciden si la recarga exige proyecto (ITC-BT-04 §3.1 z); son datos de documentación y no suman a P5.',
  },
}

/** Una potencia de documentación: mismo campo, misma unidad y mismo guardado. */
function PowerRow({ field, documentation, onChange, powerUnit }: { field: { key: PowerKey; label: string; hint: string }; documentation: Documentation; onChange: (patch: DocumentationPatch) => void; powerUnit: 'W' | 'kW' }) {
  const info = field.key === 'outdoorLightingW' ? `${OUTDOOR_LIGHTING_INFO} ${field.hint}` : field.hint
  return (
    <label>
      <span className="label flex items-center gap-1.5">
        {field.label} ({powerUnit})
        <InfoHint label={field.key === 'outdoorLightingW' ? 'Por qué el alumbrado exterior no suma a P2' : 'Sobre la potencia de piscinas y fuentes'}>{info}</InfoHint>
      </span>
      <span className="relative block">
        <Input
          aria-label={`${field.label} (${powerUnit})`}
          className="w-full pr-10"
          type="number"
          min="0"
          step={powerUnit === 'kW' ? '0.01' : '1'}
          value={powerFieldValue(documentation[field.key], powerUnit) || ''}
          onChange={event => onChange({ [field.key]: Math.max(0, storePower(Number(event.target.value), powerUnit)) })}
        />
        <span className="pointer-events-none absolute right-3 top-2.5 text-xs text-ink-faint">{powerUnit}</span>
      </span>
    </label>
  )
}

/** Un criterio: rótulo, nota y el mismo interruptor en cualquier destino. */
function ToggleRow({ toggle, documentation, onChange }: { toggle: { key: ToggleKey; label: string; hint: string }; documentation: Documentation; onChange: (patch: DocumentationPatch) => void }) {
  return (
    <li>
      <SwitchField
        id={`doc-${toggle.key}`}
        label={toggle.label}
        info={<InfoHint label={`Detalle de «${toggle.label}»`}>{toggle.hint}</InfoHint>}
        checked={documentation[toggle.key]}
        onCheckedChange={checked => onChange({ [toggle.key]: checked === true })}
      />
    </li>
  )
}

/**
 * Los datos de un bloque de previsión, dentro de la sección que los provoca.
 *
 * Presentacional como la card: recibe el bloque de documentación y devuelve el
 * parche parcial. No suma nada a P2, P3 ni P5: es el mismo dato de
 * documentación, solo que se pregunta donde el usuario decide esa carga.
 *
 * La unidad es opcional porque no todo grupo declara una potencia (P5 no lo
 * hace), pero se resuelve aquí a un valor definido: el vatío es la unidad de
 * registro, así que un grupo que algún día declare una potencia sin recibir la
 * preferencia escribe y muestra vatios, nunca una unidad indefinida.
 */
export function DocumentationToggles({ group, documentation, onChange, powerUnit = 'W' }: { group: DocumentationGroup; documentation: Documentation; onChange: (patch: DocumentationPatch) => void; powerUnit?: 'W' | 'kW' }) {
  const { keys, powerKeys, note } = GROUPS[group]
  const powerKeySet = new Set(powerKeys)
  const keySet = new Set(keys)

  return (
    <div className="mt-4 border-t border-line-soft pt-4">
      <div className="flex items-center gap-1.5">
        <span className="label">Documentación exigible</span>
        {note && <InfoHint label={`Por qué estos datos no suman a ${group.toUpperCase()}`}>{note}</InfoHint>}
      </div>
      {powerKeys.length > 0 && (
        <div className="wide-grid mt-3 grid gap-3 sm:grid-cols-2">
          {POWER_FIELDS.filter(field => powerKeySet.has(field.key)).map(field => (
            <PowerRow key={field.key} field={field} documentation={documentation} onChange={onChange} powerUnit={powerUnit} />
          ))}
        </div>
      )}
      <ul className="wide-grid mt-3 grid gap-2 sm:grid-cols-2">
        {TOGGLES.filter(toggle => keySet.has(toggle.key)).map(toggle => (
          <ToggleRow key={toggle.key} toggle={toggle} documentation={documentation} onChange={onChange} />
        ))}
      </ul>
    </div>
  )
}

/**
 * Bloque de documentación de la previsión de cargas.
 *
 * Presentacional: recibe el bloque y devuelve el cambio parcial. No guarda, no
 * calcula y no toca P1–P5 ni la potencia total: estos datos solo alimentan el
 * veredicto de ITC-BT-04 §3 que se resuelve en `/requisitos`. Los criterios y las
 * potencias que provoca un bloque de previsión se preguntan dentro de ese bloque
 * (P2, P3 y P5); aquí queda solo lo que no depende de ninguno.
 */
export function DocumentationPanel({ documentation, onChange }: { documentation: Documentation; onChange: (patch: DocumentationPatch) => void }) {
  return (
    <section className="rounded-card border border-line bg-paper p-5 shadow-card" aria-labelledby="documentacion-title">
      <div className="mb-5">
        <h3 id="documentacion-title" className="flex items-center gap-2 font-bold">
          <span className="rounded-tab border border-brand-line bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] leading-none tracking-[0.08em] text-brand-ink">ITC-BT-04 §3</span>{' '}
          Documentación exigible
          <InfoHint label="Qué es la documentación exigible">
            Los criterios se preguntan en la sección que los provoca —los de servicios generales en P2, los de locales en P3 y los de recarga en P5—; aquí queda solo la instalación de carácter temporal, que no depende de ningún bloque de previsión. Los nueve y las dos potencias son datos de documentación: no suman a P1–P5 ni a la potencia total prevista. Solo deciden, con los grupos de ITC-BT-04 §3, si el edificio exige proyecto o memoria técnica de diseño. Ordena los datos como los pide la instrucción: el alumbrado exterior en P2 y las piscinas en P3, en vatios; el resto, en criterios de sí o no en su sección.
          </InfoHint>
        </h3>
      </div>

      <ul className="flex flex-col gap-2">
        {TOGGLES.filter(toggle => CARD_TOGGLE_KEYS.includes(toggle.key)).map(toggle => (
          <ToggleRow key={toggle.key} toggle={toggle} documentation={documentation} onChange={onChange} />
        ))}
      </ul>

    </section>
  )
}
