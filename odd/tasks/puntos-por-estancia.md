# Cuadros · puntos de luz y tomas declarados por estancia

Feature: declarar por estancia los puntos de luz y las tomas de C2, C3 y C5, sumarlos por circuito
según la ITC-BT-25 y ver el resultado en la tabla de circuitos de la vivienda.

## Specs

S1. Cada estancia declara puntos de **luz (C1)**, **C2**, **C3** y **C5**. C3 sólo se ofrece en
cocina y C5 sólo en baño; en el resto no aparecen. Con electrificación elevada —la que lista los doce
circuitos de la ITC-BT-25— la estancia declara además **C6** (iluminación adicional) y **C7** (tomas
adicionales); en básica esos dos campos no se ofrecen, porque esos circuitos no existen.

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

S8. Cuando un circuito recibe puntos declarados desde las estancias, la columna **Puntos** de la tabla
de circuitos deja de ser un input y pasa a ser una **etiqueta** que muestra la suma. El override manual
de ese circuito se conserva guardado pero no se aplica ni se muestra mientras haya declaraciones: si la
última declaración por estancia de ese circuito desaparece, vuelve el input con el valor que tenía.

S9. El aviso de una estancia con puntos declarados por debajo del mínimo de la tabla 2 se muestra en
**los dos lugares**: en la fila del circuito afectado, como hoy, y en la card de estancias, junto a la
estancia que lo provoca. Es el mismo aviso, con el mismo texto y la misma causa, no una versión
resumida. La estancia responsable queda identificada en su propia fila, y el campo que incumple se
marca como inválido para lectores de pantalla.

S10. Cada estancia puede llevar un **nombre** opcional («Baño en suite»). Cuando no lo lleva y hay más
de una estancia del mismo tipo, la etiqueta las numera sola: «Baño 1», «Baño 2». El nombre manda sobre
la numeración. Esa etiqueta es la que usan el aviso de puntos, la tabla de estancias y el informe de
estancias, así que dos estancias del mismo tipo dejan de producir avisos idénticos. El nombre no suma
una columna: se edita dentro de la celda de tipo y se muestra debajo del selector.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1-S5 | inline · tests primero (RED) | — |
| T2 | S2, S3 | inline · `lib/housing-points.mjs` | — |
| T3 | S6 | inline · `lib/calculator-storage.mjs` | — |
| T4 | S1, S4 | inline · `components/interior-panel.tsx` | — |
| T5 | S7 | inline · suite completa y ayuda | — |
| T6 | S10 | inline · tests primero (RED) | — |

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

L5b (pedido del usuario, literal): «ahora ten en cuenta de que cuando estamos con electrificacion
elevada tenemos mas circuitos». Reescribe S1.

L5c (evidencia, y el hueco que esto destapa): en elevada las filas C6 y C7 existen en la tabla de
circuitos (`housingCircuitsFor` reparte las características de C1 y C2) pero son **inertes**: 0 puntos y
0 W, porque `roomPoints` no produce C6/C7 y la agregación solo reparte por C1–C5, C8, C9, C10 y C13.
`MAX_POINTS.C6 = 30` es solo un alias del tope de C1: el motor nunca parte C1 en C1+C6. El único camino
para darles puntos era el input manual de la tabla. Con C6 y C7 declarables por estancia, sus puntos
llegan a potencia prevista, Ib y a los documentos, que ya leen los totales por circuito.

L5d (límite de alcance): C8, C9, C10, C11 y C12 no entran en el declarado por estancia. C8, C9 y C10
son circuitos de un solo aparato y su punto se declara en la tabla; C12 no tiene características
propias ni regla de tabla 2. Si el proyecto necesita C12, queda el input manual.

L6 (pedido del usuario, literal): «tambien quiero que si empiezo a agregar valores en estacia no pueda
agregar puntos en el card de circuitos de la vivienda, que ese input se transforme en un label que solo
se pueda ver el valor de la suma de puntos». Agrega S8.

L7 (decisión técnica): el grade de la vivienda entra como argumento de `totalPoints` y
`declarableCircuits`, y los tres consumidores que quedaban fuera —`lib/elec3-dwelling.mjs`,
`lib/dwelling-explanation.mjs` y la fila de puntos del informe en `components/load-calculator.tsx`— se
amplían para pasarlo. Sin eso, la card contaría C6/C7 y el ELEC-3, el PDF, la planilla y el informe
seguirían imprimiendo 0: divergencia silenciosa entre pantalla y documento.

L8 (decisión técnica sobre S8): el override guardado **no se borra** al empezar a declarar por
estancia. Se ignora mientras haya declaraciones, así que volver atrás no pierde nada y no hay estado
oculto que el usuario no pueda recuperar.

L9 (pedido del usuario, literal): «me gustaria que las alertas que aparecen en circuitos de vivienda
cuando una estancia no cumple los minimos de puntos tambien esa alarma aparezca en el card de
estancias, doble alerta, ya que es muy importante». Agrega S9.

L10 (decisión técnica): las dos alertas salen de una sola función —el aviso ya nombra la estancia, el
circuito y el mínimo—, así que la card de estancias no resume ni reinterpreta: agrupa los mismos
avisos por estancia. El texto no se duplica a mano para que no puedan divergir.

L11 (cierre, S9): la vista por estancia es `declaredPointsWarningsByRoom(rooms, flags, grade)`; devuelve
una entrada por estancia que incumple —`{ index, room, label, circuits, warnings }`— armada llamando a
`declaredPointsWarnings` con esa estancia, así que lleva los mismos objetos (y el mismo `message`) que
la fila del circuito, y `circuits` dice qué campos marcar. La card de estancias lista esos avisos bajo
la tabla con `TriangleAlert` + `text-danger`, y el input culpable lleva `aria-invalid` y
`aria-describedby` a un `sr-only` con el mismo aviso. La fila del circuito no se movió. RED/GREEN en
`tests/housing-points-declared.test.mjs` (4 casos nuevos, 29 en el archivo); `pnpm typecheck` limpio y
`pnpm test` 951/951.

L12 (pedido del usuario, literal): «podriamos agregar un campo en estancias que se llame , extra, obs, o
algo asi donde pueda poner un nombre distinto como baño 2, baño en suite ,para resolver el problema que
tenemos del punto 1». Decisión: «Nombre + auto-numeración». No se llama `extra` ni `obs`: el campo es
identidad del local, no una observación, y la numeración automática resuelve la ambigüedad sin que el
usuario tenga que escribir nada.

L13 (fuera de alcance, con plan): los ids posicionales de las derivaciones se resuelven dando id estable
a cada fila de previsión y migrando una sola vez al cargar. Es una reescritura de datos guardados
(riesgo alto) y va como slice propia, no dentro de esta feature.

L14 (cierre, S10): `lib/housing-points.mjs` es la única fuente de cómo se nombra una estancia, con
`roomName(room)` y `roomLabels(rooms)`. La regla es: con `nombre` —recortado, hasta
`ROOM_NAME_MAX_LENGTH` = 40 caracteres, blanco = ausente— la estancia se llama así; sin nombre se usa la
etiqueta de su tipo y, si hay más de una estancia de ese tipo, se añade la posición que ocupa dentro del
grupo. La posición se cuenta sobre el grupo completo, nombradas incluidas, así que poner un nombre no
renumera a las demás («Baño 2» sigue siendo «Baño 2»), y un grupo mixto queda determinista: las
nombradas con su nombre y las demás con el tipo y su posición. `declaredPointsWarnings` y
`declaredPointsWarningsByRoom` comparten el aviso por estancia con la etiqueta ya resuelta sobre la
lista completa, el informe de estancias (`housingRoomReportRows`) imprime esa misma etiqueta y la card
muestra el nombre en un campo dentro de la celda de tipo, bajo el selector, con la etiqueta resultante
debajo y sin columna nueva. `isInteriorRoom` valida `nombre` sin invalidar una estancia guardada sin
él. RED/GREEN en `tests/housing-room-names.test.mjs` (10 casos); `pnpm typecheck` limpio y `pnpm test`
961/961.
