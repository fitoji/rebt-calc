# Características especiales por local (ITC-BT-04 §3.1)

Estado: futura, no implementada. Diferida por decisión del usuario; solo retomarla si
se decide que cada local tenga sus características propias.

## Specs propuestas (no aprobadas)

S1. Cada fila de local declara sus características propias: pública concurrencia,
riesgo de incendio o explosión, quirófanos y salas de intervención, húmedo/polvoriento/
corrosivo y mojado.

S2. La clasificación de ITC-BT-04 §3.1 deriva los grupos globales por OR de los
locales: i, l y m aplican si algún local los tiene (sin umbral); b y c aplican si algún
local es húmedo/mojado y el total de la instalación supera 10 kW (el umbral se mide
contra `totalW`, no contra la potencia del local). El veredicto del edificio no cambia:
la instrucción clasifica el expediente completo.

S3. `fireRiskParking` no es de locales: pertenece a Garajes (P4) y depende de plazas e
ITC-BT-05 §4.1 c.

S4. Los booleanos globales de `Documentation` (`publicConcurrence`, `fireRisk`,
`operatingRooms`, `dampLocales`, `wetLocales`) quedan como derivados/legacy para no
romper proyectos guardados ni snapshots de `/requisitos`; la normalización al importar
los conserva o los deriva de los locales.

S5. UI: no meter cinco switches por fila (la tabla ya está justa de ancho, ~830 px en
escritorio). Un control compacto por local («Características» con popover o fila
expandible) y un resumen en chips o línea secundaria.

## Contexto ya pagado (no repetirlo)

- Hoy los cinco criterios de locales son switches globales en el bloque
  «Documentación exigible» de P3 (`P3_TOGGLE_KEYS` en `components/documentation-panel.tsx`).
  Operan como «¿hay al menos un local con esta característica?».
- El motor ya usa datos por local para lo que sí es por local: `localTypes` y
  `localPowers` alimentan el grupo a (industrias) y `hasLocals` el grupo e.
- Archivos que toca: `lib/project-documentation.ts` (`Documentation`, normalización,
  `classifyDocumentation` grupos b/c/i/l/m), `lib/documentation-criteria.ts` (`TOGGLES`),
  `components/cargas-tab.tsx` (filas de `locals`), `components/documentation-panel.tsx`,
  `lib/inspection.ts` (ITC-BT-05), `lib/documentation-summary.ts`, persistencia/import y
  sus tests.
- Alternativa barata si no se cambia el modelo: renombrar los switches a «Algún local…»
  con el ⓘ explicando que aplica al edificio.

## Log

L1 — pedido del usuario, verbatim: «dejalo anotado como una feature futura si realmente nos interesa en el futuro tener cada local con sus caracteristicas especiales».
