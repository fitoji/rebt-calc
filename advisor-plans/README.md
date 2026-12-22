# Planes de mejora · Modo didáctico

Auditoría hecha con la skill `improve` sobre el commit `4390e1b` (2026-11-30).
Vive en `advisor-plans/` y no en `plans/` porque esa carpeta ya contiene la
auditoría de animación (planes 001–007) y mezclar dos numeraciones distintas
rompe el índice.

Alcance auditado: el modo didáctico de la aplicación — los seis explicadores de
`lib/calculation-explanations.mjs`, los paneles que los consumen
(`components/line-modules.tsx`, `components/interior-panel.tsx`,
`components/interior-circuits-panel.tsx`, `components/meter-center-card.tsx`),
el render compartido `components/calculation-steps.tsx`, el PDF de
`components/load-calculator.tsx` y la guía `/ayuda`.

No auditado: el motor de cálculo (`lib/line-sizing.mjs`,
`lib/interior-installation.mjs`, `lib/housing-circuits.mjs`) se leyó para
entender de dónde salen los números, pero no se revisó su corrección normativa;
eso ya está cubierto por sus propias suites.

## Orden de ejecución y estado

| Plan | Título | Prioridad | Esfuerzo | Depende de | Estado |
|------|--------|-----------|----------|------------|--------|
| 001 | El desarrollo didáctico respeta la unidad de potencia elegida | P1 | S | — | DONE |
| 002 | Los puntos instalados y el exceso de superficie llegan al desarrollo de Cuadros | P1 | S | 001 | DONE |
| 003 | El desarrollo del DGMP explica sobretensiones, canalización y conductor | P2 | S | 001 | DONE |
| 004 | Trazabilidad por circuito en los cuadros de locales y servicios generales | P2 | M | 001 | DONE |
| 005 | `CalculationSteps` con título propio, landmark único y orden | P2 | S | — | DONE |
| 006 | El PDF explica la derivación que el usuario ve, no la DI base | P1 | S | — | DONE |
| 007 | El PDF imprime el desarrollo didáctico de Cuadros | P3 | M | 001, 003, 005 | DONE |
| 008 | La guía `/ayuda` dice la verdad sobre diferenciales y puesta a tierra | P3 | S | — | DONE |

Los ocho ejecutados el 2026-11-30: `pnpm typecheck` limpio, `pnpm test`
862/862, `pnpm build` OK.

## Plan de funcionalidad independiente

| Plan | Título | Estado |
|------|--------|--------|
| [009](009-optional-unit-names.md) | Nombres opcionales para locales y viviendas | DONE (implementado en `f8296ca`; el plan quedó escrito contra el baseline anterior) |
| [010](010-sqlite-browser-multi-proyecto.md) | SQLite en el navegador para cargar varios proyectos (sql.js + IndexedDB) | DONE (F0–F6 implementado en PR #24 `f3face1`; sello del croquis en PR #26 `f2cdd20`) |
| [011](011-croquis-administrativos.md) | Croquis del proyecto en la pestaña Administrativos (elevación en SVG) | DONE (C0–C3 implementado en PR #25 `2f7e58f`) |
| [012](012-ejemplos-proyectos.md) | Cuatro proyectos de ejemplo al primer arranque (diálogo: ejemplos o vacío) | DONE (E0–E5 implementado en PR #29 `5f5bdb7` y PR #30 `a31d175`) |
| [013](013-proyectos-orden-hover-clic.md) | Orden, hover y clic en las tarjetas de la pestaña Proyectos | TODO (planificado en `4702475`, 2026-12-21; rama recomendada `feat/proyectos-orden-hover` desde `origin/main`) |

## Ejecución

| Plan | Commit | Nota |
|---|---|---|
| 001 | `c42d9b2` | Las sustituciones de fórmula quedan en la unidad elegida (`5,75 kW / 230 V`); ver el tradeoff anotado en el plan. |
| 002 | `3921230` | — |
| 003 | `bcb556a` | Citas solo las que ya existían: ITC-BT-25 §2.1, ITC-BT-23, ITC-BT-26, ITC-BT-17. |
| 004 | `8944936` | El paso existente del panel pasa el resultado completo de `sizeLine`. |
| 005 | `78cb82e` | Los cinco consumidores que sólo pasan `steps` no cambiaron. |
| 006 | `93756a8` | Se movieron tres aserciones de wiring que fijaban `diResult.` en el informe (`tests/lga-di-wiring.test.mjs:28,30`, `tests/line-section-override.test.mjs:119`); no estaban en el Scope original. |
| 007 | `61a452d` | `tests/housing-points-overrides.test.mjs` pasó a afirmar sobre el módulo compartido en lugar del panel. Queda pendiente la verificación manual del PDF (no se abrió el navegador). |
| 008 | `c7d53c2` | — |

Desvíos registrados al ejecutar:

- **007** no verificó el PDF a ojo: se comprobó el wiring por test y que el
  build compila, pero nadie abrió la app y descargó la memoria. Es la única
  casilla del plan que quedó sin evidencia visual.
- `pnpm build` reescribe `next-env.d.ts` (`.next/dev/types` → `.next/types`).
  Se revirtió en cada build para no dejar ruido en el diff; `pnpm typecheck`
  sigue limpio después de revertirlo.

Estados: `TODO` | `IN PROGRESS` | `DONE` | `BLOCKED (<motivo en una línea>)` |
`REJECTED (<motivo en una línea>)`.

## Notas de dependencia

- **002 y 003 dependen de 001** porque los tres editan `explainInterior` /
  `explainHousingPoints` en `lib/calculation-explanations.mjs`: 001 fija la
  firma con `powerUnit` y los otros dos la reutilizan. Ejecutarlos en ese orden
  evita dos reescrituras de las mismas líneas.
- **004 depende de 001** por el mismo motivo, aunque toca otra función
  (`explainInteriorCircuits`).
- **007 depende de 001, 003 y 005**: necesita las unidades correctas, los pasos
  nuevos y el título propio de `CalculationSteps` para que las páginas del PDF
  no impriman dos veces el mismo encabezado.
- **006 no depende de nada** y es el hallazgo con más impacto directo: el PDF
  puede estar imprimiendo una derivación que el usuario no está editando.

## Hallazgos considerados y descartados

- **`explainMeterCenter` sin `powerUnit`**: el desarrollo de contadores no
  imprime ninguna potencia en vatios (solo amperios, metros y unidades), así que
  no hay nada que convertir. Descartado.
- **Deduplicar el texto normativo entre `SourceNote` y los pasos didácticos**:
  son dos registros distintos a propósito —la `SourceNote` es la cita que firma
  el revisor, el paso es la explicación que estudia el técnico— y unificarlos
  obligaría a un formato común que empobrece a los dos. Descartado.
- **Traducir el modo didáctico a otro idioma**: la app es monolingüe en español
  por decisión del proyecto (UI, PDF, ELEC-3). Descartado.
- **Mover el modo didáctico del header a un menú de ajustes**: el switch está
  visible a propósito, porque el modo cambia la lectura de todo el cálculo. No
  es un hallazgo, es una decisión.

## Pendientes de producto

Decisiones que la ejecución dejó abiertas a propósito. Ninguna bloquea lo
entregado; las dos cambian **qué documenta la memoria**, así que se deciden con
el informe a la vista.

### P1 · Una página de desarrollo por derivación (plan 006)

Hoy el informe explica la derivación seleccionada y lista el resto en el
apartado 9 sin desarrollo. Emitir un `9.x` por derivación es defendible en un
edificio grande —cada DI tendría su trazabilidad completa— pero multiplica
páginas y hace el PDF dependiente del número de viviendas.

Punto de cambio: la llamada a `addExplanationPage` del apartado 8 en
`components/load-calculator.tsx`, dentro de `downloadReport`.

### P2 · Coste en páginas del desarrollo de Cuadros (plan 007)

Cada vivienda suma dos páginas (10.1 y 14.1). En un edificio de 40 viviendas el
PDF pasa de ~20 a ~100 páginas. Alternativas: explicar solo la primera vivienda
de cada grado y decirlo en el título, o emitir estas páginas únicamente con el
modo didáctico activo (hoy salen siempre, como 2.1 / 6.1 / 7.1 / 8.1).

Punto de cambio: los dos bucles `for (const dwelling of interiorDwellings)` de
`downloadReport`.

## Cómo ejecutar

Cada ejecutor: lee el plan completo antes de tocar nada, respeta las condiciones
de STOP y actualiza su fila al terminar. Comandos verificados en este repo:

| Propósito | Comando | Éxito |
|---|---|---|
| Instalar | `pnpm install` | exit 0 |
| Typecheck | `pnpm typecheck` | exit 0, sin errores |
| Suite completa | `pnpm test` | todas pasan |
| Una suite | `node --test tests/<archivo>.test.mjs` | todas pasan |
| Build de Next | `pnpm build` | exit 0 |
