# Previsión · identidad estable de las filas y de sus derivaciones

Feature: que borrar o reordenar una fila de la previsión no traspase lo editado a la fila vecina, dando
identidad estable a cada fila y a la derivación que genera, con migración de una sola vez de lo guardado.

## Specs

S1. Cada fila de previsión —vivienda, local y garaje— lleva un `id` estable, generado al crearla y
conservado mientras la fila exista. Reordenar o eliminar otra fila no lo cambia.

S2. El id de la derivación se deriva del id de su fila: `dwelling-<idFila>-<unidad>`, `local-<idFila>`,
`garage-<idFila>`. Servicios generales e IRVE son únicos y conservan su id fijo.

S3. Al cargar un snapshot anterior —filas sin `id` y derivaciones con el esquema posicional
`dwelling-<índice>-<unidad>`, `local-<índice>`, `garage-<índice>`— se asigna un id a cada fila en orden
y se renombran los ids de sus derivaciones para que sigan emparejando. **Ninguna edición se pierde**:
superficies, estancias, circuitos, datos administrativos, longitudes, secciones y calibres quedan como
estaban.

S4. La migración es idempotente: aplicarla sobre un snapshot ya migrado no cambia nada, ni genera ids
nuevos, ni reordena derivaciones.

S5. Una derivación cuyo id no corresponde a ninguna fila —fila eliminada— se descarta como hoy.

S6. Borrar una fila intermedia de la previsión conserva intactas las ediciones de las demás, y agregar
una fila por encima no desplaza a ninguna.

S7. La importación de un proyecto en JSON aplica la misma migración, así que un archivo exportado antes
de este cambio se abre sin perder nada.

S8. Un proyecto creado desde cero produce exactamente los mismos cálculos, secciones y avisos que antes
del cambio.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1-S8 | inline · tests primero (RED) | — |
| T2 | S1, S2 | inline · `lib/project-model.mjs` | — |
| T3 | S1, S7 | inline · `lib/calculator-storage.mjs`, `components/load-calculator.tsx` | — |
| T4 | S3, S4, S5 | inline · migración de snapshot | — |
| T5 | S6, S8 | inline · verificación independiente | — |
| T6 | S1, S3, S4, S7 | inline · corrección de la verificación de L8 | — |
| T7 | S1, S2, S3 | inline · corrección de la segunda verificación de L8 | — |

## Log

L1 (pedido del usuario, literal): «vamos con 1.» — el punto 1 de las deudas abiertas: los ids
posicionales de derivación.

L2 (evidencia, del mapa previo): `buildDerivations` arma los ids con la posición
(`dwelling-${rowIndex}-${unit}`, `local-${index}`, `garage-${index}`) y `mergeDerivations` empareja por
`id`. Al borrar una fila del medio, la que ocupa su lugar hereda la longitud, el cuadro, los circuitos y
los datos administrativos de la eliminada. Regenerar en cada visita a DI amplifica el cruce.

L3 (decisión técnica): `sourceKey` sigue siendo posicional (`housing:<índice>`) porque se recalcula en
cada regeneración y `syncDerivationPowers` lo resuelve contra la lista viva; lo que sobrevive entre
regeneraciones y por tanto necesita identidad es el `id` de la derivación.

L4 (riesgo): reescribir datos guardados es el ítem de riesgo alto 1. La migración se prueba con
snapshots reales y la verifica un verificador independiente, no el autor.

L5 (límite): no se migran ids de filas de circuitos interiores ni de diferenciales; esta feature alcanza
sólo a las filas de previsión y a las derivaciones que generan.

L6 (decisión técnica, T2-T4): el id de fila son ocho caracteres de `crypto.randomUUID()`, generado
por un único helper (`createRowId`) al crear la fila —botones de añadir y edificio de ejemplo— y en
la migración, que recibe el generador como parámetro para que las pruebas lo fijen. La migración
se aplica en los dos puntos de entrada reales: `loadCalculatorInputs` (snapshot guardado) y
`readProjectExport` (JSON importado). Sólo se renombra un id que encaje con el esquema posicional y
que no nombre ya a una fila existente: un id nuevo cuyos ocho caracteres sean todos dígitos se
confundiría con un índice, y renombrarlo lo descartaría por «fila eliminada» en la segunda pasada.

L6 (implementación): id de fila = `r` + 7 caracteres hexadecimales, creado por `createRowId()` en
`lib/project-model.mjs`. La migración se engancha en `loadCalculatorInputs` y en `readProjectExport`, y
es idempotente.

L7 (corrección sobre la implementación): la primera versión generaba 8 caracteres hexadecimales sin
prefijo, y eso deja ≈2,3 % de ids compuestos sólo de dígitos, indistinguibles del esquema posicional
viejo (`dwelling-0-1`). En vez de rodearlo con una guarda se eliminó la ambigüedad: el id arranca con
una letra, así que ninguna derivación nueva puede parecer posicional. El esquema viejo sigue
reconociéndose porque sus segmentos son siempre numéricos.

L8 (verificación independiente, riesgo alto 1): el verificador encontró un **blocker**: `createRowId`
usaba `crypto.randomUUID()`, que sólo existe en contexto seguro. En un despliegue `http://` la carga
lanzaba, `loadCalculatorInputs` devolvía `null`, la app lo interpretaba como «no hay proyecto» y el efecto
de guardado **sobrescribía el snapshot con el edificio de ejemplo**. Además reportó tres avisos: la guarda
de «ya migrado» podía fallar con un id de fila numérico escrito a mano, la entropía del id era de 28 bits,
y la importación aceptaba ids de fila repetidos. Los cuatro se corrigen en T6.

L9 (implementación de T6, sobre L8):

1. **Blocker.** `createRowId` ya no llama a `randomUUID`: toma seis bytes de `crypto.getRandomValues`
   —disponible también en `http://`— y cae a `Math.random` cuando no hay `crypto` en absoluto. Además la
   migración ya no puede devolver `null` desde ninguna de sus dos costuras: `loadCalculatorInputs` y
   `readProjectExport` envuelven `migrateProjectInputs` (`migrateKeepingProject`) y, si lanza, devuelven las
   entradas **sin migrar** —filas sin id y derivaciones posicionales, con todas sus ediciones—. Un proyecto
   que no se puede migrar sigue siendo un proyecto.
2. **Guarda por forma.** Se elimina la guarda `derivation.id.split('-').some(segment => rowIds.has(segment))`,
   que con un id de fila numérico escrito a mano (`id: '1'`) daba por migrada cualquier derivación cuyo
   segmento —incluso la unidad— coincidía con él y perdía sus ediciones al regenerar. Ahora decide la forma:
   es posicional el id cuyo segmento de posición son todo dígitos, que es lo que produce el esquema viejo;
   un id generado desde una fila empieza por `r` y no encaja. Para que la segunda pasada no tome por
   posicional un id generado con un id de fila numérico, un segmento de posición que ya **es** el id de una
   fila de esa lista se devuelve tal cual (S4).
3. **Entropía.** El id pasa de `r` + 7 cifras (28 bits) a `r` + 12 cifras hexadecimales (48 bits), para que
   dos derivaciones no puedan compartir id y `updateDerivation` no parchee dos a la vez.
4. **Ids repetidos.** La migración pide otro id mientras el generado ya esté tomado por cualquier fila de
   las tres listas o por otra fila de la misma pasada; el archivo no se rechaza por eso.

Las pruebas de L9 viven en `tests/stable-derivation-ids.test.mjs`: campos editados uno por uno
(`interior`, `interiorCircuits`, `pointsOverride`, `administrative`, `lengthM`, `sectionOverride`,
`gammaOverride`, `protectionA`), tercera pasada con generador que lanza comparada por hash, id de fila
numérico escrito a mano, migración sin `randomUUID` y migración que falla, y colisión de id generado.

L10 (segunda verificación independiente, T7): tres defectos más, todos corregidos sin tocar el motor de
cálculo ni los formatos.

1. **Un id de fila inservible destruía el proyecto guardado** (regresión de este cambio). Los validadores
   de fila exigían que un `id` presente fuera texto no vacío, así que un snapshot con `id: 42`, `id: ""`
   o `id: null` se rechazaba entero: `loadCalculatorInputs` devolvía `null`, la app lo leía como «no hay
   proyecto guardado» y el efecto de guardado escribía el edificio de ejemplo encima. Antes del cambio
   ese snapshot se cargaba. Ahora el id no se juzga al validar —un id que no sirve es un id que falta—
   y la migración le asigna uno nuevo; la fila sin id sigue siendo válida y las dos costuras
   (`loadCalculatorInputs` y `readProjectExport`) se comportan igual.
2. **El generador de ids podía colgarse.** `takeRowId` reintentaba sin límite, así que un
   `crypto.getRandomValues` constante —simulado o bloqueado— devolvía siempre el mismo id tomado y la
   migración no terminaba. Ahora hay un tope de intentos y, agotado, una secuencia de reserva
   determinista: un contador con la forma `r` + 12 cifras hexadecimales que no puede repetirse dentro de
   la pasada porque cada id entregado queda en el conjunto de tomados.
3. **Sin entropía volvía el defecto original.** Si la migración no puede correr y las filas se quedan sin
   id, `buildDerivations` emitía `dwelling-undefined-0` en varias filas: derivaciones con id compartido y
   ediciones cruzadas. Ahora una fila sin id se nombra con el esquema posicional anterior al cambio
   (`dwelling-<índice>-<unidad>`, `local-<índice>`, `garage-<índice>`), así que el comportamiento degrada
   a lo que era antes de la feature en vez de duplicar ids. La posición de una fila sin id salta los
   huecos que ya ocupa el id escrito a mano de otra fila de la misma lista y no le arrebata el suyo (S2).

Las pruebas nuevas de L10: id de fila inservible que se normaliza al cargar —y al importar— con sus
ediciones, entropía constante que no cuelga la migración, regeneración sin migración que usa el esquema
posicional sin ids repetidos, y un id de fila numérico escrito a mano que no choca con el índice de otra
fila sin id. Se re-pinó a la baja la prueba que exigía rechazar el snapshot por el id.
