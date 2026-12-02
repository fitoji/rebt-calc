# Cuadros · puntos de luz y tomas declarados por estancia

Feature: declarar por estancia los puntos de luz y las tomas de C2, C3 y C5, sumarlos por circuito
según la ITC-BT-25 y ver el resultado en la tabla de circuitos de la vivienda.

## Specs

S1. Cada estancia declara puntos de **luz (C1)**, **C2**, **C3** y **C5**. C3 sólo se ofrece en
cocina y C5 sólo en baño; en el resto no aparecen.

S2. El mínimo por estancia y circuito es el de la tabla 2 de la ITC-BT-25. El declarado lo sustituye
sólo cuando es mayor, así que el total por circuito es la suma de las estancias: mínimo de tabla más
lo declarado por encima de él.

S3. Cuando el declarado de una estancia queda por debajo del mínimo de tabla 2 para su circuito, se
emite un aviso que nombra la estancia, el circuito y el mínimo exigido, con el mismo tratamiento que
el aviso de sección de conductor.

S4. La columna **Puntos** sigue siendo una sola: muestra el total efectivo y, al pasar el mouse o
enfocar la celda, el desglose `N mín. tabla 2 + M declarados`.

S5. El input de puntos de la columna conserva la última palabra sobre el total, como hoy.

S6. El declarado por estancia viaja en el snapshot; una estancia guardada sin esos campos sigue
siendo válida y cuenta sólo su mínimo de tabla 2.

S7. ELEC-3, la planilla, el PDF y el resto de los informes siguen leyendo los totales por circuito,
sin cambios en su formato.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1-S5 | inline · tests primero (RED) | — |
| T2 | S2, S3 | inline · `lib/housing-points.mjs` | — |
| T3 | S6 | inline · `lib/calculator-storage.mjs` | — |
| T4 | S1, S4 | inline · `components/interior-panel.tsx` | — |
| T5 | S7 | inline · suite completa y ayuda | — |

## Log

L1 (pedido del usuario, literal): «una feature en el tab de cuadros, tengo el card con circuitos de la vivienda , donde puedo poner longitud,cambiar seccion de conductor y poner numero de puntos, en numeros de puntos me gustaria poder ponerlos manual , o en el otra seccion que tenemos de añadir estancias, puedo agregar superficie y longitud, me gustaria poder poner puntos de luz y tomas de c2, y c3 en cocinas y c5 en baños, y que se sumen esos numeros (segun rebt) y verlo en la tabla de circuitos de vivienda. no se si en otra columna (puntos calculados) o en la misma columna»

L2 (decisión del usuario, literal): «Una columna con desglose».

L3 (evidencia): la columna Puntos **ya** es un input editable con botón «mín. N» para volver al mínimo
(`components/interior-panel.tsx:684-695`), así que lo manual ya existía; lo que falta es declarar por
estancia. `totalPoints` suma los mínimos de tabla 2 por estancia y `applyPointOverrides` deja que un
declarado por debajo del mínimo gane en silencio, sin aviso: eso es lo que S3 corrige, copiando el
patrón de `housingCircuitSizing` (`lib/housing-circuits.mjs:118-160`).

L4 (límite aceptado): el desglose de S4 es de pantalla; las tablas del PDF y de la planilla siguen
imprimiendo el total, como hasta ahora.

L5 (cierre, T1-T5): el declarado por estancia viaja en claves planas `C1`, `C2`, `C3` y `C5`
dentro de `derivation.interior.rooms[i]` (enteros ≥ 0; clave ausente = sólo mínimo de la tabla 2),
con C3 ofrecido únicamente en cocina y C5 únicamente en baño. `declaredRoomPoints`,
`roomEffectivePoints` y `roomPointBreakdown` aplican el máximo con la tabla 2, `totalPoints`
suma lo efectivo y devuelve el desglose por circuito (`minimum`, `declared`, `total`) y
`declaredPointsWarnings` emite el aviso S3 con el mismo mecanismo que `sectionOverrideWarning`.
`isInteriorRoom` valida los cuatro campos sin invalidar una estancia guardada sin ellos. La
card añade cuatro columnas de puntos a la tabla de estancias, el desglose `N mín. tabla 2 +
M declarados` en la celda Puntos (visible al pasar el mouse y al enfocar el campo) y el aviso
en la fila de su circuito. RED/GREEN en `tests/housing-points-declared.test.mjs` (14 casos);
`pnpm typecheck` limpio y `pnpm test` 936/936.
