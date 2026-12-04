# Previsión · nombres opcionales para locales y viviendas

Feature: que cada local y cada vivienda individual de la previsión de cargas pueda llevar un nombre
descriptivo, con el número siempre visible y sin que el nombre sea dato eléctrico ni identidad.

Especificación de origen: `advisor-plans/009-optional-unit-names.md`.

## Specs

S1. «In the load forecast, allow the user to enter **Nombre (opcional)** for a specific premise or
dwelling, following the existing room-naming interaction. Keep the numbered identifier: `Local 1 ·
Panadería`, `Local 2 · Bar`, `Vivienda 3 · Ático`. With no name, show only the numbered label. A name
is descriptive metadata, not an electrical use, category, or calculation input.»

S2. «Dwellings can be grouped: a housing row with `homes > 1` represents multiple individual
dwellings. Store optional names per dwelling slot in the row, not one name shared by every dwelling.»

S3. «For premises, inspect and reuse the existing `name` field if it can represent a custom name
without confusing legacy generated labels with user-entered names. Preserve existing non-default
names.»

S4. «Missing, empty, and whitespace-only input all mean unnamed; trim for persistence/display, not on
every keystroke. A restore or JSON import must accept projects saved before this feature.»

S5. «Define and test how shrinking and re-expanding a group handles inactive names; do not let names
migrate to another dwelling.»

S6. «In `components/load-calculator.tsx`, use the existing field and label components and the same
interaction as room naming. Keep the generated label visible even while editing. For a group, expose
a field for each individual dwelling without making users split the calculation group. Editing,
clearing, or duplicating a name must not affect IDs, quantity, or classification.»

S7. «In `lib/project-model.mjs`, the builder currently emits numbered dwelling labels and uses
`row.name` for premises. Apply consistent fallback and formatting when generating linked derivations
and when refreshing existing ones. Use the current stable row/slot linkage; never match by name or
visible number. Preserve every electrical input and override. Inspect whether DI labels can be edited
independently; if so, preserve that override rather than blindly rewriting it. Leave manual/unlinked
derivations untouched.»

S8. «Prefer existing display paths; do not redesign document templates or change mandatory
administrative fields.»

S9. Criterios de aceptación, textuales del plan:

| Caso | Esperado |
| --- | --- |
| Name premise 1 Panadería and premise 2 Bar | The two distinct labels appear with their numbers in forecast and linked DI. Classification and powers remain unchanged. |
| Name the second dwelling in a group of three | Only the second dwelling changes label; count, calculation group, and other labels stay unchanged. |
| Rename or clear an item after DI generation | The existing linked record shows the new label or numbered fallback; ID and electrical overrides stay the same. |
| Save/reopen and export/import JSON | Custom names survive. Legacy projects load and retain existing meaningful premise names. Empty names never render a trailing separator or a duplicated default label. |
| Remove or reorder unrelated rows | Names remain attached to their own units; names and numbering are not used as identity. |

S10. Las únicas verificaciones válidas son: `node --test tests/project-model.test.mjs
tests/calculator-storage.test.mjs tests/import-json-project.test.mjs`, `pnpm typecheck` y `pnpm test`,
todas en verde. Fuera de alcance: fórmulas de cálculo, reagrupación de viviendas, migraciones de
identidad más allá de preservar el trabajo de ids estables en curso, rediseño de plantillas de
exportación, commits y pushes.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1-S9 | inline · tests primero (RED) | — |
| T2 | S3, S4 | inline · `lib/calculator-storage.mjs` + `components/load-calculator.tsx` (locales) | — |
| T3 | S2, S5, S6 | inline · `components/load-calculator.tsx` + `lib/calculator-storage.mjs` (viviendas) | — |
| T4 | S7, S8 | inline · `lib/project-model.mjs` | — |
| T5 | S10 | inline · verificación completa + `graphify update .` | — |

## Log

L1. Pedido del usuario, textual: «implementa este plan : Plan 009: Add optional names to premises and
dwellings».

L2. El plan de origen fija baseline `822f352` y advierte que el árbol ya traía un cambio aparte de ids
estables en `components/load-calculator.tsx`, `lib/calculator-storage.mjs`, `lib/project-model.mjs` y
sus tests. Verificado antes de editar: ese trabajo está en curso, sin commitear (`git status --short`
muestra los tres módulos y cuatro archivos de test modificados, más `tests/stable-derivation-ids.test.mjs`
sin trackear). Se preserva; no se revierte ni se commitea como parte de esta feature.

L3. Baseline de verificación antes de tocar código: `node --test` de los tres archivos del plan →
95 tests, 95 pass, 0 fail. `pnpm test` completo → 984 tests, 984 pass, 0 fail.

L4. RED observado antes de implementar: los tests nuevos fallaban por el export ausente (`unitLabel` en
`lib/project-model.mjs`), y tras añadir solo las funciones puras seguían rojos el recorte al guardar,
el rechazo de nombres malformados en la importación (S4) y los cuatro pines de interfaz (S6).

L5. Decisión sobre S3, tras inspeccionar `LocalRow.name`: el campo **no** sirve como nombre propio. Es
la etiqueta numerada de la fila —se escribe al crearla (`Local ${ls.length + 1}`)—, los proyectos
viejos lo traen con ese valor generado, y la DI lo usa hoy como rótulo. Reusarlo convertiría `Local 1`
en «Local 1 · Local 1» o reescribiría el rótulo legacy. Se añade `customName?: string` (aditivo, sin
subir la versión del snapshot: los validadores copian la fila entera y los proyectos previos siguen
cargando). Para viviendas agrupadas, `dwellingNames?: string[]` con un hueco por vivienda; reducir
`homes` **no** trunca la lista, así que volver a ampliar devuelve cada nombre a su vivienda y ninguno
se muda de hueco (S5).

L6. S7, respondida por inspección: **no existe** un rótulo de DI editable de forma independiente. El
único escritor de `label` es `createDerivation`; `mergeDerivations` conserva solo
`USER_EDITED_DERIVATION_FIELDS`, que no incluye `label`, y ninguna llamada de `updateDerivation` lo
parchea. No hay override que preservar; la etiqueta se refresca desde la fila en cada regeneración.

L7. Verificación automatizada: `node --test` de los tres archivos del plan + el pin de interfaz →
120/120; `pnpm typecheck` limpio; `pnpm test` → **1012/1012** (baseline previa: 984, más 28 nuevos).
Dos pines de diseño preexistentes se rompieron al primer intento y se respetaron en vez de reescribir:
«solo el guion de celda vacía usa `text-ink-ghost`» (se quitó el guion del campo de viviendas) y
«la tabla de viviendas mantiene `min-w-[700px]`» (se mantuvo; la tabla ya escala en su contenedor
`overflow-x-auto`).

L8. Verificación en navegador (Chrome real vía `agent-browser`, `pnpm dev` en :3000), sobre el árbol de
trabajo:
- Grupo de 3 viviendas: aparecen tres campos, numerados Vivienda 1, 2 y 3, y la fila siguiente empieza
  en la 4. Tras nombrar la segunda, la celda del grupo muestra `Vivienda 1`, `Vivienda 2 · Ático`,
  `Vivienda 3`.
- Locales: `Local 1 · Panadería` y `Local 2 · Bar` en la previsión y en la pestaña DI, con su potencia
  y clasificación intactas.
- Renombrar después de generar la DI: la fila vinculada pasa a `Local 1 · Panadería del barrio` y
  conserva la longitud editada (35 m, sección ya recalculada por esa longitud).
- Nombre en blanco: la DI vuelve a `Local 1` y la longitud 35 sigue en su sitio.
- Recarga: el nombre de la vivienda 2 (`Ático`) sobrevive en el campo tras recargar.
- Límite del arnés, no del producto: `fill("")` de `agent-browser` no llega al `onChange` de React; el
  caso «sin nombre» se comprobó con un nombre de solo espacios, que es justamente el caso de S4.

L9. Verificación independiente (`gentle-ai-verify`, declarada `Risk: item 3` por tocar código
compartido): S1-S10 **MET**; paridad byte a byte de los rótulos de garaje, servicios generales, IRVE y
viviendas contra `HEAD`, snapshot legacy de 4.466 B que recarga sin diferencias fuera de los ids, y
claves del snapshot guardado idénticas. Tres hallazgos accionables:

L9.1. **F1, corregido.** Un nombre no textual en una instantánea guardada (`dwellingNames: [null]` o un
`customName` numérico) hacía que `loadCalculatorInputs` devolviera `null`: la app lo leía como «no hay
proyecto guardado» y el edificio de ejemplo se escribía encima. Era el mismo modo de fallo que la tarea
de ids estables había cerrado para `id`, reabierto para los nombres. Ahora la carga valida y lee una
copia saneada (`sanitizeUnitNames`): un nombre inservible queda como «sin nombre» y el proyecto
sobrevive. La importación sigue juzgando el archivo tal como llega y lo rechaza con su mensaje, que es
donde el rechazo tiene sentido.

L9.2. **F2, lectura tomada y reversible.** Un local legado con `name` propio (`Panadería`) se sigue
rotulando `Panadería`, sin número delante. S3 manda «preserve existing non-default names» y S1 manda
conservar el identificador numerado; se respetó la primera porque cambiar el rótulo de proyectos ya
guardados es peor que la inconsistencia, y el comportamiento queda byte a byte igual al anterior. Si se
prefiere numerar siempre, basta con que `localRowLabel` devuelva `Local ${index + 1}` como base y
`unitLabel` reciba `row.name` como nombre propio.

L9.3. **F3, fuera de alcance.** Una derivación huérfana (fila borrada, guardada sin regenerar) la
descarta el cargador nuevo y la conservaba el anterior. Es el S5 de la tarea de ids estables, no de
esta, y no se tocó.

L10. **F4 y F5, corregidos.** Se restauró el comentario de `createDerivation` que mi propia edición
había pegado a la firma. Los pines de interfaz que el verificador llamó casi tautológicos se apretaron
al cableado real (`onChange={(slot, value) => setDwellingName(i, slot, value)}`), y se incorporaron sus
sondas como tests permanentes: huecos inactivos que sobreviven a reducir y reampliar el grupo, nombres
por encima de `homes` en la importación, nombre no textual que no descarta el proyecto, y dos viviendas
con el mismo nombre conservando ids y ediciones propias.

L11. Verificación final: `node --test` de los archivos del plan + pin de interfaz → 124/124;
`pnpm typecheck` limpio; `pnpm test` → **1016/1016**; `graphify update .` reconstruido. Sin commits ni
push (fuera de alcance según el plan).
