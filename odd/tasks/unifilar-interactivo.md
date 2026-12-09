# Unifilar interactivo · F1 + F2

Feature: convertir el esquema unifilar en un esquema que se pueda **inspeccionar** —seleccionar un
elemento y leer su cálculo— sin dejar de ser una función del motor. La geometría sale del módulo puro
en una escena, y la selección vive solo en la interfaz.

## Specs

S1. `buildUnifilarScene({ lga, derivations, installationType })` es puro, no toca el DOM y devuelve la
lámina completa: `width`, `height`, el embarrado y un nodo por elemento dibujado (origen, contador,
protección, diferencial y receptor de cada derivación) con su caja `{ x, y, width, height }` y si es
seleccionable. Las posiciones de columna y de dispositivo salen del módulo: ningún componente calcula
geometría propia.

S2. El refactor no mueve la lámina. Las coordenadas visibles son las mismas que hoy —`meterY =
busY + 40`, `inY = busY + 84`, `rcdY = inY + 40`, `loadY = rcdY + (diferenciales > 1 ? 58 : 48)`— y el
ancho sigue siendo `diagramWidth(derivaciones.length)`. Una prueba numérica lo fija.

S3. Los elementos seleccionables —acometida/LGA, protección y receptor de cada derivación— son
controles de teclado: `role="button"`, foco visible, Enter y Espacio seleccionan, Escape suelta, y
`aria-pressed` refleja el estado.

S4. Al seleccionar, la lámina muestra el detalle técnico de ese elemento con los números del cálculo:
potencia, tensión, cos φ, longitud, sección, `In`, cable, ΔU y los avisos de esa línea con su mensaje.
No se recalcula nada: se lee `result`.

S5. El detalle vive debajo de la lámina, con un encabezado que nombra el elemento; se lee sin puntero y
sin zoom. Sin selección no hay detalle.

S6. La selección es estado de la interfaz: no entra en el proyecto, ni en el snapshot de `/requisitos`,
ni en el JSON exportado.

S7. La lámina y su selección se anuncian a un lector de pantalla: el contenedor describe la escena, cada
control tiene nombre accesible que incluye su rótulo y su protección, y el detalle se anuncia como
región con su encabezado.

S8. La leyenda de tipos y el resto del panel no cambian.

S9. La lámina se amplía sin encogerse por debajo de su tamaño natural: 100 %, 125 %… hasta 300 % en
escalones, con controles nombrados, el nivel anunciado y el botón deshabilitado en cada extremo. El
zoom multiplica el ancho y el alto del SVG dejando el `viewBox` intacto, así que las cajas de la escena
siguen sirviendo para la capa de interacción sin conversión.

S10. El esquema se descarga como SVG suelto clonando la lámina viva, nunca redibujándola: el archivo no
puede describir una instalación distinta de la que se está viendo. El export escribe en el propio
archivo el valor resuelto de los tokens que la lámina pinta en línea, porque un SVG fuera de la
aplicación no hereda su hoja de estilos.
S11. La numeración de los elementos sale del orden de la escena, así que la lámina, el detalle y el
archivo exportado nombran el mismo elemento igual.

S12 bis. Cada aviso del motor de líneas lleva el `elementId` de la línea que lo causó —`origin` para la LGA
y el id de la derivación para cada DI— y la lámina marca ese nodo con una insignia y lo dice en su nombre
accesible. Un aviso sin elemento, o de un elemento que no está en la escena, no se pinta.
S12. La interacción tiene prueba de comportamiento real: Playwright abre el esquema, alcanza sus
controles, selecciona con Enter y Espacio, suelta con Escape, lee el detalle y mueve el zoom. En local
usa el Chrome instalado; en CI, el Chromium que instala el propio Playwright. El fixture es un proyecto
guardado por la aplicación, así que la prueba cubre además que un proyecto guardado siga cargando.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1, S2 | `lib/unifilar.mjs`: `derivationSlots` + `buildUnifilarScene` | `tests/unifilar-scene.test.mjs` (8 pruebas) |
| T2 | S2 | `components/unifilar-diagram.tsx` consume la escena | mismo commit |
| T3 | S3, S7 | capa de interacción sobre las cajas de la escena | `tests/unifilar-interaction.test.mjs` (5 pruebas) |
| T4 | S4, S5, S6 | `NodeDetail` debajo de la lámina | mismo commit |
| T5 | S9 | `stepZoom` + controles de la lámina | `tests/unifilar-zoom.test.mjs` (7 pruebas) |
| T6 | S10 | `unifilarSvgTokenNames`, `svgStyleBlock` + export de la lámina | `tests/unifilar-export.test.mjs` (4 pruebas) |
| T7 | S12 | `playwright.config.ts`, `e2e/`, CI | `e2e/unifilar.spec.ts` (7 pruebas, un fixture con incumplimiento) |
| T8 | S12 bis | `unifilarIssueCounts` + `elementId` en los avisos + insignia | `tests/unifilar-issues.test.mjs` (7 pruebas) |

## Log

L1 (pedido del usuario, literal): «como pdriamos implementar del unifilar interactivo?»

L2 (decisión del usuario): «Arrancar por F1 + F2: modelo de escena y selección».

L3 (alcance acordado en la propuesta): F1 = `buildUnifilarScene` puro y testeado; F2 = selección con
`selectedId`, teclado y panel de detalle. Zoom/paneo (F3), marcas de incumplimiento por nodo (F4) y
numeración/export (F5) quedan para cortes posteriores; F4 exige que cada aviso lleve un `elementId`
estable, que hoy no tiene.

L4 (evidencia del código): `lib/unifilar.mjs` ya es puro y expone `columnX`, `diagramWidth`, `busEndX`,
`polesFor`, `differentialsFor`, `differentialDevicesFor` y `UNIFILAR_LAYOUT`. `components/
unifilar-diagram.tsx` dibuja `OriginColumn → Busbar → DerivationColumn[]` y calcula las cuatro alturas
de la columna dentro del componente; esa es la geometría que sube al módulo.

L5 (decisión técnica): el detalle no necesita el trabajo de F4 porque el resultado de cada línea ya
viaja con sus `issues`. La marca sobre el nodo sí lo necesita, y por eso queda fuera de este corte.

L6 (decisión técnica, T2): la capa de interacción se dibuja como rectángulos
transparentes generados desde `scene.nodes`, encima del dibujo. Así el refactor no
reescribe las 150 líneas de JSX de la columna y la coordenada visible no puede cambiar: la
escena se probó contra los números que el componente tenía escritos.

L7 (límite declarado): la selección es comportamiento de navegador. `tests/unifilar-interaction.test.mjs`
fija el contrato del código (rol, teclado, ARIA, ausencia de persistencia), **no** el comportamiento.
La verificación real del foco y de la selección con teclado necesita Playwright, que el repo todavía no
tiene: es deuda declarada del §10 de la auditoría.

L8 (pendiente para F4): las marcas de incumplimiento sobre el nodo necesitan que cada aviso lleve un
`elementId` estable. Hoy los avisos de `line-sizing` llevan `targetTab` y el componente les agrega un
`subject` con el rótulo, así que el detalle sí puede mostrar los avisos de la línea, pero el esquema
todavía no puede pintarlos en el nodo correcto.

L9 (decisión técnica, T5): el zoom **no** secuestra `Ctrl`+rueda. React adjunta el listener de `wheel`
como pasivo, así que `preventDefault` no es fiable ahí, y el zoom del navegador es una salida de
accesibilidad que no conviene reemplazar. Quedan los tres controles con nombre y el nivel anunciado.

L10 (límite, T5): igual que la selección, el zoom es comportamiento del navegador. Las pruebas fijan el
contrato —escalones, extremos, caja ampliada, controles— y no el foco ni el clic reales.

L11 (decisión técnica, T6): el export **clona el SVG vivo** con `cloneNode` en lugar de construir una
segunda cadena de dibujo. Un generador paralelo habría sido el modo más rápido de que el PDF, la pantalla
y el archivo se desincronizaran, que es justo lo que la auditoría prohíbe. Lo único que se agrega es un
`<style>` con los tokens resueltos, y solo se escriben variables CSS con el valor saneado.

L12 (límite, T6): el comportamiento del botón —descarga real, apertura del archivo en un visor— no se
puede verificar en `node --test`. Se fijan el contrato del código y las dos funciones puras
(`unifilarSvgTokenNames`, `svgStyleBlock`), que son las que pueden tener errores propios.

L13 (incidente, T7): la primera corrida de Playwright quedó esperando selectores para siempre. La página
se quedaba en «Cargando datos guardados…» porque el origen era `127.0.0.1`: Next bloquea los recursos
de desarrollo de otro origen, el HMR no conectaba y React nunca hidrataba. **No era Playwright.** Con
`localhost` hidrata y las seis pruebas pasan; queda escrito en `playwright.config.ts`.

L14 (evidencia, T7): `@playwright/test@1.65.2` espera chromium v1255, que ya estaba en
`~/Library/Caches/ms-playwright`: la corrida local no descarga nada. El paquete es CommonJS, así que
`import.meta` no está disponible en los specs y las rutas se resuelven desde `process.cwd()`.

L15 (deuda que queda): el marcado de incumplimientos sobre el nodo (F4) sigue pendiente porque los
avisos de `line-sizing` no llevan un `elementId` estable. El detalle ya los muestra, y la selección y el
zoom ya tienen prueba de comportamiento.

L16 (F4, T8): el marcado por nodo necesitaba el `elementId` que los avisos no tenían. Se agregó en
`issue()`, `sizeLine()` lo hereda de la línea y `lineInputFromState` lo resuelve —`origin` para la LGA,
el id de la derivación para cada DI—. `unifilarIssueCounts` es puro y no pinta un aviso huérfano.

L17 (evidencia, T8): el primer fixture de incumplimiento usaba 300 m y **no fallaba**: el motor subía a
150 mm² y la caída quedaba en 0,91 %. Con 1 500 m ninguna sección normalizada cumple el 1 % y el aviso
aparece. Es la misma lección del §10 de la auditoría: un caso de prueba tiene que fallar de verdad antes
de servir.
