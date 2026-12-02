# DI · el calibre de la derivación se llama IGA y se comparte con Cuadros

Feature: renombrar el calibre de la derivación individual a IGA y hacer que el valor sea uno
solo entre la pestaña DI y la pestaña Cuadros, por derivación.

## Specs

S1. El calibre **no aparece** en la card «Derivaciones del proyecto»: esa tabla no lleva columna de
calibre. Se edita sólo en la card individual de la derivación, en el bloque «Cables», inmediatamente
junto a la potencia prevista, y se rotula por clase: «IGA» en vivienda, «Interruptor general» en
local, servicios generales, garaje, IRVE y manual. El informe impreso conserva la columna.

S2. El IGA es editable **por derivación** y desde **las dos pestañas**: la tabla de DI y la card
de la vivienda en Cuadros escriben el mismo valor guardado.

S3. Cambiar el IGA en una pestaña actualiza la otra en el mismo render, sin recargar el proyecto
ni regenerar las derivaciones.

S4. El calibre se elige con un **select de la serie normalizada** de automáticos (`PROTECTION_SERIES`,
de 6 a 1250 A), igual que los selectores de sección de conductor: la opción **recomendada** aparece
marcada como tal y es la que se muestra cuando el campo guardado vale 0. Elegir esa misma opción
guarda 0; elegir otra guarda ese calibre. En una vivienda la recomendación es el IGA de su escalón
de potencia y en el resto es el calibre que sugiere `Ib ≤ In ≤ Iz`. El campo no muestra «0 =
automática»: muestra el valor recomendado.

S5. El IGA declarado es el `In` del dimensionado: la sección cumple `Ib ≤ In ≤ Iz` y la caída se
calcula con `In`. El motor de cálculo no cambia.

S6. Si el IGA declarado difiere del IGA del escalón de potencia de la vivienda, se emite un aviso
que nombra la vivienda, el IGA declarado y el del escalón.

S7. ELEC-3, PDF, card de resumen y esquema unifilar imprimen el **IGA efectivo**: el declarado si
existe, el del escalón si el campo vale 0.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1-S7 | inline · tests primero (RED) | — |
| T2 | S5, S6 | inline · `lib/housing-supply.mjs`, `lib/project-model.mjs` | — |
| T3 | S1, S4 | inline · `components/load-calculator.tsx`, `components/line-modules.tsx` | — |
| T4 | S2, S3 | inline · `components/interior-panel.tsx`, `components/load-calculator.tsx` | — |
| T5 | S7 | inline · `lib/elec3-dwelling.mjs`, informes y unifilar | — |
| T6 | todos | inline · `components/help-doc.tsx`, suite completa | — |
| T7 | S1 (reescrita por L7) | inline · `lib/project-model.mjs`, `components/*`, tests | — |
| T8 | S1 (reescrita por L8) | inline · `components/load-calculator.tsx`, `components/line-modules.tsx`, tests | — |
| T9 | S4 (reescrita por L9) | inline · `components/line-modules.tsx`, `components/interior-panel.tsx`, `components/load-calculator.tsx`, tests | — |

Un solo commit, como se pidió.

## Log

L1 (pedido original, literal): «ok, entonces en vez de llamarlo proteccion , llamemoslo IGA, y si lo cambio en di o cuadros que se actualicen»

L2 (decisiones del usuario, literales): «IGA en todas las DI» · «IGA editable con aviso si difiere» · «Uno por derivación» · «Todo junto en un commit»

L3 (evidencia, hallazgo del explorador): en Cuadros el IGA no es editable hoy: `interior-panel.tsx:517`
lo pinta de sólo lectura y sale de `housingIgaA` = `igaForHousingPower(powerW)` (`lib/housing-supply.mjs:22`).
El campo canónico de almacenamiento ya existe — `derivation.protectionA`, persistido, validado y en
`USER_EDITED_DERIVATION_FIELDS` — así que no hace falta migrar el snapshot.

L4 (decisión técnica): el IGA efectivo se resuelve con un helper único en `lib/housing-supply.mjs`
para que los consumidores documento (ELEC-3, PDF, unifilar) no repitan la regla `0 = escalón`.

L5 (evidencia de cierre, 2026-12-01): implementado en un solo commit de trabajo (sin commitear).
- Helper `igaForDerivation(derivation)` en `lib/housing-supply.mjs`: declarado > 0 finito, si no escalón,
  si no `null`. Un solo valor guardado: `derivation.protectionA`; `housingIgaA` sigue siendo la
  referencia del escalón y no se sobrescribe.
- `DI_IGA_MISMATCH` reescrito: «El IGA declarado de <vivienda> (<x> A) no coincide con el escalón de
  potencia (<y> A).» Mismas tres guardas (0 automático, sin escalón, coincidente, no-vivienda).
- Rótulos: tabla de DI `Protección` → `IGA` (aria-label `IGA · <vivienda>`), campo de la DI
  `IGA · 0 = automática`; la LGA conserva `Protección de la línea (In)`.
- Cuadros: la celda IGA es un `<Input type="number" min="0">` con `aria-label` y aviso
  `0 = automático`, escrito con `onChangeIga` → `updateDerivation(id, { protectionA })`; la tabla de DI
  escribe el mismo campo, así que las dos pestañas quedan en sincronía por el estado normal de React.
- Documentos: ELEC-3 (hoja 2 y evaluación), unifilar (`differentialsFor`/`differentialDevicesFor` y la
  lámina), resumen, PDF páginas 9 y 10 y el rail de Cuadros leen el IGA efectivo. La fila
  `IGA · potencia máxima` del rail sigue documentando el escalón de potencia.
- Copia: la frase del rail sobre que el IGA no era el In se reescribió (ahora el IGA declarado es el In
  del dimensionado, `Ib ≤ In ≤ Iz`) y la guía dejó de separar el In de la DI de su IGA.
- Tests: nuevo `tests/iga-derivation.test.mjs` (9 casos: helper, S5 del motor, ELEC-3, unifilar,
  documentos y el cableado de las dos pestañas). Re-pin de `di-card-columns` (columna `IGA`),
  `project-model` (redacción del aviso), `interior-administrative` (evaluación con el helper) y
  `lga-di-wiring` (frase verdadera del rail).
- Verificación: `node --test tests/iga-derivation.test.mjs` 9/9 · `pnpm typecheck` sin errores ·
  `pnpm test` 878/878. RED observado antes de implementar: el helper no existía (import roto), y
  fallaban la columna de la card, el aviso del proyecto, la evaluación de la card administrativa, la
  frase del rail y la guía.

L6 (pedido del usuario, literal): «el iga en locales como lo llaman en el reglamento?»

L7 (decisión del usuario, literal): «Rótulo condicional por clase». Motivo: el REBT sólo usa «IGA»
para viviendas (ITC-BT-25 §1.1); en locales la ITC-BT-19/22 y la ITC-BT-28 hablan de «interruptor
general» de corte omnipolar, y la ITC-BT-15 protege la DI de un local con el «dispositivo de
protección de la instalación receptora». L7 reescribe **S1**; S2-S7 no cambian. T7 es la tarea.

L8 (pedido del usuario, literal): «estuve viendo y no me gusta iga en el card de derivaciones del
proyecto, quitalo de ahi , dejalo en el card de derivacion individual, junto a potencia prevista».
Reescribe S1: la columna de calibre sale de la tabla de DI y el campo se mueve al bloque «Cables»,
en la primera fila junto a la potencia prevista. S2-S7 no cambian; el PDF mantiene su columna.
Tarea: T8.

L9 (evidencia de cierre de T8): la tabla «Derivaciones del proyecto» perdió su columna de calibre
—encabezado `diDeviceColumnLabel` y el input por fila— y queda con siete columnas, en el mismo
orden. El campo `di-protection` pasó a la primera fila del bloque «Cables» de la card de la
derivación, inmediatamente después de la potencia prevista (o del campo que la lee de la previsión)
y antes del factor de potencia; conserva id, rótulo `${deviceLabel} · 0 = automática`, sufijo `A` y
tope `Math.max(0, value)`. `diDeviceColumnLabel` y `deviceLabelFor` siguen importados: los usan la
página 9 del PDF, la card de resumen y el `deviceLabel` que recibe `DiPanel`. Tests: re-pin de
`di-card-columns` (siete columnas, ausencia de la del calibre y orden del bloque «Cables»),
`device-label` (las dos aserciones de la tabla reescritas a ausencia; la de la página 9 queda) e
`iga-derivation` (la tabla ya no escribe `protectionA`; lo escribe la card con
`updateSelectedDerivation`). Verificación: focal 28/28 · `pnpm typecheck` sin errores ·
`pnpm test` 888/888.

L9 (pedido del usuario, literal): «bien el tema del iga, quiero que sea un select con los valores
normalizados , y en vez de 0 automatico, muestre el recomendado , como hemos hecho con select
anteriores de seccion de conductores». Reescribe S4. Se copia el patrón de
`components/circuit-section-select.tsx` / `lib/line-conductivity` : opción recomendada marcada y
siempre presente, el resto de la serie normalizada. 0 sigue siendo el valor guardado de
«recomendado», así que ningún proyecto guardado cambia de resultado. Tarea: T9.

L10 (evidencia de cierre de T9): el calibre es un desplegable de la serie normalizada.
- Helper único `recommendedProtectionFor(derivation)` en `lib/project-model.mjs`: en vivienda el IGA
de `housingIgaA`; en cualquier otra clase, `result.suggestedProtection.rating`; si la vivienda no
tiene escalón, cae a la sugerencia del dimensionado; `null` cuando no hay ninguno de los dos.
- `components/line-modules.tsx`: nuevo `ProtectionSelect` exportado (serie de `PROTECTION_SERIES`,
opción `${calibre} A · recomendado` con la marca «Recomendada», un calibre guardado fuera de la
serie como «valor del proyecto», y `Sin recomendación` cuando no hay ninguno). Valor mostrado
`stored > 0 ? stored : recomendado`; elegir la recomendada (o «sin recomendación») guarda 0 y
cualquier otro ítem guarda su calibre. `di-protection` deja el `NumberField` por ese selector, con
el rótulo por clase (`deviceLabel`) y sin «0 = automática»; mismo sitio, después de la potencia
prevista y antes de cos φ. Rótulo accesible `${deviceLabel} · ${editingLabel}`.
- `components/interior-panel.tsx`: la celda IGA es el mismo `ProtectionSelect` (importado de
`line-modules`, uno solo para las dos pestañas) sobre `dwelling.protectionA` con
`dwelling.recommendedProtection`; sigue escribiendo por `onChangeIga`. `InteriorDwelling` lleva la
recomendación y la nota `0 = automático` sale de la celda.
- `components/load-calculator.tsx`: `diRecommendedProtection` (derivación elegida, o la DI base con
`diResult`) y `recommendedProtection: recommendedProtectionFor(derivation)` para Cuadros.
- `components/help-doc.tsx`: el apartado del IGA y la tabla de Cuadros describen el desplegable, la
opción recomendada y que elegirla guarda 0; se retiró «Con 0 el calibre sale del escalón».
- Tests: nuevo `tests/di-protection-select.test.mjs` (10 casos: helper en vivienda, fuera de
vivienda, sin recomendación y vivienda fuera de tabla; serie normalizada; recomendada marcada y
seleccionada con 0; guardar 0 o el calibre elegido; el selector en las dos pestañas; la guía).
Re-pin de `device-label` (rótulo del campo), `di-card-columns` (el selector sustituye al input en el
mismo sitio), `iga-derivation` (aria-label del selector y recomendación en Cuadros) y `help-page`
(0 = recomendado en vez de 0 = automático).
- Verificación: `node --test tests/di-protection-select.test.mjs` 10/10 · `pnpm typecheck` sin
errores · `pnpm test` 898/898. RED observado antes de implementar: no existía el export
`recommendedProtectionFor` (import roto) y fallaban las siete aserciones de selector, de las dos
pestañas y de la guía.
- Un proyecto guardado antes del cambio conserva `protectionA` tal cual: con 0 el desplegable
muestra el calibre recomendado y el resultado no cambia; con un calibre declarado muestra ese
calibre, aunque no esté en la serie («valor del proyecto»).
