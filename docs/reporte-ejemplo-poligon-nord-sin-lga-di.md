# Reporte · ejemplo «Nave industrial Polígon Nord» no genera LGA ni DI

Investigación del 2026-12 sobre el ejemplo `nave-industrial-poligon-nord`
(6 naves industriales + 1 local comercial, ninguna vivienda), que al abrirse
no muestra las pestañas LGA ni DI.

> Versión reescrita: la primera versión de este reporte atribuía la ausencia de
> LGA/DI al `installationType: 'single-user'` del payload. Eso es un estado
> secundario real, pero **no** es lo que oculta las pestañas. La causa raíz es la
> visibilidad de pestañas condicionada al número de viviendas (ver §2).
>
> **Actualización (2026-12-21):** el criterio ya se cambió a **suministros**
> (`countSupplies`: viviendas + locales + servicios generales + IRVE). Ahora `di`
> aparece con ≥ 1 suministro y `lga` con más de 2. El ejemplo abre con las
> pestañas LGA y DI. Ver §9.
>
> **Actualización (2026-12-22):** con **dos suministros** el escenario pasó a
> usuario único (sin LGA, DI al 1,5 %) y el centro de medida se normaliza a
> individual con caja de protección y medida. Ver §10.

## 1. Síntoma

Al cargar el ejemplo, la barra de pestañas muestra únicamente
`Proyectos · Previsión de cargas · Datos administrativos · Resumen`. No hay
pestaña LGA ni pestaña DI, y en el rail lateral las tarjetas de LGA y de
esquema muestran «—» en lugar de sección, caída y protección.

## 2. Causa raíz: la visibilidad de pestañas depende de las viviendas

`computeVisibleTabs` decide qué pestañas existen a partir de `homes`, y `homes`
cuenta **viviendas**, no locales ni naves:

| Paso | Archivo:línea | Qué pasa |
| --- | --- | --- |
| 1 | `lib/project-examples.ts:83-102` | `NAVE_INDUSTRIAL_PAYLOAD` declara `housing: []` (línea 84) y 7 filas en `locals` (6 naves `Industria` + 1 `Comercial/oficina`) |
| 2 | `lib/load-forecast.ts:87` | `homes = housing.reduce((sum, row) => sum + Math.max(0, row.homes), 0)` → `homes = 0` |
| 3 | `components/load-calculator.tsx:1074-1078` | `computeVisibleTabs({ homes: result.homes, hasDerivations: derivations.length > 0, cuadrosStarted: cuadrosHasEdits(derivations) })` |
| 4 | `lib/tab-visibility.ts:46-47` | `lga: homes > 2` y `di: homes >= 1` → con `homes = 0`, ninguna de las dos |
| 5 | `tests/tab-visibility.test.mjs:18` | El comportamiento está pinneado: con `homes: 0` las pestañas son `['proyectos', 'cargas', 'administrativos', 'resumen']` |

Consecuencia: un proyecto sin viviendas nunca puede mostrar LGA ni DI, sea
cual sea la colocación de los contadores o el tipo de instalación.

Las reglas son pedido verbatim del usuario y están documentadas en la cabecera
de `lib/tab-visibility.ts`: «al agregar una vivienda surga la tab de DI» y
«al agregar mas de 2 viviendas surja LGA». Están pensadas para edificios
residenciales; un ejemplo industrial puro cae fuera de ese modelo.

## 3. Por qué no se puede resolver desde la interfaz

La card de centralización de contadores —el único lugar donde se cambia la
«Forma de colocación»— se renderiza **dentro** de la pestaña LGA
(`components/lga-tab.tsx:37`). Como esa pestaña está oculta, la card es
inalcanzable y el usuario no tiene forma de pasar la medida a concentrada.
El flag `allowIndividual={result.homes <= 1}` (`components/load-calculator.tsx:1330`)
solo filtra las opciones del desplegable dentro de esa card
(`components/meter-center-card.tsx:109`); no altera la visibilidad.

## 4. Las derivaciones de los locales sí existen, pero no se llegan a calcular

`buildDerivations` genera una DI por local con potencia
(`lib/project-model.ts:307-317`, `kind: 'local'`, trifásica si el tipo es
`Industria`). El problema es el disparo: `regenerateDiDerivations` corre al
entrar en la pestaña DI (`components/load-calculator.tsx:658`), y esa pestaña
no se puede abrir con `homes = 0`.

## 5. Estado secundario: el payload es «único usuario»

Con independencia de las pestañas, el ejemplo arrastra un supuesto
inconsistente con sus 7 puntos de suministro:

| Archivo:línea | Qué pasa |
| --- | --- |
| `lib/project-examples.ts:101` | `installationType: 'single-user'` |
| `lib/meter-center.ts:202-203` | Sin `meterCenter` guardado se siembra `placement: 'individual'`, `assembly: 'cpm'` |
| `lib/meter-center.ts:177-179` | `installationTypeFor` devuelve `'single-user'` con colocación individual |
| `lib/meter-center.ts:188-198` | `normalizeMeterCenterForDwellings` solo promueve a concentración con **más de una vivienda**; los locales no disparan nada |
| `components/load-calculator.tsx:452-453` | `installationType = result.homes === 1 ? 'single-user' : installationTypeFor(effectiveMeterCenter)` |
| `components/rail-result.tsx:212, 319` | Las tarjetas de LGA y de esquema muestran «—» en `single-user` |
| `components/load-calculator.tsx:611` | El ELEC-3 de cada vivienda se arma con `lga: null` |
| `lib/normative-tables.ts:480`, `lib/calculator-storage.ts:429` | `single-user` = «Único usuario sin LGA» (`lga: null`, `di: 1.5 %`) |

Normativamente es coherente: en REBT, ITC-BT-14 (LGA) e ITC-BT-15 (DI) aplican
a instalaciones con concentración de medidas. Un usuario único no tiene LGA ni
derivaciones individuales. El desajuste está en los **datos del ejemplo**: 7
locales distintos implican concentración (`centralized` o `partial`), no
`single-user`. Corregir este campo alinea límites de caída y etiquetas, pero
**no** hace aparecer las pestañas (ver §2).

## 6. Aclaración sobre `lga: null`

`calculateProject` siempre calcula la LGA y la devuelve
(`lib/project-model.ts:387-399`); el flag `hasLga` solo condiciona el aviso de
selectividad del resumen (`lib/project-model.ts:497`). Los únicos `lga: null`
del código son el ELEC-3 (`components/load-calculator.tsx:611`) y el autosave
cuando `lineTouched` es false (`components/load-calculator.tsx:886`). El JSON
exportado lleva `project.lga` con su resultado (`components/load-calculator.tsx:1047`).

## 7. Opciones

Ninguna es un fix de cálculo: todas son decisiones de producto.

| Opción | Qué implica | Coste |
| --- | --- | --- |
| **A · Documentar** | El ejemplo es una instalación industrial de usuario único sin LGA ni DI, y con 0 viviendas esas pestañas no existen por diseño | Solo este reporte / ayuda |
| **B · Abrir la visibilidad** | Condicionar `di` y `lga` también a locales/garajes (p. ej. `di: homes >= 1 \|\| locals.length > 0`) | Contradice las reglas verbatim de la cabecera de `lib/tab-visibility.ts`; hay que actualizar `tests/tab-visibility.test.mjs` y `tests/administrative-panel.test.mjs`; además corregir `installationType` del payload |
| **C · Cambiar el ejemplo** | Agregar viviendas al ejemplo para que las pestañas aparezcan | Contradice el propósito del ejemplo (naves industriales) y lo vuelve redundante con los otros tres |

Si se elige **B**, el cambio mínimo en datos es
`installationType: 'centralized'` en `NAVE_INDUSTRIAL_PAYLOAD`
(`lib/project-examples.ts:101`): como el payload no trae `meterCenter`, al
cargarse se siembra a partir del tipo (`components/load-calculator.tsx:750`) y
el centro de medida arranca concentrado, coherente con los 7 locales.

## 8. Evidencia consultada

- `lib/project-examples.ts` · `NAVE_INDUSTRIAL_PAYLOAD` y entrada `nave-industrial-poligon-nord`
- `lib/tab-visibility.ts` · `computeVisibleTabs`, `TAB_ORDER` y reglas verbatim de cabecera
- `lib/load-forecast.ts` · cálculo de `homes`
- `components/load-calculator.tsx` · `visibleTabs`, `installationType`, `regenerateDiDerivations`, autosave y export
- `lib/project-model.ts` · `buildDerivations` (locales) y `calculateProject`
- `lib/meter-center.ts` · `installationTypeFor`, `normalizeMeterCenterForDwellings`, `meterCenterFromInstallationType`
- `components/lga-tab.tsx`, `components/meter-center-card.tsx`, `components/rail-result.tsx` · render y ocultamiento
- `lib/normative-tables.ts`, `lib/calculator-storage.ts` · supuesto «Único usuario sin LGA»
- `tests/tab-visibility.test.mjs`, `tests/administrative-panel.test.mjs` · pines de visibilidad

## 9. Cambio implementado (2026-12-21)

Decisión del usuario: contar **suministros**, no viviendas. El campo «Número de
contadores» sigue en la card de la pestaña LGA, y la visibilidad no depende de
ese campo: si depended de él, declarar «1 contador» escondería la pestaña que
contiene el campo.

| Archivo | Qué cambió |
| --- | --- |
| `lib/meter-center.ts` | Nuevo `countSupplies` (conteo crudo: viviendas + locales + servicios generales + IRVE, puede dar 0). `suggestMeterCount` lo reutiliza y conserva su mínimo de 1 |
| `lib/tab-visibility.ts` | `TabProjectState.homes` → `supplies`; `lga: supplies > 2`, `di: supplies >= 1` |
| `components/load-calculator.tsx` | `supplyInputs` + `supplies` + `suggestedMeters`; `computeVisibleTabs({ supplies, … })`; el escenario sale de `installationTypeFor(effectiveMeterCenter)`, salvo con un único suministro (`supplies === 1`), que sigue siendo usuario único |
| `tests/tab-visibility.test.mjs`, `tests/meter-center.test.mjs`, `tests/installation-config.test.mjs`, `tests/administrative-panel.test.mjs` | Tests del criterio nuevo y de que el comportamiento anterior se mantiene |

Consecuencias:

- El ejemplo «Nave industrial Polígon Nord» (7 locales + IRVE) abre con LGA y DI.
  El payload sigue declarando `installationType: 'single-user'`, así que la
  pestaña LGA muestra el aviso de usuario único hasta que se cambie la forma de
  colocación en la card; con 8 contadores la card avisa de que la colocación
  individual no corresponde (ITC-BT-13).
- Un proyecto de 1 vivienda + varios locales ya no queda forzado a usuario único.
- Una vivienda sola sigue siendo unifamiliar: con un único suministro el escenario
  es usuario único (sin LGA y con 1,5 % en la DI). El atajo viejo, que miraba
  `result.homes === 1`, se reemplazó por `supplies === 1`.
- Un proyecto con 2 viviendas **más** servicios generales o IRVE ahora muestra
  LGA: antes `homes = 2` no la abría, aunque haya cuatro o más contadores.
- Sin cambios: el motor de líneas, `buildDerivations`, `calculateProject`,
  `normalizeMeterCenterForDwellings` y los límites de caída por escenario.

Pendientes que dejó la verificación y que no entran en este cambio:

- `allowIndividual={result.homes <= 1}` (`components/load-calculator.tsx`): con
  1 vivienda + 3 locales la card sigue ofreciendo la colocación individual, que
  dejaría el escenario en usuario único con cuatro suministros.
- Con 1 o 2 suministros la pestaña LGA está oculta y, con ella, la card de
  centralización: la forma de colocación no se puede cambiar. Con 2 suministros y
  colocación concentrada el proyecto calcula LGA sin que haya pestaña para verla.
- `odd/tasks/card-contadores-fuera-de-lga.md` y `components/help-doc.tsx` siguen
  describiendo el criterio por viviendas.

## 10. Dos suministros como usuario único (2026-12-22)

Decisión del usuario tras consultar el texto consolidado del RD 842/2002
(BOE-A-2002-18099): con dos suministros alimentados desde el mismo lugar el
escenario es **usuario único**: sin LGA y con la DI al 1,5 %.

Base normativa: ITC-BT-12 §2.2.1 («El esquema 2.1 puede generalizarse para dos
usuarios alimentados desde el mismo lugar») e ITC-BT-13 §2 (caja de protección y
medida «para el caso de suministros para un único usuario o dos usuarios
alimentados desde el mismo lugar… al no existir línea general de alimentación»).
Salvedad registrada en el código: ITC-BT-15 §3 reserva el 1,5 % para «derivaciones
individuales en suministros para un único usuario en que no existe línea general
de alimentación»; aplicarlo a dos suministros es decisión del usuario.

| Archivo | Qué cambió |
| --- | --- |
| `lib/meter-center.ts` | `normalizeMeterCenterForDwellings` se reemplazó por `normalizeMeterCenterForSupplies(center, supplies)`: con ≤ 2 suministros fuerza colocación individual y caja de protección y medida; con más de dos promociona la individual a concentrada, como antes |
| `components/load-calculator.tsx` | Escenario `supplies <= 2 ? 'single-user' : installationTypeFor(effectiveMeterCenter)`; el efecto de normalización solo observa `[supplies]` y el centro guardado se normaliza en cada punto que lo reemplaza (`seedExampleProject`, `applyProject` y la hidratación de respaldo de localStorage con `normalizeMeterCenterForLoadedProject`, y `clear` con `normalizeMeterCenterForSupplies`) de `lib/meter-center.ts`; `allowIndividual={supplies <= 2}` |

Consecuencias:

- Dos viviendas (o dos suministros cualesquiera) ya no calculan LGA: sin LGA y DI
  al 1,5 %. Se cierra el hueco de §9: con 2 suministros la pestaña LGA oculta y el
  escenario sin LGA ahora coinciden.
- Un proyecto guardado con el centro concentrado y 1 o 2 suministros se reescribe
  a individual + CPM en el punto que lo carga: el efecto de normalización ya solo
  observa `[supplies]` y no vuelve a correr al cambiar el centro guardado.
- La etiqueta se renombró a «Usuario único o dos usuarios, sin LGA» y un botón de
  información muestra la fuente del REBT: el texto breve en modo Cálculo y las
  citas completas en modo Didáctico.
- Pendientes que siguen: `odd/tasks/card-contadores-fuera-de-lga.md` y
  `components/help-doc.tsx` describen el criterio por viviendas.
