# ELEC-3 en .doc (Word 97-2003) con los valores completados

Objetivo: desde la vista ELEC-3 de la pestaña Cuadros, descargar la memoria como un `.doc`
real (Word 97-2003 binario, OLE/CFB) que respete el formato del impreso oficial
`public/MemoriaTecnicaELEC3.doc` (modelo G146NSIN-157-00) con las celdas completadas desde
el proyecto abierto.

Rama: `feat/elec3-doc` · Entrega: commits por unidad de trabajo · Runner: `pnpm test`,
`pnpm typecheck`, `pnpm build`.

## Specs

S1. Texto del usuario, pedido original:

> podemos dentro de cuadros , en elec-3 descargar en .doc que respete el formato de @public/MemoriaTecnicaELEC3.doc . quisiera que sea el mismo formato del archivo con los valores completados

S2. El diálogo ELEC-3 ofrece una descarga que produce un archivo `.doc` **real**: byte de
cabecera OLE/CFB (`D0 CF 11 E0 A1 B1 1A E1`), no un PDF ni un `.docx` renombrado.

S3. El documento respeta el formato del impreso: hoja A4 horizontal (841,9 × 595,3 pt) con
los márgenes del original (36 pt izquierda/derecha/inferior, 63,8 pt superior); cabecera
con el modelo; la tabla de la hoja 1 con las 19 columnas del modelo, dos filas de cabecera
y una fila por línea (DI + circuitos); la línea de OBSERVACIONES/IP; y la hoja 2 con los
campos administrativos y las tres filas de diferencial.

S4. Los valores salen del **mismo** `Elec3Document` que pinta la vista y que exporta
`buildElec3Pdf`: no hay una segunda fuente de datos ni recálculo.

S5. Una celda que la app no conoce se imprime con guion (`—`), nunca con `0` ni con un valor
supuesto. Los números usan el formato de `es-ES` (`Intl.NumberFormat`, hasta 2 decimales).

S6. Los rótulos salen del diccionario `ELEC3_TEXT[locale]` (`es` por defecto, `ca` disponible).

S7. Verificación: `pnpm test`, `pnpm typecheck` y `pnpm build`; el test nuevo lee los bytes
generados con el lector de `doc-codec` y comprueba cabecera, estructura y valores.

## Tasks

- [x] T1 (S2, S7): agregar `doc-codec` (MIT, escritor de `.doc` 97-2003 puro JS) y escribir el
  test RED de `lib/elec3-doc.mjs`.
- [x] T2 (S3-S6): `buildElec3Doc({ document, text, dwellingLabel })` → `Uint8Array` con las dos
  hojas y `elec3DocFileName(label)`.
- [x] T3 (S2, S3): botón «Descargar .doc» en `components/elec3-preview.tsx`, con import dinámico
  del módulo y descarga por Blob.
- [x] T4 (S4-S6): actualizar el pie del diálogo (ya no es solo vista de pantalla) y verificación
  completa.

Ruta: inline. Cambio grande por dependencia nueva (item 5), sin writers paralelos.

## Log

L1 (usuario, verbatim): «podemos dentro de cuadros , en elec-3 descargar en .doc que respete el formato de @public/MemoriaTecnicaELEC3.doc . quisiera que sea el mismo formato del archivo con los valores completados»

- Exploración: la vista ya tenía «Descargar PDF» (`lib/elec3-pdf.mjs`, jsPDF, 2 páginas A4).
  El impreso oficial (`public/MemoriaTecnicaELEC3.doc`) se leyó con `doc-codec`: una sola
  sección A4 horizontal 841,9 × 595,3 pt, márgenes 36/36/36/63,8 pt; hoja 1 = tabla de 23
  filas × 22 columnas (cabeceras agrupadas), tabla de OBSERVACIONES; hoja 2 = tabla de 15
  filas × 21 columnas.
- Elección de escritor: un `.doc` binario real no se puede generar con jsPDF ni con `xlsx`.
  `doc-codec` (MIT, ESM puro, sin dependencias de Node) escribe `.doc` 97-2003 reales con
  tablas, bordes, `colSpan`, saltos de página y metadatos; verificado en este equipo:
  escribe bytes `D0 CF 11 E0…` y su propio lector recupera párrafos, tablas y valores.
  Limitación asumida: el escritor **no** escribe `rowSpan` (merged vertical); el diseño de la
  hoja 1 usa solo `colSpan` en la fila de grupos y una segunda fila con las 19 subcabeceras.
  Otra limitación: 21 columnas por fila como máximo (19 del modelo entran con bordes).
- `doc-codec` se importa de forma dinámica en el handler del botón para no cargarlo en el
  bundle inicial.
- T1-T2 cerrados en `709ea79` (dependencia + `lib/elec3-doc.mjs` + 7 tests). Verificación
  observada: `node --test tests/elec3-doc.test.mjs` 7/7; el archivo generado se abrió con
  `textutil` de macOS (lector ajeno) como «Composite Document File V2» con las dos hojas y
  los valores.
- T3-T4 cerrados: botón «Descargar .doc» junto al PDF, import dinámico y descarga por Blob;
  el pie del diálogo y la ayuda ya nombran las dos descargas. Suite completa 825/825,
  `tsc --noEmit` limpio y `next build` correcto.
- Límite asumido y documentado: el escritor no escribe fusiones verticales; la cabecera de
  la hoja 1 usa `colSpan` en la fila de grupos y una segunda fila con las 19 subcabeceras.
