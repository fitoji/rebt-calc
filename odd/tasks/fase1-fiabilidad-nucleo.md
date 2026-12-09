# Fase 1 · Fiabilidad del núcleo

Feature: cerrar los seis hallazgos del §2 de la auditoría externa del commit `7701a9a` —tablas de
aluminio, previsión IRVE con cero plazas, clasificación de inspecciones, referencias normativas
desactualizadas, corrección silenciosa de entradas y pérdida silenciosa de datos— más la promesa de
privacidad que contradice la analítica de producción.

## Specs

S1. §2.1 · Un conductor de aluminio nunca se dimensiona con una tabla de cobre. Cuando la
combinación de material, método y sistema no está tabulada para aluminio, la línea declara el caso
no cubierto y no entrega sección; no recurre a la tabla de cobre de la ITC-BT-19.

S2. §2.2 · P5 es 0 cuando el proyecto no declara plazas de aparcamiento, sea cual sea la opción de
cálculo de recarga elegida. Hoy la opción del 10 % impone una plaza con `Math.max(1, …)` y genera
3.680 W sin ninguna plaza. La instrucción que se aplica es la ITC-BT-10 §5.2: «La previsión de cargas
para la carga del vehículo eléctrico se calculará multiplicando 3.680 W, por el 10 % del total de las
plazas de aparcamiento construidas.»

S3. §2.2 · El 10 % de la ITC-BT-10 §5.2 no publica regla de redondeo: el redondeo hacia arriba es un
criterio de proyecto y así se declara donde el usuario lo lee, junto al número de plazas consideradas.
Con plazas declaradas, el criterio nunca baja la previsión por debajo del 10 %.

S4. §2.4 · La documentación normativa deja de afirmar lo que la instrucción desmiente. La ITC-BT-10
contiene hoy el apartado 5 «Previsión de cargas de las instalaciones de estacionamiento con
infraestructura para la recarga de los vehículos eléctricos en viviendas de nueva construcción», con
5.1 (viviendas unifamiliares) y 5.2 (plazas colectivas), incorporado por la disposición final 4.ª del
RD 1053/2014 con efectos desde el 30/06/2015. Son apartados posteriores: 6 «Previsión de cargas» y
7 «Suministros monofásicos». `docs/fuentes-normativas.md` se corrige en consecuencia y el test que
congelaba la negación falsa se invierte en una aserción positiva.

S5. §2.4 · Las citas de la interfaz, el modo didáctico, la ayuda y los informes nombran la ITC-BT-10
§5.2 como fuente de la previsión de potencia de recarga. La Guía-BT-52 y su Anexo 2 se siguen citando
como guía de aplicación de la ITC-BT-52, no como fuente única del 10 %.

S6. §2.3 · La hipótesis «potencia instalada ≈ potencia total prevista P» en las inspecciones ITC-BT-05
a y d se documenta donde se lee el veredicto y en `docs/fuentes-normativas.md`. No cambia el cálculo.

S7. §2.3 · La inspección de recarga (grupo h de ITC-BT-05) se decide con el propio criterio de
proyecto de la ITC-BT-04 §3.1 z, no con el veredicto general del edificio. Una recarga que exige
proyecto se inspecciona aunque el edificio solo necesite memoria técnica, y al revés.

S8. §2.3 · La exención de la ITC-BT-05 c para aparcamientos de menos de 25 plazas se aplica con datos
del modelo y se documenta su alcance, sin heredarla de la semántica de otro módulo.

S9. §2.5 · Una entrada no finita, negativa o fuera de rango físico no produce un resultado de
dimensionamiento: la comprobación se detiene y explica el motivo. Cero válido (por ejemplo, cos φ
declarado) se distingue de dato ausente.

S10. §2.5 · cos φ fuera del intervalo admisible se rechaza con un aviso propio, en vez de corregirse
en silencio con `Math.max()`.

S11. §2.6 · El guardado declara su estado real —guardado, pendiente o error— y un fallo de
almacenamiento ofrece descarga JSON de emergencia del proyecto. El técnico nunca ve «guardado» sobre
un almacenamiento que rechaza los datos.

S12. §2.7 · Producción no carga analítica: `@vercel/analytics` deja de estar en el layout y en las
dependencias, y ningún texto de producto promete privacidad que el código contradiga.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S4, S5 | `docs/fuentes-normativas.md`, citas de interfaz y ayuda | `f7d0c07` |
| T2 | S2, S3 | `lib/irve-forecast.mjs` + `components/load-calculator.tsx` | `3f4ecb6` |
| T3 | S1 | `lib/guide-tables.mjs`, `lib/line-sizing.mjs` | `91ef8c9` |
| T4 | S6, S7, S8 | `lib/inspection.mjs`, `lib/project-documentation.mjs`, `app/requisitos/page.tsx`, `components/documentation-panel.tsx` | `59cbb6d` |
| T5 | S9, S10 | `lib/line-input-validation.mjs`, `lib/line-sizing.mjs` | `7f170d0` |
| T6 | S11 | `lib/calculator-storage.mjs`, `components/load-calculator.tsx` | `6889f3b` |
| T7 | S12 | `app/layout.tsx`, `package.json`, `PRODUCT.md` | `f9aff47` |

Slice boundary: la rama `feat/fase1-fiabilidad-nucleo` acumula ~1108 líneas autoradas en 7 commits,
por encima del presupuesto de revisión de ~400 líneas por unidad. Los cortes naturales para publicar
son **T1–T3** (motor y normativa), **T4–T5** (inspección y validación) y **T6–T7** (persistencia y
privacidad); la forma de entrega la decide el usuario.

## Log

L1 (pedido del usuario, literal): «/Users/fitoji/Downloads/auditoria-rebt-calc.md revisa esta
auditoria y empezemos a implementarla»

L2 (decisión del usuario): alcance de esta feature = «Fase 1 completa (los 6 hallazgos del §2)».

L3 (decisión del usuario, §2.3): «Mantener la prevista y documentar la hipótesis» para la potencia
instalada de las inspecciones ITC-BT-05 a y d.

L4 (decisión del usuario, §2.7): «Desactivarla: sin analítica en producción».

L5 (evidencia normativa, texto consolidado del BOE, RD 842/2002 con la modificación del RD
1053/2014): la ITC-BT-10 §5 se titula «PREVISIÓN DE CARGAS DE LAS INSTALACIONES DE ESTACIONAMIENTO CON
INFRAESTRUCTURA PARA LA RECARGA DE LOS VEHÍCULOS ELÉCTRICOS EN VIVIENDAS DE NUEVA CONSTRUCCIÓN», con
§5.1 «Viviendas unifamiliares… se considerará grado de electrificación elevado» y §5.2 con el texto
literal de S2. El bloque cierra con «Se modifica, con efectos de 30 de junio de 2015, por la
disposición final 4 del Real Decreto 1053/2014». Los apartados 6 y 7 son «Previsión de cargas» y
«Suministros monofásicos».

L6 (evidencia del código, previa a T1): `docs/fuentes-normativas.md` afirmaba que la ITC-BT-10 no
contiene el §5.2 y que el apartado 5 se titula «Previsión de cargas» (numeración anterior a 2015);
`tests/source-notes.test.mjs:33` lo congelaba con
`assert.doesNotMatch(irve, /ITC-BT-10 §5\.2/, 'the guide is not an ITC-BT-10 clause')`.

L7 (evidencia del código, previa a T2): `components/load-calculator.tsx:526` calcula
`irveOption === 3 ? Math.max(1, Math.ceil(parking * 0.1)) : parking`, así que con 0 plazas y la opción
del 10 % la previsión arranca en una plaza.

L8 (evidencia del código, previa a T3): `lib/line-sizing.mjs` `baseCurrent()` cae a
`admissibleCurrent(section, input.variant)` cuando la guía no tabula la combinación y la instalación no
es enterrada; esa tabla es, por su propio encabezado, «Admissible currents and correction factors for
copper conductors, ITC-BT-19» y su variante no lleva material. La rama enterrada sí lo recibe.

L9 (evidencia del código, previa a T4): `lib/inspection.mjs` decide el grupo h con
`irvePower > 0 && requiresProject`, donde `requiresProject` es el veredicto general de ITC-BT-04,
aunque `lib/project-documentation.mjs` ya calcula `irveRequiresProject` con las reglas de §3.1 z.

L10 (evidencia del código, previa a T6): `lib/calculator-storage.mjs:875` envuelve `setItem` en un
`catch {}` vacío con el comentario «Storage can be unavailable or full; the calculator remains usable
in memory».

L11 (evidencia, T3): el diff toca `baseCurrent` y `guideAdmissibleCurrent`. Diferencial contra
`main` en `mktemp -d` sobre 864 combinaciones (rol × material × sistema × instalación × método ×
aislamiento × potencia × sección fijada): **0 diferencias en cobre**; las diferencias en aluminio son
exactamente los casos que leían una tabla de cobre (LGA en aire con método C o E, LGA monofásico, DI en
aire y DI enterrada de tres hilos con sección de la tabla de cobre).

L12 (evidencia, T5): el bloqueo se implementa no generando candidatos, para no cambiar el tipo del
resultado que consumen la tarjeta, el ELEC-3 y el PDF; un `chosen` anulable propagaba `number | null`
a diez sitios de `components/load-calculator.tsx`.

L13 (decisión de proceso): el escritor delegado no pudo prepararse en este repositorio («Writer
repository preparation was unavailable»), así que T4 se completó inline. Los siete commits se
verificaron con `node --test "tests/*.test.mjs"` (1063 pruebas) y `npx tsc --noEmit` limpio.

L14 (decisión del usuario, cierre): los commits se hacen tranquilos, sin recortar la rama en PRs
encadenados; la entrega queda como `feat/fase1-fiabilidad-nucleo` con sus 8 commits. Lo que la
auditoría deja pendiente —§3, §5, §9, §10 y la comprobación de tráfico saliente en producción del
§2.7— queda anotado para features futuras en `docs/auditoria-rebt-calc-pendiente.md`.
