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
| 002 | Los puntos instalados y el exceso de superficie llegan al desarrollo de Cuadros | P1 | S | 001 | TODO |
| 003 | El desarrollo del DGMP explica sobretensiones, canalización y conductor | P2 | S | 001 | TODO |
| 004 | Trazabilidad por circuito en los cuadros de locales y servicios generales | P2 | M | 001 | TODO |
| 005 | `CalculationSteps` con título propio, landmark único y orden | P2 | S | — | TODO |
| 006 | El PDF explica la derivación que el usuario ve, no la DI base | P1 | S | — | DONE |
| 007 | El PDF imprime el desarrollo didáctico de Cuadros | P3 | M | 001, 003, 005 | TODO |
| 008 | La guía `/ayuda` dice la verdad sobre diferenciales y puesta a tierra | P3 | S | — | TODO |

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
