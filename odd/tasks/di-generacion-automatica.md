# DI · las derivaciones se regeneran al entrar y regenerar no borra Administrativos

Feature: que la pestaña DI muestre siempre la previsión actual sin depender del botón, y que
regenerar deje de perder los datos administrativos declarados por vivienda.

## Specs

S1. Al entrar en la pestaña DI, las derivaciones se regeneran desde la previsión sin pulsar el botón
«Generar desde previsión». Las derivaciones que siguen existiendo conservan lo que el usuario editó.

S2. La regeneración automática no cambia la selección activa: si la derivación seleccionada sigue
existiendo se mantiene seleccionada, y si desapareció la selección cae a la primera.

S3. Regenerar —por el botón o automáticamente— conserva los datos administrativos declarados de cada
vivienda: titular, número, piso, puerta, superficie del local y resistencia de tierra.

S4. La regeneración automática no corre antes de cargar el snapshot guardado, para no pisar lo
restaurado con una previsión que todavía está por defecto.

S5. El botón «Generar desde previsión» sigue existiendo y sigue haciendo lo mismo que hoy.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1-S5 | inline · tests primero (RED) | — |
| T2 | S3 | inline · `lib/project-model.mjs` | — |
| T3 | S1, S2, S4 | inline · `components/load-calculator.tsx` | — |

## Log

L1 (pedido del usuario, literal): «tengo un tema con el boton de generar desde prevision, no se si conviene cada vez que cliqueamos en el tab de DI se actualice automaticamente, porque a veces pasa que agrego locales o viviendas y no actualizo y veo valores antiguos, que seria mejor? como esta o una actualizacion cada vez que entro a di?»

L2 (decisión del usuario, literal): «Auto al entrar a DI».

L3 (evidencia, hallazgo del explorador): `mergeDerivations` (`lib/project-model.mjs:322-336`) sólo
conserva los campos de `USER_EDITED_DERIVATION_FIELDS` y **`administrative` no está en esa lista**
(L310-314), así que cada regeneración descarta titular, número, piso, puerta, superficie del local y
resistencia de tierra de toda derivación que sobrevive. Ningún test lo cubría. Se arregla en T2: sin
eso, automatizar la regeneración multiplicaría la pérdida.

L4 (evidencia, límite conocido y no incluido): los ids de derivación son **posicionales**
(`local-${index}`, `garage-${index}`, `dwelling-${rowIndex}-${unit}`), así que borrar una fila del
medio traspasa lo editado a la fila vecina. Regenerar más seguido amplifica ese cruce. Arreglarlo
exige ids estables en las filas de previsión: cambio de modelo de datos, fuera de esta feature.

L5 (decisión técnica): no se regenera ante cada cambio de previsión porque cada regeneración
reasigna la selección y hace aparecer las pestañas Cuadros y Esquema mientras el usuario escribe en
Previsión. Al entrar a DI el churn queda acotado a una transición por visita.

L6 (cierre, evidencia): S1-S5 cubiertos. T2: `administrative` entra en
`USER_EDITED_DERIVATION_FIELDS` (`lib/project-model.mjs:314-319`) con el comentario de por qué.
T3: `useEffect` nuevo en `components/load-calculator.tsx:724-740` que, con `storageLoaded` y
`activeTab === 'di'`, arma `buildDerivations(...)` igual que el botón y aplica `mergeDerivations`;
conserva `selectedDerivationId` si sigue existiendo (los ids fusionados son siempre los de `built`) y
no incluye `derivations` en las dependencias, así que no se re-dispara con su propio resultado.
S5 intacto: `generateDerivations` no cambió y sigue reasignando la selección. Tests nuevos:
`tests/project-model.test.mjs` (supervivencia de todos los campos declarados + idempotencia) y
`tests/di-automatic-regeneration.test.mjs` (4 aserciones de fuente: efecto, gate, dependencias,
selección, y el botón). RED observado antes de implementar: 5 fallos (3 de fuente, 2 del modelo).
Verde: `pnpm test` 904/904 y `pnpm typecheck` sin errores.
