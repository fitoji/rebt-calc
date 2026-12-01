# DI · el calibre de la derivación se llama IGA y se comparte con Cuadros

Feature: renombrar el calibre de la derivación individual a IGA y hacer que el valor sea uno
solo entre la pestaña DI y la pestaña Cuadros, por derivación.

## Specs

S1. La columna de la card «Derivaciones del proyecto» y el campo de la card individual de la
derivación se rotulan **por clase**: «IGA» en las derivaciones de vivienda y «Interruptor general»
en local, servicios generales, garaje, IRVE y manual. El encabezado de la tabla, que mezcla clases,
dice «IGA» cuando todas sus filas son viviendas y «Calibre» en cualquier otro caso.

S2. El IGA es editable **por derivación** y desde **las dos pestañas**: la tabla de DI y la card
de la vivienda en Cuadros escriben el mismo valor guardado.

S3. Cambiar el IGA en una pestaña actualiza la otra en el mismo render, sin recargar el proyecto
ni regenerar las derivaciones.

S4. `0` sigue significando IGA automático: el calibre que sugiere `Ib ≤ In ≤ Iz`. Dejar el campo
vacío no puede romper el cálculo.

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
