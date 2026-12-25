import Image from 'next/image'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { BOE_ITC_BT_52, BOE_REBT, BoeLink, GUIA_BT_52, SourceNote } from '@/components/source-note'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { HELP_GROUPS } from '@/lib/help-sections.ts'
import { HELP_SHOTS } from '@/lib/help-shots.ts'
import { ICP_RATINGS, SINGLE_USER_SOURCE } from '@/lib/normative-tables.ts'
import { commercialLoadHelp, dwellingSimultaneityHelp, garageLoadHelp, housingPowerHelp, industryConcentrationLoadHelp, interiorVoltageDropHelp, motorLoadCriteriaHelp } from '@/lib/normative-help.ts'

/** Prose styles shared by every section, so the text keeps one rhythm. */
const PROSE = 'mt-4 space-y-4 text-[15px] leading-7 text-ink-subtle [&_code]:rounded-md [&_code]:bg-surface-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:text-[13px] [&_code]:text-ink [&_strong]:font-semibold [&_strong]:text-ink'

/** La serie del ICP sale del registro normativo: aquí solo se formatea para el texto. */
const ICP_RATING_FORMAT = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 })
const ICP_SERIES_TEXT = `${ICP_RATINGS.map(rating => ICP_RATING_FORMAT.format(rating)).join(' · ')} A`

const LINK = 'font-medium text-brand underline underline-offset-4'

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-8 border-t border-line pt-10 first:border-t-0 first:pt-0">
      <h2 id={`${id}-title`} className="text-2xl font-bold tracking-tight text-ink">{title}</h2>
      <div className={PROSE}>{children}</div>
    </section>
  )
}

function SubHeading({ children }: { children: ReactNode }) {
  return <h3 className="pt-2 text-xs font-bold uppercase tracking-[0.16em] text-ink-soft">{children}</h3>
}

/**
 * One real screenshot of the app, cropped by `scripts/capture-help-shots.mjs`.
 *
 * `id` is typed against the generated manifest, so a section can never point at
 * an image that does not exist, and the intrinsic size always matches the file.
 */
function Shot({ id, alt, caption }: { id: keyof typeof HELP_SHOTS; alt: string; caption: ReactNode }) {
  const shot = HELP_SHOTS[id]

  return (
    <figure className="pt-2">
      <div className="overflow-hidden rounded-card border border-line bg-paper shadow-card">
        <Image
          src={shot.src}
          alt={alt}
          width={shot.width}
          height={shot.height}
          sizes="(min-width: 1024px) 768px, 100vw"
          className="block h-auto w-full"
        />
      </div>
      <figcaption className="mt-2 text-xs leading-5 text-ink-faint">{caption}</figcaption>
    </figure>
  )
}

function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <aside className="rounded-card border border-line bg-surface-muted/60 p-4 text-sm leading-6">
      <p className="mb-1 font-semibold text-ink">{title}</p>
      <div className="space-y-2 text-ink-subtle">{children}</div>
    </aside>
  )
}

function Steps({ items }: { items: { title: string; body: ReactNode }[] }) {
  return (
    <ol className="space-y-3">
      {items.map((item, index) => (
        <li key={item.title} className="flex gap-3">
          <span aria-hidden="true" className="mt-1 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand">{index + 1}</span>
          <span>
            <strong className="font-semibold text-ink">{item.title}.</strong>{' '}{item.body}
          </span>
        </li>
      ))}
    </ol>
  )
}

function Bullets({ children }: { children: ReactNode }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-ink-faint">{children}</ul>
  )
}

function DataTable({ head, rows }: { head: string[]; rows: Array<[string, ...ReactNode[]]> }) {
  return (
    <div className="overflow-x-auto rounded-card border border-line">
      <table className="w-full min-w-[520px] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-surface-muted/70">
            {head.map(cell => (
              <th key={cell} scope="col" className="px-3 py-2 text-xs font-bold uppercase tracking-wide text-ink-soft">{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => (
            <tr key={row[0]} className="border-t border-line align-top">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-3 py-2 text-ink-subtle">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Toc() {
  return (
    <ul className="space-y-4">
      {HELP_GROUPS.map(group => (
        <li key={group.title}>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">{group.title}</p>
          <ul className="space-y-1">
            {group.sections.map(section => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="block rounded-md py-0.5 text-sm text-ink-subtle transition-colors hover:text-brand">{section.title}</a>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  )
}

function GuiaPrevision() {
  return (
    <>
      <Section id="que-es" title="Qué calcula la app">
        <p>
          Electro-cálculos es una calculadora para edificios de viviendas según el Reglamento Electrotécnico de Baja Tensión (RD 842/2002). Recorre la instalación completa: suma la potencia prevista del edificio (ITC-BT-10), dimensiona la línea general (ITC-BT-14) y cada derivación individual (ITC-BT-15), resuelve los cuadros de las viviendas (ITC-BT-25), dibuja el esquema unifilar y genera la memoria técnica ELEC-3.
        </p>
        <SubHeading>Lo que sí hace</SubHeading>
        <Bullets>
          <li>Previsión del edificio con los bloques P1 a P5 de la ITC-BT-10, cada uno con sus propios coeficientes.</li>
          <li>Veredicto de documentación exigible (ITC-BT-04 §3 y §4): si la previsión pide <strong>proyecto</strong> o solo <strong>memoria técnica de diseño</strong>, con la tabla de los quince grupos del §3.1 para auditar el resultado.</li>
          <li>Línea General de Alimentación (ITC-BT-14): sección, protección, caída de tensión y elementos de la instalación.</li>
          <li>Una derivación individual (ITC-BT-15) por vivienda, local, garaje y servicios generales.</li>
          <li>Memoria en PDF, JSON, Markdown y texto simple, con los mismos números que ves en pantalla.</li>
        </Bullets>
        <SubHeading>Lo que no hace</SubHeading>
        <Bullets>
          <li>No firma el proyecto ni sustituye al técnico competente: el resultado es una propuesta de cálculo que hay que revisar y validar.</li>
          <li>No calcula cortocircuito, selectividad, protecciones diferenciales ni puesta a tierra.</li>
          <li>No corrige la intensidad admisible por temperatura ambiente o del terreno. Está explicado en <a href="#limites" className={LINK}>Límites y criterios de uso</a>.</li>
        </Bullets>
      </Section>
      <Section id="empezar" title="Empezar en cinco pasos">
        <p>El recorrido completo, de la pantalla en blanco a la memoria descargada:</p>
        <Steps items={[
          { title: 'Revisa los parámetros', body: <>El botón <code>Parámetros de cálculo</code> fija potencias de vivienda, densidades de locales y garajes, criterios para servicios generales, alumbrado común y leyendas de normativa. Los mínimos que sí fija el REBT se indican con su ITC; los demás son criterios editables del proyecto.</> },
          { title: 'Rellena la previsión', body: <>En la pestaña de previsión, añade viviendas, servicios generales, locales, garajes y plazas de recarga. El total del edificio se recalcula con cada cambio.</> },
          { title: 'Elige el supuesto de enlace', body: <>Centralizado, parcial o «Usuario único o dos usuarios, sin LGA». Ese ajuste fija la caída máxima admisible de la LGA y de la DI.</> },
          { title: 'Dimensiona las líneas', body: <>Las pestañas <code>LGA</code> y <code>DI</code> proponen la sección normalizada y la protección de cada línea. Puedes fijar la protección a mano si el proyecto ya la tiene decidida.</> },
          { title: 'Exporta la memoria', body: <><code>Descargar memoria</code> genera el PDF paginado o los formatos de datos. Ver <a href="#exportar" className={LINK}>Exportar la memoria</a>.</> },
        ]} />
        <Shot
          id="masthead"
          alt="Cabecera de la aplicación con el nombre del producto, la referencia normativa de la pestaña activa, el conmutador Cálculo/Didáctico, el botón de tema y el botón de ayuda"
          caption="La cabecera: referencia normativa de la pestaña activa, conmutador Cálculo/Didáctico, tema claro-oscuro y el botón de esta ayuda (el círculo con la interrogación)."
        />
        <Note title="Atajo para probar">
          <p>La primera vez que abres la app, un diálogo te ofrece <strong>Cargar 4 proyectos de ejemplo</strong> —vivienda unifamiliar aislada, edificio con locales y garaje, comunidad con garaje e IRVE y nave sin viviendas— o <strong>Empezar vacío</strong>. La elección se hace una sola vez. Si empiezas vacío, el botón <code>Cargar ejemplo</code> de la pestaña <code>Proyectos</code> rellena el proyecto activo con un edificio completo —viviendas, servicios generales, locales, garajes y plazas de recarga— para que puedas recorrer la app sin teclear nada. Todas las capturas de esta guía están hechas con ese ejemplo.</p>
        </Note>
      </Section>
      <Section id="prevision" title="La previsión del edificio">
        <p>
          La previsión es la suma de cinco bloques independientes. Cada bloque se calcula con su criterio y sin reducciones cruzadas: la única simultaneidad que se aplica es la interna de cada uno.
        </p>
        <DataTable
          head={['Bloque', 'Qué incluye', 'Simultaneidad']}
          rows={[
            ['P1 · Viviendas', 'Una fila por tipo de vivienda, con su grado de electrificación y la superficie por vivienda (decide el aviso de la ITC-BT-25 §2.3.2)', 'Coeficiente según el número de viviendas (ITC-BT-10 §2.2)'],
            ['P2 · Servicios generales', 'Ascensores, motores, otras cargas y alumbrado de zonas comunes', 'Suma nominal más los criterios de proyecto configurados'],
            ['P3 · Locales, oficinas e industrias', 'Superficie, previsión real declarada o mínimo por abonado', '1'],
            ['P4 · Garajes', 'Superficie, tipo de ventilación y plazas (informativas)', '1'],
            ['P5 · Recarga de vehículos', 'Plazas de aparcamiento y escenario de previsión', '1 sin SPL, 0,3 con SPL'],
          ]}
        />
        <p>
          El coeficiente de simultaneidad de las viviendas sale de la tabla: {dwellingSimultaneityHelp()} La app lo muestra junto a la potencia media y lo aplica de golpe: <strong>P1 = potencia media × coeficiente</strong>.
        </p>
        <SubHeading>Los datos de documentación</SubHeading>
        <p>
          Debajo de P5 está la tarjeta <strong>Documentación exigible (ITC-BT-04 §3)</strong>. Reúne lo que la previsión no puede deducir de las cargas del edificio: dos potencias —<strong>alumbrado exterior</strong> y <strong>piscinas y fuentes</strong>— y nueve criterios de sí o no: pública concurrencia, riesgo de incendio o explosión, quirófanos y salas de intervención, locales húmedos, polvorientos o con riesgo de corrosión, locales mojados, instalación de carácter temporal, máquinas de elevación y transporte, recarga de vehículo eléctrico en el exterior y recarga en modo de carga 4.
        </p>
        <p>
          Son datos de documentación, no cargas: no suman a P1–P5 ni a la potencia total prevista, y cambiarlos no mueve ninguna cifra de la previsión. Solo alimentan el veredicto de <Link href="/requisitos" className={LINK}>Requisitos del proyecto</Link>: si la instalación exige <strong>proyecto</strong> o basta una <strong>memoria técnica de diseño</strong>.
        </p>
        <p>
          El veredicto se resuelve con los grupos de la ITC-BT-04 §3.1: cuando la instalación cae en más de uno se aplica el criterio más exigente (§3.3) y, cuando no cae en ninguno, queda en el §4, que pide memoria técnica de diseño para lo no incluido en la lista. La página no añade cifras propias: clasifica la previsión ya guardada y muestra cada grupo con su valor frente a su límite. Es el mínimo estatal del REBT, así que conviene comprobar antes la normativa de la comunidad autónoma, que puede añadir requisitos propios de documentación.
        </p>
        <p>
          La misma página añade el veredicto de <strong>inspección inicial</strong> (ITC-BT-05 §4.1): si la instalación, una vez ejecutada, será objeto de inspección antes de documentarse ante el órgano competente. Se evalúa grupo a grupo —industriales con proyecto y más de 100 kW instalados, pública concurrencia, riesgo de incendio o explosión de clase I, locales mojados con más de 25 kW, piscinas con más de 10 kW, quirófanos, alumbrado exterior con más de 5 kW y estaciones de recarga que exijan proyecto— con los mismos datos de documentación y el veredicto de proyecto ya calculado.
        </p>
      </Section>
      <Section id="p1" title="P1 · Viviendas">
        <p>
          La tabla de viviendas es la base de todo el edificio. Cada fila tiene cinco campos: la descripción, el grado de electrificación, la potencia, la superficie de cada vivienda y el número de viviendas de ese tipo.
        </p>
        <Bullets>
          <li><strong>Grado de electrificación y potencia.</strong> La tabla A prevé estos escalones: {housingPowerHelp()}</li>
          <li><strong>Superficie (m²/viv.).</strong> Los metros cuadrados de una vivienda de ese tipo. No entra en la potencia de P1, y la tarjeta de superficie construida multiplica por el número de viviendas. Sí decide el grado: por encima de 160 m² la ITC-BT-25 §2.3.2 exige electrificación elevada, así que con grado básico aparece un aviso. El aviso no bloquea nada: la vivienda se sigue calculando con el grado que declares.</li>
          <li><strong>Viviendas (uds.).</strong> Cuántas viviendas son de ese tipo. El subtotal de la fila es potencia × unidades.</li>
          <li><strong>Coeficiente de simultaneidad.</strong> Se calcula solo, a partir del total de viviendas, y tiene su propia tabla en el botón de la derecha.</li>
        </Bullets>
        <Shot
          id="viviendas"
          alt="Tabla de viviendas con once filas, el grado de electrificación de cada una, su potencia en vatios, la superficie por vivienda, las unidades, el subtotal y las tarjetas de total de viviendas, potencia media, superficie construida y coeficiente de simultaneidad"
          caption="P1 con el edificio de ejemplo: 11 viviendas, potencia media de 6.691 W y coeficiente 9,2, que dan 61.556 W."
        />
      </Section>
      <Section id="p2" title="P2 · Servicios generales">
        <p>
          Los servicios generales son la parte del edificio que no es de nadie y es de todos: ascensores, motores, otras cargas y el alumbrado de portal y escalera. {motorLoadCriteriaHelp()}
        </p>
        <DataTable
          head={['Concepto', 'Cómo se calcula']}
          rows={[
            ['Ascensores', '1,3 × la potencia nominal del motor del ascensor (ITC-BT-10)'],
            ['Motores', <>Potencia nominal; incremento del motor mayor según el criterio editable del proyecto. {motorLoadCriteriaHelp()}</>],
            ['Otras cargas', 'Potencia declarada, sin reducción'],
            ['Alumbrado de zonas comunes', 'Superficie × densidad en W/m² según portal o escalera y tipo de lámpara; las lámparas de descarga llevan además un factor de 1,8'],
          ]}
        />
        <p>
          Para los ascensores puedes elegir el tipo ITA de la tabla de la instrucción en lugar de teclear la potencia: el botón de tablas abre la referencia con la potencia de motor, la carga y las personas de cada tipo.
        </p>
        <Shot
          id="servicios"
          alt="Bloque de servicios generales con el ascensor, la lista de motores, las otras cargas y el alumbrado de zonas comunes, cada uno con su potencia y el total de P2"
          caption="P2 con el edificio de ejemplo: ascensor con su coeficiente, motores, otras cargas y alumbrado común."
        />
      </Section>
      <Section id="p3" title="P3 · Locales, oficinas e industrias">
        <p>
          Cada local es una fila con su tipo, su superficie y, si la tienes, la previsión real que ha declarado el futuro titular. La app se queda con el mayor de los tres valores: la previsión real, lo que sale de la superficie o el mínimo por abonado.
        </p>
        <p>{commercialLoadHelp()} {industryConcentrationLoadHelp()} La previsión de concentración industrial se recoge como referencia normativa; el valor que la app aplica a una fila «Industria» es un criterio inicial editable, no una regla automáticamente aplicable a cualquier industria.</p>
        <Shot
          id="locales"
          alt="Bloque de locales, oficinas e industrias con la descripción, el tipo, la superficie, la previsión real y la potencia prevista de cada local"
          caption="P3: el tipo decide la densidad y el mínimo; la última columna muestra la potencia que entra en el cálculo."
        />
      </Section>
      <Section id="p4" title="P4 · Garajes">
        <p>
          Los garajes se prevén por superficie y por cómo se ventilan, porque la ventilación es lo que determina la carga de los extractores.
        </p>
        <p>
          Cada garaje lleva además el número de plazas. Es un dato informativo: no cambia la potencia de P4, que sale de la superficie, y sirve para el recuento de plazas construidas que la ITC-BT-10 §5.2 usa en el mínimo del 10 % de recarga.
        </p>
        <p>{garageLoadHelp()}</p>
        <Shot
          id="garajes"
          alt="Bloque de garajes con la descripción, el tipo de ventilación, el número de plazas, la superficie y la potencia prevista de cada garaje"
          caption="P4: la columna de potencia ya aplica la densidad de la ventilación elegida y el mínimo por garaje."
        />
      </Section>
      <Section id="p5" title="P5 · Recarga de vehículos">
        <p>
          La recarga del vehículo eléctrico entra en la previsión por la ITC-BT-10 §5.2, apartado que añadió al REBT la disposición final 4.ª del RD 1053/2014: <strong>3.680 W por el 10 % de las plazas construidas</strong>, que se traduce en 3.680 W por cada plaza que ese 10 % alcance. Cuántas plazas se consideran depende del escenario que elijas; el mínimo reglamentario del 10 % lo publica la instrucción y la Guía-BT-52, Anexo 2 lo reproduce.
        </p>
        <DataTable
          head={['Escenario', 'Plazas consideradas', 'Simultaneidad']}
          rows={[
            ['Todas las plazas · sin SPL', 'Todas las del aparcamiento', '1'],
            ['Todas las plazas · con SPL', 'Todas las del aparcamiento', '0,3'],
            ['Mínimo 10 % de plazas', 'El 10 % de las plazas construidas', '1'],
          ]}
        />
        <p>
          El 10 % es el mínimo reglamentario de previsión de potencia: lo publica la ITC-BT-10 §5.2 para vivienda nueva con garaje en régimen de condominio, y el Anexo 2 de la Guía-BT-52 lo reproduce como guía de aplicación. La instrucción no fija regla de redondeo: redondear hacia arriba es un criterio de este programa, y sin plazas declaradas la previsión es cero. La preinstalación de conductos es otra obligación: el CTE (DB-HE 6) la lleva al 100 % de las plazas en residencial privado. Las dos opciones de «todas las plazas» son una previsión ampliada: tienen sentido cuando el promotor ya sabe que va a electrificar el aparcamiento completo y quiere dimensionar la LGA para ello. El SPL (sistema de protección de la línea) permite aplicar el 0,3 de la ITC-BT-52.
        </p>
        <Shot
          id="irve"
          alt="Bloque de recarga de vehículos eléctricos con las plazas de aparcamiento, las tres opciones de cálculo con su factor de simultaneidad y el total de P5"
          caption="P5: el escenario elegido decide el número de plazas y el factor de simultaneidad. Aquí, 30 plazas sin SPL dan 110.400 W."
        />
      </Section>
      <Section id="parametros" title="Parámetros de cálculo">
        <p>
          El diálogo de parámetros reúne todos los valores que la app usa por defecto. Cambiarlos afecta a toda la previsión de golpe y se guarda en este navegador.
        </p>
        <Bullets>
          <li><strong>Unidades de potencia.</strong> Vatios o kilovatios: cambia cómo se escriben y se ven las potencias, no el cálculo. El proyecto guardado y el JSON exportado siguen en vatios.</li>
          <li><strong>Viviendas y suministros.</strong> Potencia de una vivienda básica y de una elevada.</li>
          <li><strong>Locales, oficinas e industrias.</strong> Densidad por superficie y mínimo por abonado de cada tipo.</li>
          <li><strong>Garajes.</strong> Densidad con ventilación forzada y con ventilación natural.</li>
          <li><strong>Alumbrado de zonas comunes.</strong> Densidad de portal y escalera para incandescencia y para fluorescencia/LED, más el coeficiente de las lámparas de descarga.</li>
          <li><strong>Leyendas de normativa.</strong> Muestra u oculta el pie de fuente de cada tarjeta.</li>
        </Bullets>
        <p>
          <code>Restaurar valores predeterminados</code> devuelve todos los parámetros a los del REBT sin tocar los datos del proyecto.
        </p>
        <Shot
          id="parametros"
          alt="Diálogo de parámetros de cálculo con los bloques de viviendas y suministros, locales y oficinas, garajes, alumbrado de zonas comunes y leyendas de normativa"
          caption="Parámetros de cálculo: cada bloque agrupa los valores de una parte de la previsión."
        />
      </Section>
      <Section id="supuestos" title="Supuesto de instalación">
        <p>
          Antes de dimensionar hay que decir cómo está resuelta la instalación, porque de eso dependen las caídas máximas admisibles. El supuesto no se elige suelto: se deriva de la card de <strong>formas de contadores</strong> (ITC-BT-16) que está al principio de la pestaña de la LGA. Ahí se dice si la medida es individual, concentrada en un lugar o en más de un lugar; de ahí salen el supuesto y el reparto de caídas.
        </p>
        <DataTable
          head={['Supuesto de enlace', 'Caída en la LGA', 'Caída en la DI']}
          rows={[
            ['Contadores totalmente centralizados', '0,5 %', '1 %'],
            ['Centralizaciones parciales (más de un lugar)', '1 %', '0,5 %'],
            ['Usuario único o dos usuarios, sin LGA', 'No hay LGA', '1,5 %'],
          ]}
        />
        <SourceNote label="ITC-BT-12 §2.1 y §2.2.1 · ITC-BT-13 §2 · ITC-BT-15 §3">
          {SINGLE_USER_SOURCE.didactic} <BoeLink href={BOE_REBT} label="RD 842/2002 · BOE-A-2002-18099" />
        </SourceNote>
        <Note title="Tres detalles que ahorran dudas">
          <p>La LGA se calcula siempre trifásica: es la línea que alimenta el edificio desde la caja general de protección.</p>
          <p>En el supuesto «Usuario único o dos usuarios, sin LGA» la pestaña <code>LGA</code> se desactiva, porque esa línea no existe: se pasa de la caja general a la derivación individual.</p>
          <p>Cada derivación usa el sistema que le corresponde: las viviendas y los garajes, monofásicos; los servicios generales, trifásicos; los locales e industrias, según su tipo.</p>
        </Note>
      </Section>
      <Section id="contadores" title="Formas de contadores">
        <p>
          Entre la LGA y las derivaciones individuales está la centralización de contadores. La card de la pestaña <code>LGA</code> recoge las formas de contadores de la ITC-BT-16 y avisa cuando la combinación no cumple: forma de colocación (individual, concentrada en un lugar o concentrada en más de un lugar), conjunto de medida (caja de protección y medida, local, armario, módulos o paneles), tipo de armario, número de contadores, concentraciones, planta y unidades funcionales. Debajo lista los requisitos del cuarto que la instrucción exige para el conjunto elegido.
        </p>
        <DataTable
          head={['Regla', 'Límite']}
          rows={[
            ['Armario de contadores', 'Hasta 16 contadores por concentración'],
            ['Más de 16 contadores', 'Local obligatorio'],
            ['Edificios de más de 12 plantas', 'Se admite concentrar en plantas intermedias, 6 o más plantas por concentración'],
            ['Interruptor general de maniobra', 'Obligatorio con más de dos usuarios: 160 A hasta 90 kW, 250 A hasta 150 kW'],
            ['Montaje', '0,25 m del suelo y 1,80 m como máximo al cuadrante de lectura'],
          ]}
        />
        <Note title="El número de contadores">
          <p>La app lo propone desde la previsión: una unidad por vivienda, una por local, una para los servicios generales y otra para la infraestructura de recarga si hay plazas. Se puede fijar a mano y volver a la propuesta cuando quieras.</p>
        </Note>
      </Section>
    </>
  )
}

function GuiaLineas() {
  return (
    <>
      <Section id="lga" title="Línea General de Alimentación">
        <p>
          La LGA es la línea que va de la caja general de protección al principio de las derivaciones individuales. La app calcula su sección y su protección con dos criterios a la vez: la caída de tensión al final de la línea y la intensidad admisible del conductor.
        </p>
        <SubHeading>Qué le tienes que decir</SubHeading>
        <p>
          El panel sigue el orden de la instrucción: primero la instalación (ITC-BT-14 §2), después los cables (§3).
        </p>
        <DataTable
          head={['Campo', 'Para qué sirve']}
          rows={[
            ['Tipo de instalación', 'Tabla A (al aire) o la fila de tubos enterrados de la misma tabla'],
            ['Método de instalación', 'Columna de la tabla: A, B1, B2, C, E o F'],
            ['Disposición de los circuitos', 'Tabla E (empotrados) o G (al aire)'],
            ['Circuitos agrupados, capas y tubos', 'Factores de reducción de las tablas E, F, G, H e I'],
            ['Diámetro del tubo protector', 'Mínimo de la tabla 1 de la ITC-BT-14 según la sección de fase'],
            ['Potencia prevista (P)', 'La toma de la previsión del edificio; el campo aparece solo si pulsas «Editar manual». La tensión de la línea (400 V en trifásica) se lee en la cabecera'],
            ['Factor de potencia (cos φ)', 'Entra en la intensidad de línea'],
            ['Longitud de la línea', 'Del cuadro general al punto donde empiezan las derivaciones'],
            ['Caída máxima admisible', 'La fija el supuesto de enlace y se muestra como dato, sin selector: 0,5 % (contadores totalmente centralizados) y 1 % (en más de un lugar), los dos valores de la ITC-BT-14 §3'],
            ['Conductividad (γ)', 'La fija el aislamiento: 48 m/(Ω·mm²) en PVC (cobre a 70 °C) y 44 en XLPE/EPR (cobre a 90 °C). No es editable'],
            ['Aislamiento', 'Fijo en XLPE: la ITC-BT-14 sólo admite RZ1-K o DZ1-K de 0,6/1 kV'],
            ['Protección de la línea (In)', '0 deja que la app elija; otro valor fija el interruptor que verifica Ib ≤ In ≤ Iz. En la LGA no hay IGA; en una derivación de vivienda ese In es su IGA.'],
          ]}
        />
        <SubHeading>Qué te devuelve</SubHeading>
        <p>
          Con la potencia P, la longitud L y la caída admisible ΔU, la sección por caída sale de <code>S = P · L / (γ · U · ΔU)</code> en trifásica y de <code>S = 2 · P · L / (γ · U · ΔU)</code> en monofásica. La app toma como sección la menor normalizada que cumple a la vez esa caída y la intensidad admisible corregida por el agrupamiento, así que el resultado nunca esconde un criterio incumplido detrás del escalón siguiente. En el bloque «Sección adoptada» del apartado Cables puedes fijar otra sección: el desplegable deja siempre marcada la automática y ofrece todas las secciones con intensidad admisible publicada. Una sección mayor se propaga al rail, al esquema unifilar, al informe y al ELEC-3; una menor queda en rojo con el motivo —mínimo de la instrucción, <code>Iz</code> menor que <code>Ib</code> o caída por encima del límite— y la memoria sigue imprimiendo la automática.
        </p>
        <Bullets>
          <li><strong>Intensidad de cálculo (Ib) e intensidad admisible corregida (Iz).</strong> La corriente que la línea debe transportar y la que admite la sección elegida después de aplicar el agrupamiento, enfrentadas en la cabecera de la tarjeta.</li>
          <li><strong>Sección de fase.</strong> La que propone el cálculo o la que fijes a mano; al cambiarla se recalculan todos los conductores.</li>
          <li><strong>Conductores y caída de tensión.</strong> La sección de fase que pide la caída, la caída resultante frente al límite y el detalle de fase, neutro, protección y tubo.</li>
          <li><strong>Protección de la línea (In).</strong> El interruptor automático de la serie normalizada que protege esa sección, con la verificación Ib ≤ In ≤ Iz. En una derivación de vivienda ese In es su IGA —el calibre que editas en DI y en Cuadros—; en la LGA no hay IGA. En ninguna de las dos es el ICP: es el dispositivo que garantiza que el conductor no se sobrecargue.</li>
        </Bullets>
        <Shot
          id="lga"
          alt="Pestaña de la Línea General de Alimentación con todos sus campos a la izquierda y la tarjeta de resultado a la derecha, encabezada por la intensidad nominal, la máxima admisible y la sección de fase editable"
          caption="LGA con el edificio del ejemplo: 70 mm² de fase, neutro de 35 mm² según la tabla 1, protección de 160 A y una caída del 0,48 % frente al 0,5 % permitido."
        />
        <p>
          Cada campo que depende de una tabla lleva su botón con la referencia: <code>BT14-A·BT14-B</code> en el tipo de instalación, <code>E·G</code> en la disposición de circuitos y <code>G·H·I</code> en los tubos en contacto. El botón <code>Tablas</code> de la cabecera de la tarjeta abre las tablas de la ITC-BT-14, de la ITC-BT-15 y las de agrupamiento de la ITC-BT-19.
        </p>
        <Shot
          id="tablas"
          alt="Diálogo de tablas de referencia con la tabla A de la ITC-BT-14 de intensidades admisibles por sección y tipo de instalación"
          caption="Tablas de referencia: la tabla A de la ITC-BT-14 para la LGA, las tablas C, D y E de la ITC-BT-15 para la derivación individual y las de agrupamiento de la ITC-BT-19."
        />
      </Section>
      <Section id="di" title="Derivaciones individuales">
        <p>
          La app genera una derivación por cada suministro de la instalación: una por vivienda, una por local, una por garaje y una para los servicios generales. La lista de la izquierda es la del edificio; al elegir una, el panel de la derecha muestra sus campos y su resultado.
        </p>
        <p>
          El panel sigue el orden de la ITC-BT-15: la instalación y su tubo (§2) y, debajo, los cables con la sección, el neutro, la protección y el hilo de mando (§3).
        </p>
        <Bullets>
          <li><strong>Potencia y cos φ.</strong> La potencia sale de la previsión del suministro y se muestra como dato: el botón «Editar en Previsión» lleva a la pestaña que la posee. El cos φ sí se ajusta acá.</li>
          <li><strong>Longitud y caída máxima.</strong> La caída se muestra como dato: la fija el supuesto de enlace con los tres valores de la ITC-BT-15 §3 (0,5 %, 1 % y 1,5 %).</li>
          <li><strong>Aislamiento.</strong> PVC (70 °C) o XLPE/EPR (90 °C). Fija la temperatura máxima de servicio y, con ella, la conductividad recomendada del cálculo: 48 o 44 m/(Ω·mm²).</li>
          <li><strong>Neutro y conductor de protección.</strong> Sección del neutro y del PE que acompañan a la fase.</li>
          <li><strong>Hilo de mando.</strong> El conductor de mando para la discriminación horaria, con su sección.</li>
          <li><strong>Diámetro del tubo protector.</strong> El tubo por el que discurre la derivación; en la LGA el mínimo sale de la tabla 1 de la ITC-BT-14 y por debajo se avisa.</li>
          <li><strong>IGA de la derivación.</strong> El REBT sólo llama IGA al calibre de la derivación de una vivienda (ITC-BT-25 §1.1): en un local, en los servicios generales, en un garaje, en la recarga de vehículos o en una derivación manual ese calibre es el <strong>interruptor general</strong>, y el campo se rotula así. El calibre se elige con un desplegable de la serie normalizada de automáticos (de 6 a 1250 A), como los selectores de sección de conductor, con la opción <strong>recomendada</strong> marcada como tal: en una vivienda la recomendación es el IGA de su escalón de potencia (de 25 a 63 A) y en el resto es el calibre que sugiere Ib ≤ In ≤ Iz. Esa opción es la que se muestra mientras el campo guardado vale 0, y elegirla vuelve a guardar 0; elegir otro calibre lo declara. El campo vive en este panel, junto a la potencia prevista, y en la card de la vivienda en Cuadros: las dos pestañas escriben el mismo valor y comparten el mismo desplegable. La lista de derivaciones no lo repite; el informe impreso y la card de resumen sí lo imprimen. El IGA declarado es el In del dimensionado (Ib ≤ In ≤ Iz) y con él la potencia máxima admisible, <code>230 × IGA</code>. Si el declarado difiere del IGA del escalón de potencia, la lista de derivaciones lo avisa. El IGA no es el ICP: es el límite de diseño, no la potencia contratada.</li>
        </Bullets>
        <p>
          El criterio de cálculo es el mismo que en la LGA, con los límites de la ITC-BT-15: sección mínima de 6 mm² tanto en monofásica como en trifásica, y la protección del cuadro de mando del abonado.
        </p>
        <Shot
          id="di"
          alt="Pestaña de derivaciones individuales con la lista de suministros del edificio a la izquierda y el panel de la derivación seleccionada a la derecha con su resultado"
          caption="DI de una vivienda del ejemplo: la lista de suministros sale de la instalación y cada uno tiene su propia línea."
        />
        <Note title="La caída de la DI y la caída total no son lo mismo">
          El panel y la tarjeta muestran la caída <strong>parcial</strong> del tramo: la que produce esa derivación con su longitud, su sección y su γ. El ELEC-3 pide además la <strong>total</strong>, que suma los tramos aguas arriba (LGA → DI → circuito): en la fila de la derivación es su parcial más la LGA, y en la de cada circuito es la del circuito más la DI. Cada parcial se compara con el límite de su propia instrucción y la Guía-BT-25 admite compensar tramos, así que un total por encima de un límite parcial no es un error por sí solo: el tope es la suma de los límites. Con uno o dos suministros sin LGA no hay tramo aguas arriba y las dos cifras coinciden.
        </Note>
      </Section>
      <Section id="interiores" title="Cuadros e instalación interior">
        <p>
          La pestaña <code>Cuadros</code> tiene dos bloques. El primero muestra el cuadro de mando y protección (DGMP) de cada vivienda: el IGA, que se elige de la serie normalizada de automáticos con el de su escalón de potencia marcado como recomendado, el ICP que depende de la potencia contratada y los diferenciales que exige la ITC-BT-25. Arriba de la tabla de circuitos de este card se elige el tipo de conductor de los circuitos interiores (ITC-BT-26): <code>H07V-U</code>, <code>H07V-R</code> o <code>H07V-K</code>, con <code>H07V-K</code> por defecto. La elección se imprime en la columna «Tipo de conductor» del ELEC-3 de cada vivienda y no cambia el dimensionado; el botón de tabla del selector abre la guía BT-26, con el tipo, el producto y la norma de aplicación de cada cable y el significado de las clases 1, 2 y 5 y de las letras U, R y K. El segundo resuelve el cuadro interior de un local o de los servicios generales, que no tienen lista fija de circuitos: se cargan las cargas reales y cada una se dimensiona con la ITC-BT-19 ({interiorVoltageDropHelp()}), con la protección de la ITC-BT-22 y el diferencial de 30 mA de la ITC-BT-24. Arriba se muestran la potencia prevista del suministro y el interruptor general que le corresponde, y abajo el interruptor general que pide el conjunto de circuitos.
        </p>
        <DataTable
          head={['Elemento', 'Criterio']}
          rows={[
            ['IGA', 'Calibre de la serie normalizada de automáticos; con 0, el de la Tabla A de la ITC-BT-25 según el escalón. Potencia máxima 230 × IGA'],
            ['ICP', `Calibre de la serie normalizada de potencias de contratación por ICP (${ICP_SERIES_TEXT}), en envolvente precintable (ITC-BT-17)`],
            ['Diferenciales', '30 mA, intensidad asignada ≥ IGA, uno por cada 5 circuitos'],
            ['Sobretensiones', 'Solo cuando la ITC-BT-23 lo exige'],
          ]}
        />
        <p>
          Los datos que se cargan a mano en esta card son la potencia contratada, si lleva protección contra sobretensiones —y, al activarla, el tipo de protector (1, 2 o 3, según la ITC-BT-23)—, y el aislamiento de la instalación en kΩ —un solo valor para toda la vivienda, que se imprime en la hoja 1 del ELEC-3—. El selector «Tipo de instalación» decide qué columna de canalización se imprime: sin tubo protector (con el sistema de la DI), tubo encastrado, tubo sin encastrar o conductor enterrado con su profundidad en metros. El número de circuitos sale del grado de electrificación. Debajo, la tabla de circuitos de la ITC-BT-25 muestra el nombre, el PIA, la sección mínima, el tubo, el máximo de puntos y la potencia por toma de cada circuito del grado; con esos datos añade la potencia prevista (P/toma × puntos × fs × fu) y su intensidad de cálculo Ib (P prevista / 230 V); cuando la tabla 1 no publica fs o fu, el coeficiente que se aplica es 1. La columna «Carga simultánea (%)» es fs · fu · 100 y es la que se imprime en la hoja 1 del ELEC-3; la derivación individual va al 100 %, el coeficiente de la tabla ITC-BT-10 para una vivienda. C13 aparece si el proyecto prevé recarga de vehículos. Con electrificación elevada, cada fila lleva un check «Usar circuito»: al desticarlo, ese circuito deja de contar para los diferenciales y no aparece en el informe ni en las hojas ELEC-2 y ELEC-3. El selector de C12, en su propia fila, declara qué circuito amplía —C3, C4 o C5—: C12 hereda del circuito base que amplía la potencia por toma, la base de enchufe, el PIA, la sección y el tubo, y su rótulo pasa a nombrarlo («Adicional de C3 · Cocina y horno»), así que la tabla, el ELEC-3 y el informe dicen qué se amplió; su potencia prevista sale de esa potencia por toma y de los puntos que declares en su fila, y nunca hereda el tope de puntos, porque la tabla 1 no lo publica para el adicional. Sin declaración, C12 queda como una fila sin características propias y sin potencia. El control «C4 · configuración» permite dividir C4 en dos o tres circuitos independientes con PIA de 16 A por rama, según la nota (8) de la tabla 1: en el modo de dos se elige qué aparatos comparten C4.1, los tres puntos de C4 se reparten entre las ramas y no se añade diferencial ni se cambia el grado de electrificación. Debajo, la sección «Diferenciales · protección y agrupación» muestra el mínimo reglamentario —uno por cada cinco circuitos, también en electrificación básica— y permite declarar dispositivos adicionales con tipo AC/A/F/B, sensibilidad de 30 mA; los 300 mA sólo se admiten en un diferencial de cabecera tipo S, en serie y sin circuitos propios, porque todos los circuitos deben seguir protegidos a 30 mA; C13 recibe un diferencial propio con tipo B o tipo A + RDC-DD. La hoja 2 del ELEC-3 imprime el tipo y los circuitos de cada diferencial, mientras que el calibre y la denominación comercial quedan pendientes del instalador. El botón de tabla junto a «Tipo» abre la referencia de los tipos AC, A, F, B y S: qué forma de onda detecta cada uno, qué cargas lo exigen y la envolvente de tiempos de disparo a una, dos y cinco veces IΔn, con la fuente normativa de esos límites. Los circuitos sin asignar aparecen como chips arrastrables: soltalos sobre un diferencial para asignarlos; el selector «Añadir circuito» de cada fila hace lo mismo con teclado. Cada fila admite la longitud del circuito, medida desde el cuadro hasta el punto de utilización más alejado siguiendo el recorrido del cable (no la suma de ramas). Si las estancias tienen longitudes cargadas, el campo ofrece como sugerencia la mayor de las estancias que alimentan el circuito, con su nombre: es una pista, no un cálculo, y se aplica sólo si se elige. Con ella se calcula la caída al 3 % a la intensidad del PIA y, si la sección de tabla no alcanza, se adopta la superior; si no hay sección en la serie, la caída se marca en rojo con el máximo permitido. La celda Sección es un selector: «Calculada» es la recomendada por tabla y caída y queda siempre marcada; una sección mayor se propaga al ELEC-3 y al informe, y una menor queda en rojo con la causa —mínimo de tabla 1 o caída— sin imprimirse en el ELEC-3. Más abajo se cargan las estancias de la vivienda (salón, cocina, baños, dormitorios, pasillos, terrazas, garaje) con su superficie y longitud: la tabla 2 de la ITC-BT-25 calcula los puntos mínimos de luz y de tomas por circuito, y los circuitos que exige cada acumulado. Cada estancia declara, además de su superficie y su longitud, los puntos de luz (C1) y de tomas (C2) que tiene, con C3, C4 y C5 en la cocina y C5 en el baño —y, con electrificación elevada la estancia declara además C6 (iluminación adicional) y C7 (tomas adicionales); en básica esos dos campos no se ofrecen—: lo declarado sustituye al mínimo de la tabla 2 sólo cuando es mayor, así que el total de cada circuito es el mínimo de tabla 2 más lo declarado por encima; si el total supera el máximo de la tabla 1 —3 en C4, 6 en C5, 2 en C3— la fila del circuito avisa con el límite y la referencia de la ITC-BT-25, y la celda de la columna Puntos muestra ese desglose al pasar el mouse o al enfocar el campo. Los puntos de C1 por encima de 30 se cuentan en C6 y las tomas de C2 por encima de 20 se cuentan en C7, sus ampliaciones naturales: el circuito base se queda en su máximo y el exceso aparece en el adicional, lo que exige electrificación elevada según la ITC-BT-25 §2.3.2. Si una estancia declara menos puntos de los que exige la tabla 2 para su circuito, ese mismo aviso —con la estancia, el circuito y el mínimo exigido— aparece en los dos sitios: en el card de estancias, junto a la estancia que lo provoca y con el campo que incumple marcado como inválido para lectores de pantalla, y en la fila de ese circuito; el total no baja: donde las estancias no declaran, el número escrito a mano en la columna Puntos sigue teniendo la última palabra. Mientras una estancia declare puntos de un circuito, la celda Puntos de ese circuito deja de ser un campo editable y pasa a ser una etiqueta con la suma de las estancias, con el mismo desglose; el número escrito a mano se conserva guardado y vuelve si desaparece la última declaración por estancia de ese circuito. Cada estancia admite además un nombre opcional —«Baño en suite»— que se escribe dentro de la celda de tipo, bajo el selector, y no suma una columna: cuando hay más de una estancia del mismo tipo y ninguna lleva nombre, la app las numera sola («Baño 1», «Baño 2»), el nombre manda sobre la numeración y nombrar una estancia no renumera a las demás. Esa etiqueta es la que usan el aviso de puntos, la tabla de estancias y el informe de estancias, así que dos estancias del mismo tipo dejan de dar avisos idénticos. La superficie de la vivienda sale de la previsión de cargas (m² por vivienda) y la card avisa si la suma de estancias la supera. El IGA se elige de la serie normalizada con el del escalón de la vivienda marcado como recomendado; la potencia máxima sale de ese IGA, sea el recomendado o el declarado. El ICP es un calibre de la serie normalizada de potencias de contratación ({ICP_SERIES_TEXT}): la app calcula la intensidad que implica la potencia contratada y la redondea hacia arriba al calibre de la serie, nunca hacia abajo, porque un ICP por debajo no soportaría la potencia contratada. Si la potencia contratada supera el último calibre, la card muestra la intensidad calculada y avisa de que queda fuera de la serie normalizada, sin recortar el valor. Declarar puntos de calefacción eléctrica, aire acondicionado o secadora en la fila de su circuito no cambia el grado declarado, pero emite el aviso de la ITC-BT-25 §2.3.2, que exige electrificación elevada cuando se prevén.
        </p>
        <p>
          Los datos administrativos de cada instalación no están en esta pestaña: el número, el piso, la puerta, la superficie del local, la resistencia de tierra y el titular cuando difiere del proyecto se declaran en la card de la pestaña <code>Administrativos</code>, que se navega por vivienda con su propio selector y sus botones anterior y siguiente. Su franja muestra la identidad de la instalación —escalón de potencia, IGA de la tabla A, potencia máxima admisible y diferenciales exigidos— y no repite la potencia contratada, el ICP ni las sobretensiones, que son decisiones de diseño y siguen aquí. Cada vivienda tiene además su atajo «Ver ELEC-3», que abre la memoria completa con las dos hojas del formulario oficial G146NSIN-157-00 —la tabla de líneas con sus cabeceras agrupadas y las trece filas `A — B` a `Y — Z`, y la hoja administrativa— en castellano, con lo declarado en ese momento. La memoria se descarga en PDF, en Word (<code>.doc</code>) o en planilla de cálculo (<code>.xlsx</code>) con las mismas dos hojas y los valores completados; la planilla guarda como fórmula las celdas que son aritmética —la potencia prevista de cada fila (P/toma × puntos × fs × fu / 1000), el momento eléctrico, la caída total de cada circuito y la potencia máxima admisible—, así el cálculo se puede seguir sobre el propio libro, mientras que la sección, el calibre del PIA y las canalizaciones quedan como valor porque no se obtienen de esas cuentas. El texto en catalán del impreso oficial se conserva para las futuras descargas bilingües. Un campo vacío no se copia, se hereda del proyecto o queda pendiente.
        </p>
      </Section>
      <Section id="esquema" title="Esquema unifilar">
        <p>
          La pestaña <code>Esquema</code> dibuja el unifilar del edificio con los mismos resultados que ya
          calcularon las pestañas anteriores: no vuelve a dimensionar nada. A la izquierda está la acometida
          —la LGA con su protección y su cable—, de ella sale el embarrado general y de él cuelga una columna
          por derivación individual. Cada columna muestra el contador, la protección de la línea, el
          diferencial del cuadro del abonado y el receptor con su potencia.
        </p>
        <DataTable
          head={['Rótulo', 'Qué es']}
          rows={[
            ['In', 'Protección de la línea (Ib ≤ In ≤ Iz): en una vivienda es su IGA, el calibre declarado en la pestaña DI'],
            ['IGA', 'Calibre declarado de la derivación; con 0, el del escalón de potencia. Solo se rotula si difiere de In'],
            ['IΔn · 30 mA', 'Sensibilidad del diferencial del cuadro del abonado (ITC-BT-24)'],
            ['ΔU', 'Caída de tensión de la línea, frente al límite de su supuesto'],
            ['Conforme / Revisar', 'Si el dimensionado de esa línea cumple todos sus criterios'],
          ]}
        />
        <p>
          El color identifica el tipo de suministro —vivienda, local, servicios generales, garaje, recarga de
          vehículos o derivación manual— y la leyenda bajo la lámina lo repite. Los símbolos siguen la norma
          UNE-EN 60617. Si el proyecto todavía no tiene derivaciones, la pestaña ofrece generarlas desde la
          previsión. En el supuesto «Usuario único o dos usuarios, sin LGA» no hay LGA y la lámina lo refleja:
          de la caja general se pasa a la caja de protección y medida y al embarrado, sin inventar una línea
          que el proyecto no tiene. La
          lámina crece a lo ancho y se desplaza en horizontal, así que en un edificio con muchas viviendas hay
          que arrastrarla para ver el final.
        </p>
      </Section>
      <Section id="seccion" title="Cómo se elige la sección">
        <p>
          La sección de una línea no sale de una sola fórmula: tiene que cumplir tres cosas a la vez, y la app adopta la primera sección comercial que las cumple todas. Si ninguna las cumple, no devuelve la mayor de la tabla: avisa de qué criterio falla.
        </p>
        <DataTable
          head={['Criterio', 'De dónde sale', 'Qué significa']}
          rows={[
            ['Sección mínima', 'ITC-BT-14 §3 para la LGA; ITC-BT-15 §3 para la derivación', 'Un suelo normativo que no depende de la carga'],
            ['Caída de tensión', 'La fórmula de la pestaña, con γ y la longitud', 'Que la tensión al final de la línea quede dentro del límite del supuesto de enlace'],
            ['Intensidad admisible', 'La tabla de la propia instrucción de la línea', 'Que el conductor no se caliente por encima de lo que admite su aislamiento'],
          ]}
        />
        <p>
          La tarjeta, la memoria y el JSON muestran el momento eléctrico <code>M = P(kW) · L</code> y el <code>γ</code> con el que se calculó: son las dos columnas con las que el ELEC-3 justifica la sección. Y cuando fijas la protección en el formulario, la caída se comprueba además con la intensidad del dispositivo (<code>In</code>) y no sólo con la de la carga, que es como la Guía-BT-25 escribe el momento de un circuito (<code>M = 230 · In · L</code>) y como están hechas sus tablas de longitudes máximas. La tarjeta muestra las dos caídas y dice cuál decidió la sección; con la protección en automático, la de <code>In</code> se informa pero no cambia el resultado.
        </p>
        <SubHeading>El mínimo no depende de si hay una o tres fases</SubHeading>
        <p>
          La ITC-BT-14 dice, textualmente, que «la sección mínima será de 10 mm² en cobre o 16 mm² en aluminio», y la ITC-BT-15 que «la sección mínima será de 6 mm² para los cables polares, neutro y protección y de 1,5 mm² para el hilo de mando». Son mínimos de la línea, no del sistema: una LGA monofásica sigue necesitando 10 mm² de cobre y una derivación trifásica se conforma con 6.
        </p>
        <SubHeading>Qué tabla se lee en cada caso</SubHeading>
        <p>
          Las guías de la ITC-BT-14 y de la ITC-BT-15 no remiten sólo a la tabla general: publican sus propias intensidades para los cables que esas líneas pueden usar. La LGA se lee en la tabla A (cobre) o B (aluminio) de la ITC-BT-14, y la derivación en la tabla C si el cable es ES07Z1-K, en la tabla D si es RZ1-K unipolar y en la tabla E cuando va enterrada, que es el cable multiconductor que la instrucción pide en ese caso. Cuando la combinación no está publicada —un método distinto del B, una LGA monofásica, una sección fuera del rango— la app cae en la tabla A de la ITC-BT-19. El botón <code>Tablas</code> muestra unas y otras con el documento del que sale cada una.
        </p>
        <Note title="La conductividad recomendada sale del aislamiento">
          El anexo 2 de la Guía Técnica de Aplicación del REBT pide calcular con la conductividad de la temperatura más desfavorable, es decir, la máxima de servicio del conductor: 48 m/(Ω·mm²) para el cobre con aislamiento termoplástico (PVC, 70 °C) y 44 para el termoestable (XLPE/EPR, 90 °C). La ITC-BT-07 fija esas dos temperaturas máximas. La app propone la que corresponde al aislamiento elegido y la marca como recomendada; en la derivación individual podés cambiarla por 56 (20 °C) o por la de otra temperatura, y el panel avisa cuando el valor usado no es el recomendado. Ojo: con 56 el mismo límite de caída pide menos sección de la que el conductor soporta en servicio, y 44 sobre un cable de PVC lo haría trabajar por encima de su límite; el desarrollo del cálculo deja constancia de que la γ fue elegida a mano. La LGA va siempre a 44 porque la ITC-BT-14 sólo admite cable XLPE.
        </Note>
        <SubHeading>Neutro y conductor de protección</SubHeading>
        <p>
          En la LGA el neutro no se escribe a mano: sale de la tabla 1 de la ITC-BT-14, que lo fija en torno al 50 % de la fase con mínimos por escalón (10→10, 16→10, 25→16, 50→25, 120→70, 240→120). En la derivación individual el neutro tiene la misma sección que la fase, salvo que se justifique la ausencia de desequilibrios y armónicos. El conductor de protección, en ambos casos, sale de la tabla 2 de la ITC-BT-18: igual a la fase hasta 16 mm², 16 mm² hasta 35 mm² y la mitad de la fase por encima. La instrucción añade que, si esa mitad no cae en una sección normalizada, se toma la superior más próxima, así que una fase de 95 mm² lleva PE de 50 mm² y una de 150 mm² lleva 95 mm²: pedir 48 o 75 sería pedir un cable que no existe.
        </p>
        <Note title="Lo que la app todavía no distingue">
          El cálculo no separa cable unipolar de multiconductor fuera del caso enterrado, y no aplica la corrección por temperatura ambiente de la tabla B de la ITC-BT-19, cuya guía no está entre los documentos de referencia del proyecto. Si el proyecto necesita esa corrección, conviene comprobarla a mano antes de firmar la memoria.
        </Note>
      </Section>
      <Section id="explicacion" title="Modo cálculo y modo didáctico">
        <p>
          El conmutador <code>Cálculo</code> / <code>Didáctico</code> de la cabecera decide cuánto detalle enseña la app. En modo cálculo ves los resultados; en modo didáctico aparece además, debajo de cada bloque, el desarrollo del cálculo, y las tarjetas de la pestaña activa llevan el borde eléctrico. El botón de rayo de la cabecera elige <code>On</code>, <code>Off</code> o <code>Solo intro</code> (por defecto): <code>Solo intro</code> reproduce la intro una vez y a los 1 s la borra barriendo del inicio al final; la repite al cambiar de pestaña; con movimiento reducido muestra el contorno estático y lo cierra igual. En Cuadros el desarrollo incluye la subdivisión de C4, los diferenciales declarados con su tipo y agrupación, y las secciones elegidas por el proyecto, con la causa cuando no cumplen.
        </p>
        <p>
          Ese desarrollo tiene tres partes: la fórmula que se aplica, los valores sustituidos y el criterio que ha decidido el resultado. Sirve para justificar un número en la memoria, para revisar un cálculo ajeno o para estudiar cómo se llega a la sección que propone la app.
        </p>
        <p>
          En las líneas recorre los mismos pasos que pide el ELEC-3: el momento eléctrico, la sección por caída con su parcial y su total, la tabla de candidatas con la razón por la que cada una se descarta, los conductores con su designación y el diámetro del tubo, la protección y la caída con <code>In</code> —que es la que decide la sección cuando la protección está fijada—. En las derivaciones de vivienda añade el IGA del escalón de potencia y la potencia máxima admisible.
        </p>
        <p>
          En <strong>formas de contadores</strong> desarrolla la colocación elegida, el conjunto de medida, el supuesto de enlace que se deriva con sus caídas, las comprobaciones de la ITC-BT-16 y los requisitos del cuarto. Es el mismo texto que sale en el apartado 6.1 del PDF.
        </p>
        <Shot
          id="didactico"
          alt="Desarrollo del cálculo en modo didáctico, con la fórmula aplicada, los valores sustituidos y el criterio que decide el resultado"
          caption="Modo didáctico: el mismo cálculo, explicado paso a paso. Los números no cambian, solo el detalle."
        />
        <Note title="Se recuerda entre sesiones">
          <p>El modo se guarda en este navegador, igual que el tema: si lo dejas en didáctico, la próxima vez que abras la app seguirá en didáctico.</p>
        </Note>
      </Section>
    </>
  )
}

function GuiaCierre() {
  return (
    <>
      <Section id="apariencia" title="Tema claro y oscuro">
        <p>
          El botón de la luna y el sol de la cabecera alterna entre tema claro y oscuro. La elección se guarda en el navegador y se aplica antes de pintar la página, así que no hay destello blanco al recargar.
        </p>
        <p>
          Los dos temas usan la misma paleta de tokens y mantienen el contraste de texto y controles por encima del mínimo de las WCAG. Ningún cálculo depende del tema.
        </p>
      </Section>
      <Section id="proyectos" title="Tus proyectos">
        <p>
          La pestaña <code>Proyectos</code> reúne todos los proyectos guardados en este navegador. El panel de <strong>Proyecto activo</strong> muestra el nombre del proyecto en curso, su titular, su emplazamiento, la última modificación y el número de derivaciones; debajo, <strong>Proyectos guardados</strong> lista cada proyecto en su tarjeta. El selector <code>Ordenar por</code> ordena la lista por <strong>Más recientes</strong> o <strong>Más antiguos</strong> —según la última modificación— o alfabéticamente en <strong>A–Z</strong>, y recuerda la elección en este navegador.
        </p>
        <p>
          La primera vez que abres la app con la base local disponible, el diálogo <strong>¿Cargar proyectos de ejemplo?</strong> ofrece <strong>Cargar 4 proyectos de ejemplo</strong> —vivienda unifamiliar aislada, «Edificio Colón 24 · 11 viviendas» activo, comunidad con garaje e IRVE y nave sin viviendas— o <strong>Empezar vacío</strong>, que crea «Proyecto 1» en blanco. La elección se guarda en la base y se hace una sola vez; los proyectos vacíos no se rellenan solos con el ejemplo. <code>Cargar ejemplo</code>, al pie de la pestaña, sigue cargando el edificio de ejemplo en el proyecto activo cuando lo necesites.
        </p>
        <p>
          El panel del activo tiene las acciones de la base de datos. <code>Nuevo proyecto</code> crea uno nuevo vacío y lo deja activo. <code>Guardar ahora</code> fuerza el guardado sin esperar al autoguardado. <code>Descargar copia (.db)</code> descarga la base SQLite completa con todos los proyectos, y <code>Exportar JSON</code> descarga el proyecto activo en el formato de datos de siempre.
        </p>
        <p>
          Cada tarjeta de <strong>Proyectos guardados</strong> tiene <code>Abrir</code>, <code>Renombrar</code>, <code>Duplicar</code> y <code>Eliminar</code>. <code>Abrir</code> cambia el proyecto activo y la calculadora carga sus entradas y su membrete; también se abre haciendo clic en cualquier punto de la tarjeta o pulsando Enter sobre su nombre, salvo que la tarjeta ya esté activa o la vista sea de solo lectura. <code>Renombrar</code> edita el nombre en la misma tarjeta y <code>Duplicar</code> crea una copia con el sufijo «(copia)». <code>Eliminar</code> pide confirmación en la propia tarjeta —<code>Eliminar proyecto</code> o <code>Cancelar</code>— y nunca vacía las entradas del proyecto activo: solo quita el proyecto de la lista. Si borras el último que queda, la app crea un proyecto nuevo vacío.
        </p>
        <p>
          Al pie de la pestaña está la sección <strong>Proyecto y salidas</strong>, donde viven ahora los botones que antes estaban en el panel lateral: <code>Cargar proyecto… (.db o .json)</code>, <code>Descargar datos</code>, <code>Cargar ejemplo</code>, <code>Cargar proyectos de ejemplo</code> y <code>Limpiar</code>. Con el enlace «Descargar ejemplos (.db)» se descarga una copia de los cuatro proyectos de ejemplo en un <code>.db</code> que se puede cargar en otra máquina con «Cargar proyecto». <code>Cargar proyecto…</code> acepta un <code>.json</code> exportado o una copia <code>.db</code>: el JSON reemplaza el contenido del proyecto activo y el <code>.db</code> reemplaza la base completa, conservando la anterior como respaldo de un nivel. Un archivo <code>.db</code> inválido, dañado o de una versión más nueva se rechaza sin tocar los proyectos actuales, y el motivo queda a la vista bajo los botones.
        </p>
        <p>
          El guardado es automático: los cambios se escriben en la base SQLite local (IndexedDB) unos 500 ms después del último cambio, y se fuerzan al cerrar o cambiar de pestaña y con <code>Guardar ahora</code>. Mientras tanto, el proyecto activo se copia también en <code>localStorage</code> como espejo síncrono, para que un cierre inesperado de la pestaña no pierda el último cambio. Todo queda en este navegador: no hay servidor ni cuenta, y nada se sube a ninguna parte.
        </p>
        <p>
          Si abres la app en otra pestaña, la primera conserva el control de escritura y la segunda arranca en <strong>solo lectura</strong> con el aviso «El proyecto está abierto en otra pestaña». Sus cambios no se guardan hasta que pulsas <code>Tomar control</code>, que le pide a la pestaña dueña que suelte el bloqueo y pasa la escritura a la nueva. Si el navegador no ofrece Web Locks, la app avisa y deja ambas pestañas escribir a la vez: gana la última escritura.
        </p>
      </Section>
      <Section id="exportar" title="Exportar la memoria">
        <p>
          En la pestaña <code>Proyectos</code>, <code>Descargar datos</code> abre las cuatro salidas. Todas llevan los mismos números que ves en pantalla; cambia el formato, no el contenido.
        </p>
        <DataTable
          head={['Formato', 'Para qué sirve']}
          rows={[
            ['PDF', 'Documento paginado —proyecto o memoria técnica de diseño, según el veredicto de requisitos—: previsión P1 a P5, parámetros y desarrollo de las líneas. Incluye el membrete si rellenaste los datos del proyecto.'],
            ['JSON', 'Datos crudos del proyecto y de los cálculos. Se puede volver a cargar con Cargar proyecto.'],
            ['Markdown', 'Texto estructurado con tablas, para pegar en un issue, un README o el repositorio del proyecto.'],
            ['Texto simple', 'Notas de obra sin formato, para abrir en cualquier editor.'],
          ]}
        />
        <p>
          <code>Cargar proyecto… (.db o .json)</code>, en la pestaña <code>Proyectos</code>, abre el selector de archivos. Un JSON restaura los datos del proyecto activo —la previsión, la LGA, la DI, las derivaciones y los parámetros de cálculo guardados en el archivo—, así que vuelve a calcular los mismos números que al exportarlo; una copia <code>.db</code> reemplaza la base completa con todos los proyectos que contiene. En los dos casos se reemplaza lo que hubiera y no hay deshacer, así que descarga antes una copia. Si el archivo no es válido no se carga nada y el motivo aparece bajo el botón; un <code>.db</code> de una versión más nueva también se rechaza. Un JSON anterior a los parámetros no los trae y conserva los de este navegador.
        </p>
        <p>
          El membrete del PDF se configura en <code>Administración → Empresa instaladora</code>: nombre de la empresa, logo y datos del proyecto. Para vaciar los datos del proyecto activo, usa <code>Limpiar</code> en la pestaña <code>Proyectos</code>.
        </p>
      </Section>
      <Section id="datos" title="Dónde se guardan los datos">
        <p>
          Todo se guarda en tu navegador: no hay servidor, no hay cuenta y nada de lo que escribes se sube a ninguna parte.
        </p>
        <Bullets>
          <li><strong>Proyectos.</strong> En una base SQLite local (sql.js) persistida en IndexedDB (<code>electrocalc-projects</code>), con una fila por proyecto y sus entradas, membrete e instantánea de documentación. El autoguardado escribe ~500 ms después del último cambio. La elección de ejemplos del primer arranque se guarda en <code>app_meta.examples_offered</code>, así que viaja con la base.</li>
          <li><strong>Espejo del proyecto activo.</strong> En <code>localStorage</code>, en las claves <code>electrocalc-inputs:v1</code>, <code>electrocalc-project-info</code> y <code>electrocalc-documentation-snapshot:v1</code>, a la vez que en la base; sirve para recuperar el último cambio si la pestaña se cierra de golpe. Si IndexedDB no está disponible, estas claves pasan a ser el almacenamiento principal.</li>
          <li><strong>Preferencias.</strong> El tema en <code>electrocalc-theme</code>, el modo en <code>electrocalc-explanation-mode</code>, la electricidad de las tarjetas en <code>electrocalc-electric-border-mode</code>, los parámetros de cálculo y el orden de las pestañas.</li>
        </Bullets>
        <p>
          La consecuencia práctica es que los proyectos viven en ese navegador y en ese perfil: si cambias de equipo o borras los datos del navegador, se van con ellos. Para conservarlos o llevarlos a otro equipo, descarga una copia <code>.db</code> (todos los proyectos) o el JSON o el PDF del activo.
        </p>
      </Section>
      <Section id="limites" title="Límites y criterios de uso">
        <p>
          Preferimos decirlo antes de que te lo encuentres: hay dos cosas que la app no corrige y conviene tener presentes al firmar un cálculo.
        </p>
        <SubHeading>Corrección por temperatura</SubHeading>
        <p>
          Las intensidades admisibles de la tabla A suponen 40 °C de temperatura ambiente y las de la tabla D suponen un terreno a 25 °C, con 1,5 K·m/W de resistividad térmica y 70 cm de profundidad. La UNE 20460-5-523 corrige esos valores con las tablas A.52-14 (aire) y A.52-16 (suelo), que la Guía-BT-19 no reproduce; por eso la app no las aplica. En un tendido a más temperatura de la supuesta, la intensidad real es menor que la de tabla y la sección hay que corregirla a mano.
        </p>
        <SubHeading>Aluminio enterrado</SubHeading>
        <p>
          La tabla A es solo de cobre. El aluminio aparece únicamente en la tabla D, para conductores enterrados bajo tubo con aislamiento XLPE.
        </p>
        <SubHeading>Lo que queda fuera del alcance</SubHeading>
        <Bullets>
          <li>Cortocircuito y poder de corte de las protecciones.</li>
          <li>Selectividad entre la protección general y las de cada derivación.</li>
          <li>El dimensionado del sistema de puesta a tierra: la app imprime la resistencia declarada en la hoja 2 del ELEC-3, pero no calcula el electrodo ni la resistividad del terreno.</li>
          <li>Cualquier comprobación que dependa de la empresa distribuidora: la app calcula, no tramita.</li>
        </Bullets>
        <Note title="Diferenciales: qué sí calcula la app">
          <p>El cuadro de la vivienda calcula cuántos diferenciales exige la ITC-BT-25 §2.1 —uno por cada cinco circuitos instalados, sin contar las ramas de C4 subdividido— y permite declarar cada dispositivo con su tipo de onda (AC, A, F o B), su sensibilidad, su carácter selectivo y el RDC-DD cuando el circuito C13 lo exige, además de asignarle los circuitos que protege. El ELEC-2 y la hoja 1 del ELEC-3 se arman con esos datos. Lo que queda fuera es el poder de corte y la selectividad entre protecciones, que están en la lista de arriba.</p>
        </Note>
        <Note title="El resultado es una propuesta">
          <p>Los números son un punto de partida técnicamente fundado, no un proyecto. La validación final es del técnico competente que firma la memoria y, en su caso, de la empresa distribuidora.</p>
        </Note>
      </Section>
      <Section id="fuentes" title="Normativa y fuentes">
        <p>Las reglas que aplica la app salen de estos textos:</p>
        <Bullets>
          <li><a href={BOE_REBT} target="_blank" rel="noopener noreferrer" className={LINK}>RD 842/2002 · Reglamento Electrotécnico de Baja Tensión<span className="sr-only"> (se abre en una pestaña nueva)</span></a>, con sus instrucciones técnicas complementarias ITC-BT-04 (documentación exigible: proyecto o memoria técnica de diseño), ITC-BT-10 (previsión de cargas), ITC-BT-14 (LGA), ITC-BT-15 (derivaciones individuales), ITC-BT-16 (centralización de contadores), ITC-BT-19 (intensidades admisibles) y ITC-BT-47 (motores).</li>
          <li><a href={BOE_ITC_BT_52} target="_blank" rel="noopener noreferrer" className={LINK}>RD 1053/2014<span className="sr-only"> (se abre en una pestaña nueva)</span></a>, cuya disposición final 4.ª añadió al REBT la infraestructura para la recarga del vehículo eléctrico (ITC-BT-52) y el apartado 5 de la ITC-BT-10, que es el que fija el 10 % de las plazas como previsión mínima.</li>
          <li><a href={GUIA_BT_52} target="_blank" rel="noopener noreferrer" className={LINK}>Guía-BT-52, Anexo 2<span className="sr-only"> (se abre en una pestaña nueva)</span></a>, guía de aplicación que reproduce el 10 % de las plazas construidas de la ITC-BT-10 §5.2.</li>
          <li>Guía-BT-19 del Ministerio de Industria, Turismo y Comercio (febrero de 2009, revisión 2), que reproduce las tablas de la UNE 20460-5-523:2004 que la instrucción aplica.</li>
        </Bullets>
        <p className="pt-2 text-sm text-ink-faint">
          ¿Falta algo en esta guía o hay un número que no cuadra? Es el momento de decirlo: la guía se versiona con la app y las capturas se regeneran desde la aplicación real con <code>scripts/capture-help-shots.mjs</code>.
        </p>
      </Section>
    </>
  )
}


export function HelpDoc() {
  return (
    <>
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-paper focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink focus:shadow-lg">Saltar al contenido</a>
      <SiteHeader>
        <Link href="/" className="group inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-semibold text-ink transition-colors hover:border-brand-mark hover:text-brand">
          <ArrowLeft aria-hidden="true" className="size-4 transition-transform motion-safe:group-hover:-translate-x-0.5" />
          Volver a la calculadora
        </Link>
      </SiteHeader>

      <main id="contenido" className="min-h-screen bg-surface-page text-ink">
        <div className="mx-auto max-w-6xl px-5 py-10 lg:px-8 lg:py-14">
          <div className="max-w-3xl">
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.22em] text-brand">Guía de uso</p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Cómo usar Electro-cálculos</h1>
            <p className="mt-4 text-base leading-7 text-ink-subtle">
              Esta guía recorre la app de principio a fin: qué calcula, cómo se rellena cada bloque de la previsión de cargas, cómo se dimensionan la LGA y las derivaciones, cómo se declaran los cuadros interiores, cómo se lee el esquema unifilar y cómo se genera la memoria ELEC-3.
            </p>
            <p className="mt-3 text-sm leading-6 text-ink-faint">
              Todas las imágenes son capturas de la propia aplicación, tomadas del edificio de ejemplo. Nada de lo que ves está dibujado a mano.
            </p>
          </div>

          <details className="help-toc mt-8 rounded-card border border-line bg-paper p-4 lg:hidden">
            <summary className="cursor-pointer text-sm font-semibold text-ink">Índice de la guía</summary>
            <nav aria-label="Índice de la guía" className="mt-4"><Toc /></nav>
          </details>

          <div className="mt-10 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start lg:gap-12">
            <nav aria-label="Índice de la guía" className="sticky top-8 hidden lg:block">
              <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">En esta guía</p>
              <Toc />
            </nav>

            <div className="max-w-3xl space-y-12">
              <GuiaPrevision />
              <GuiaLineas />
              <GuiaCierre />
            </div>
          </div>

          <div className="mt-14 border-t border-line pt-6">
            <Link href="/" className={`group inline-flex items-center gap-2 ${LINK}`}><ArrowLeft aria-hidden="true" className="size-4 transition-transform motion-safe:group-hover:-translate-x-0.5" />Volver a la calculadora</Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
