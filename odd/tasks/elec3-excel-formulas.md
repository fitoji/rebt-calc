# ELEC-3 · descarga en Excel con las fórmulas exactas

Feature: descargar el documento ELEC-3 en formato de planilla de cálculo, con las celdas que son
aritmética como fórmulas vivas que reproducen el valor impreso.

## Specs

S1. El visor del ELEC-3 ofrece una tercera descarga, `.xlsx`, junto a `.doc` y `.pdf`, generada desde
el mismo objeto `Elec3Document` que ya alimenta a las otras dos.

S2. El libro reproduce el documento: una hoja por hoja del ELEC-3 (hoja 1 con la tabla de líneas y
circuitos, hoja 2 con los datos administrativos), con el mismo orden de columnas y sus anchos.

S3. Las celdas que son aritmética llevan **fórmula viva**, referenciando las celdas del propio libro:
 - `moment` = celda de `potencia` × celda de `longitud`
 - `caigudaParcial` de cada fila = la fórmula de caída, con la intensidad, la longitud y la sección de
   esa fila y los parámetros del proyecto (tensión, conductividad, cos φ y factor de sistema) tomados
   de un bloque de parámetros de la propia hoja
 - `caigudaTotal` de cada circuito = su `caigudaParcial` + la `caigudaParcial` de la fila DI
 - `potenciaMaximaAdmisibleKw` (hoja 2) = celda de `igaA` × 230 / 1000

S4. Una fórmula nunca cambia el número: para cada celda con fórmula, el resultado de evaluarla con
las celdas referenciadas coincide con el valor que el documento imprime. Las celdas que son consulta
de tabla o decisión normativa —`seccio`, `proteccio`, `simultaneitat`, canalizaciones, aislamiento,
`neutre`, y la `intensitat` de los circuitos, que imprime el PIA de la tabla 1 y no la Ib— quedan
como **valor**, no como fórmula.

S5. La descarga informa su propio nombre de archivo, con el rótulo de la vivienda como las otras dos.

S6. La ayuda de la aplicación menciona el nuevo formato.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1-S5 | inline · tests primero (RED) | — |
| T2 | S2, S3, S4 | inline · `lib/elec3-xlsx.mjs` (nuevo) | — |
| T3 | S1, S5 | inline · `components/elec3-preview.tsx` | — |
| T4 | S6 | inline · `components/help-doc.tsx` | — |

## Log

L1 (pedido del usuario, literal): «ahora cuando abro elec3, podemos descargar la info en .doc y .pdf, podriamos descargarla en formato planilla de calculo excel? y me gustaria que en donde celdas donde hace calculos me muestre las formulas, por ejemplo en momento electrico donde me muestra el resultado, en vez de ser solo el valor , pueda ver la formula de como se obtiene ese valor (celda de potencia * celda de longitud)»

L2 (decisión del usuario, literal): «Solo fórmulas exactas».

L3 (evidencia): `xlsx` (SheetJS 0.20.3) ya está en `package.json` y se importa correctamente; nunca se
había usado. `mcp-excel-server` usa `exceljs` en el servidor y escribe al sistema de archivos, así que
no sirve en el navegador. El ELEC-3 se construye en una sola ruta —`dwellingDocumentInput` →
`buildDwellingDocument` → `Elec3Document`— y el .doc y el .pdf salen de ese mismo objeto, con las
descargas cableadas en `components/elec3-preview.tsx`. Las columnas están modeladas en
`ELEC3_COLUMNS` (19 columnas con clave, ancho y bandera numérica) y cada fila se llena en `buildRow`.

L4 (evidencia, límite que funda S4): la columna `intensitat` de los circuitos imprime el calibre del
PIA de la tabla 1, no la intensidad de cálculo Ib, y `seccio` es un `max()` entre el mínimo de tabla y
la sección por caída. Ponerles fórmula habría producido un libro que no coincide con el documento
firmable. Por eso quedan como valor.

L5 (riesgo de duplicación): la hoja 2 se arma hoy en tres lugares distintos —`lib/elec3-doc.mjs`, el
PDF y el visor—. El exportador no puede crear una cuarta copia silenciosa: si reutilizar o extraer el
mapa no altera la salida del .doc ni del .pdf existentes, se hace; si altera, se duplica lo mínimo y
la deuda queda anotada acá.

L6 (cierre, S2 y L5): no se duplicó la hoja 2. `lib/elec3-doc.mjs` expone ahora `sheet2Rows()` y
`sheet2DifferentialRows()`, que son la única fuente del orden etiqueta-valor y de las tres filas de
diferencial; el `.doc` y `lib/elec3-xlsx.mjs` los consumen. La salida del `.doc` no cambia: los bytes
del documento de prueba son idénticos antes y después del cambio (sha256 `18cf2cfd…` en castellano y
`4883fbff…` en catalán, mismos tamaños de 16384 bytes). `lib/elec3-pdf.mjs` no se tocó; sus bytes no
son reproducibles entre dos ejecuciones (jsPDF sella la fecha de creación), así que la comprobación de
sus 58 líneas de test sigue siendo la que fija su contenido.

L7 (S3 y S4, decisión de implementación): una fórmula se escribe solo cuando su resultado coincide con
el número que imprime el documento; si no coincide —un documento heredado, un `momentKwM` que no es
`potencia × longitud`, o una potencia máxima declarada distinta de `IGA · 230 / 1000`— la celda lleva
el valor. Cada fórmula viaja con su valor cacheado, así el libro se abre mostrando exactamente los
números del documento. Son fórmulas solo `moment` (`=C*G` de la propia fila), `caigudaTotal` de cada
circuito (`=I*fila + I*fila DI`) y `potenciaMaximaAdmisibleKw` (`=B*fila IGA*230/1000`); el total de
la fila DI suma la caída de la LGA, que no es una celda de la hoja, y por eso va como valor.

L8 (evidencia, S1-S6): `tests/elec3-xlsx.test.mjs` (14 casos) lee los bytes con SheetJS y comprueba las
dos hojas `ELEC-3` y `ELEC-3 hoja 2`, el orden y los anchos de las 19 columnas, una fila por línea,
cada valor del documento, las tres fórmulas con sus operandos y el resultado recalculado, que `seccio`
e `intensitat` son valor sin fórmula, el nombre del archivo, el botón del visor y la ayuda. `pnpm
typecheck` pasa y `pnpm test` cierra con 918 casos en verde.

L9 (deuda anotada, fuera de la superficie de esta tarea): el pie del diccionario
(`lib/elec3-i18n.mjs`, `footer`) todavía dice «Descargas: PDF y Word (.doc).» y el visor de la hoja 2
imprime ese texto. Mencionar el `.xlsx` ahí exige editar `lib/elec3-i18n.mjs`, que esta tarea no
alcanza: queda para el pedido que lo incluya.

L6 (pedido del usuario, literal): «me gusta, pero quisiera qne en caida de tensin parcial tambien de la
formula, no solo el valor». Reescribe el segundo punto de S3.

L7 (decisión técnica): la caída parcial no se puede escribir como fórmula con literales porque depende
de la tensión, la conductividad (que el proyecto puede sobrescribir por derivación), el cos φ y el
factor de sistema (2 en monofásica, √3 en trifásica). Por eso la hoja lleva un **bloque de parámetros**
con esos valores y las fórmulas lo referencian con referencia absoluta. Cuando una fila no pueda
reproducir el valor impreso con esos parámetros —porque el dato no está en la hoja— la celda vuelve a
ser valor: la guarda de S4 manda sobre la ambición de S3.

L10 (S3 parcial y S4, implementación): `caigudaParcial` de cada fila es ahora
`=(k·I·cosφ·L·100)/(γ·S·U)` con `I`, `L` y `S` de la propia fila y los cuatro parámetros en
referencia absoluta. La identidad se comprobó contra el motor antes de escribirla: la caída de la DI es
`dropPercentAt` (por potencia) y la de los circuitos, la de `housingCircuitSizing` (por intensidad); las
dos se escriben igual porque `ratedCurrent = P / (currentFactor · U · cos φ)`, así que la primera es
`k · I · cos φ · L · 100 / (γ · S · U)` con la intensidad que imprime la hoja (la de cálculo de la DI y
el PIA en los circuitos). El bloque va debajo de la tabla, en las columnas TRAM y carga simultánea, con
una fila en blanco de separación: no agrega columnas ni filas a la tabla y no cambia los 19 anchos.

L11 (S4, qué quedó como fórmula y qué no): el bloque toma sus valores del resultado del motor, nunca de
un literal —`voltageV` y `gamma` del resultado de `sizeLine`, el cos φ de la línea y el factor de
sistema de la vuelta por `NOMINAL_VOLTAGE` (`lib/line-state.mjs`), que es la tabla con la que el motor
fija la tensión—. Con eso quedan como fórmula:
 - la DI y los circuitos de una vivienda monofásica con PVC (230 V, 48 m/(Ω·mm²), cos φ 1, k 2), que es
   el caso corriente: el bloque coincide con el que usa la ITC-BT-25 para los circuitos;
 - la DI de una vivienda trifásica o con otra conductividad, porque el bloque es el de su línea.
Quedan como **valor**, con el número del documento intacto:
 - los circuitos cuando la DI es trifásica (400 V, √3) o declaró otra conductividad (XLPE 44): el motor
   los calcula a 230 V con 48, que no son los parámetros del bloque;
 - toda la hoja cuando el documento no trae `gamma`/`voltageV` en el resultado de la DI (documentos
   heredados y resultados escritos a mano) o la fila tiene un operando pendiente;
 - una fila cuya caída impresa no es esa aritmética, por ejemplo un cos φ de línea distinto de 1.
Se probó con los dos caminos: la vivienda monofásica deja fórmulas en las tres filas del caso de prueba
y la trifásica con XLPE deja fórmula en la DI y valor en el circuito.

L12 (deuda anotada, fuera de la superficie de esta tarea): los rótulos del bloque de parámetros («Tensión
U (V)», «Conductividad γ (m/Ω·mm²)», «cos φ», «Factor de sistema k») viven en `lib/elec3-xlsx.mjs`
porque `lib/elec3-i18n.mjs` no está en la superficie de esta tarea; el día que el diccionario los traiga,
la constante `ELEC3_XLSX_PARAMETERS` se reemplaza por su lectura y la hoja queda bilingüe como el resto.

L13 (evidencia): `tests/elec3-xlsx.test.mjs` (18 casos) arma el documento con el motor —`sizeLine` con la
entrada de `lineInputFromState` y `housingCircuitSizing`— y recalcula cada fórmula evaluándola con las
celdas del libro (un evaluador mínimo de `+`, `-`, `*`, `/`, paréntesis y referencias, relativas o
absolutas) contra el número que imprime `Elec3Document`: la DI, un circuito, el caso trifásico con XLPE
y la fila que cae al valor. `lib/elec3-doc.mjs` y `lib/elec3-pdf.mjs` no se tocaron: leen campos
conocidos del documento, así que el `.doc` y el PDF no cambian.
