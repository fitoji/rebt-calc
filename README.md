# Electro-cálculos · Previsión de cargas (ITC-BT-10)

Calculadora web **open source** para calcular la **previsión de cargas eléctricas** de un edificio en **baja tensión** y dimensionar sus líneas, conforme al **REBT** (Reglamento Electrotécnico de Baja Tensión, España).

Módulos en la misma app:

- **Previsión de cargas** — ITC-BT-10, desglose P1–P5 y total del suministro.
- **LGA** — Línea General de Alimentación, ITC-BT-14, con la centralización de contadores (ITC-BT-16).
- **DI** — Derivación Individual, ITC-BT-15.
- **Cuadros** — DGMP de la vivienda (ITC-BT-25) y cuadro interior de locales y servicios generales (ITC-BT-19).
- **Esquema** — unifilar del edificio con los símbolos de la UNE-EN 60617, dibujado con los resultados ya calculados.
- **Administrativos** — datos del instalador, del titular y del emplazamiento para el ELEC-3 (memòria tècnica). Lo que es de cada vivienda —número, piso, puerta, superficie y resistencia de tierra— se declara en **Cuadros**, junto a su cuadro, y cada vivienda hereda del proyecto sólo lo que no declara.
- **Proyectos** — lista de proyectos guardados en este navegador (SQLite con sql.js en IndexedDB): crear, renombrar, duplicar, eliminar y cambiar el activo, con autoguardado, copia `.db` y carga de `.db` o JSON.

Pensada para instaladores, ingenieros y proyectistas: cargás los datos del proyecto y obtenés potencias y secciones al instante, sin hojas de cálculo frágiles. Todo corre en el navegador: **ningún dato sale del equipo**.

## Índice

- [Quick path](#quick-path)
- [Interfaz](#interfaz)
- [Qué calcula](#qué-calcula)
- [Cálculos](#cálculos)
- [Formatos de exportación](#formatos-de-exportación)
- [Persistencia](#persistencia)
- [Sistema de color](#sistema-de-color)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Knowledge graph](#knowledge-graph)
- [Pruebas](#pruebas)
- [Desarrollo](#desarrollo)
- [Contribuciones](#contribuciones)
- [Aviso legal](#aviso-legal-y-responsabilidad)
- [Licencia](#licencia)
- [Enlaces](#enlaces)

---

## Quick path

1. Clona e instala las dependencias:

   ```bash
   git clone https://github.com/fitoji/rebt-calc.git
   cd rebt-calc
   pnpm install
   ```

2. Levanta el servidor de desarrollo:

   ```bash
   pnpm dev
   ```

3. Abre [http://localhost:3000](http://localhost:3000). La primera vez, un diálogo te ofrece **Cargar 4 proyectos de ejemplo** o **Empezar vacío**; elige uno y edita cualquier campo: el resultado se recalcula en tiempo real.

4. Antes de tocar el motor de cálculo:

   ```bash
   pnpm test     # suite completa (node:test)
   ```

---

## Interfaz

- **Pestañas** con identidad de color propia: Resumen, Previsión de cargas (marca), LGA (verde), DI (violeta), Cuadros (violeta), Esquema (ámbar), Administrativos (marca) y Proyectos (teal-600). El color se repite en el borde de las cards y en el punto de la pestaña activa.
- **Cabecera con referencia normativa dinámica**: muestra `ITC-BT-10`, `ITC-BT-14`, `ITC-BT-15`, `ITC-BT-25 / 19`, `ITC-BT-14 / 15 / 25` o `ITC-BT-03` según la pestaña abierta.
- **Esquema unifilar**: la pestaña `Esquema` dibuja acometida, embarrado y una columna por derivación con los símbolos de la UNE-EN 60617, leyendo el resultado que ya calculó cada línea. La lámina se desplaza en horizontal y adapta sus colores al tema claro y oscuro.
- **Panel de resultado** por módulo: en previsión, el total y el desglose P1–P5; en LGA y DI, la sección normalizada, la intensidad y los avisos de incumplimiento.
- **Documentación exigible (ITC-BT-04)**: la pestaña de previsión cierra con una card para los datos que no salen de las cargas —potencia de alumbrado exterior, potencia de piscinas y fuentes y nueve criterios de sí o no— y la página **Requisitos del proyecto** (`/requisitos`) los clasifica y devuelve el veredicto: **proyecto** o solo **memoria técnica de diseño**. No es una lista de comprobación: se calcula con la previsión del edificio.
- **Nota de fuente en cada card**: el apartado del BOE del que sale el criterio, con enlace al texto consolidado. Se puede ocultar desde *Parámetros de cálculo* («Leyendas en el pie de cada card»).
- **Unidades de potencia**: vatios o kilovatios, desde *Parámetros de cálculo*. Cambia cómo se escriben y se ven las potencias (formularios, tarjetas, PDF e informes), no el cálculo: el proyecto guardado, el motor y el JSON exportado siguen en vatios, y las fórmulas del modo didáctico se escriben en vatios.
- **Membrete del proyecto**: la card de datos de la memoria muestra en miniatura el logo y el nombre de empresa tal como saldrán en el PDF.
- **Proyectos**: la pestaña final administra los proyectos guardados en este navegador (Nuevo proyecto, Guardar ahora, Abrir, Renombrar, Duplicar, Eliminar, Descargar copia `.db`, Exportar JSON). La sección **Proyecto y salidas**, al pie de la pestaña, reúne Cargar proyecto (`.db` o `.json`), Cargar ejemplo, Descargar datos en cuatro formatos y Limpiar.
- **Modo día/noche**: botón en la cabecera; la preferencia se guarda y se aplica antes del primer pintado, sin parpadeo. El sistema operativo no cambia el tema por su cuenta.
- **Borde eléctrico en modo didáctico**: una única capa 2D dibuja el contorno animado de las tarjetas de la pestaña activa (intro que recorre el borde, hebras dentadas, núcleo blanco caliente, arcos y reacción al cursor; respeta `prefers-reduced-motion`). El botón de rayo de la cabecera elige `On`, `Off` o `Solo intro` (por defecto): `Solo intro` reproduce la intro una vez y a los 1 s la borra barriendo del inicio al final; la repite al cambiar de pestaña. La preferencia se guarda en `localStorage`.
- **Accesibilidad**: diálogos de [Base UI](https://base-ui.com/) con foco atrapado, cierre con `Escape`, etiquetas asociadas a cada control (incluidos los de las tablas) y contraste AA verificado por test.

---

## Qué calcula

La previsión se desglosa en cinco bloques (códigos **P1**–**P5**) y suma el total del suministro:

| Código | Concepto        | Criterio de cálculo                                                                 |
|:------:|-----------------|-------------------------------------------------------------------------------------|
| **P1** | Viviendas       | Potencia media por vivienda × **coeficiente de simultaneidad** (según nº de viviendas). Cada fila registra además la **superficie de una vivienda**, un dato informativo que no entra en P1. |
| **P2** | Servicios generales | Ascensores ×1,3, motores a valor nominal con un incremento del 25 % sobre el mayor, otras cargas a nominal y **alumbrado de zonas comunes** (15/8 W/m² portal y 7/4 W/m² escalera, ×1,8 en lámparas de descarga). |
| **P3** | Locales y oficinas | Por fila: comercial/oficina (100 W/m², mínimo 3.450 W) o industria (125 W/m², mínimo 10.350 W). Se toma el **mayor** entre previsión real, W/m² y mínimo por abonado. |
| **P4** | Garajes         | Potencia por superficie según ventilación (**forzada** 20 W/m² o **natural** 10 W/m²), con mínimo de 3.450 W por garaje. Cada fila registra además su **número de plazas**, un dato informativo que no entra en P4. |
| **P5** | IRVE            | Recarga de vehículos eléctricos: todas las plazas (con o sin SPL) o mínimo 10 %. |
| —      | **TOTAL**       | `P1 + P2 + P3 + P4 + P5`                                                            |

La previsión lleva además los **datos de documentación** que la app no puede inferir de las cargas del edificio, en la card **Documentación exigible (ITC-BT-04 §3)**: la potencia de **alumbrado exterior**, la de **piscinas y fuentes** y nueve criterios de sí o no (pública concurrencia, riesgo de incendio o explosión, quirófanos y salas de intervención, locales húmedos/polvorientos/corrosivos, locales mojados, instalación de carácter temporal, máquinas de elevación y transporte, recarga en el exterior y recarga en modo de carga 4). Son datos de documentación, no cargas: **no suman a P1–P5 ni a la potencia total prevista**.

Con ellos, la página **Requisitos del proyecto** (`/requisitos`) responde una sola pregunta: si el edificio exige **proyecto** o basta una **memoria técnica de diseño**, según la ITC-BT-04. Se aplican los grupos del §3.1; si la instalación cae en más de uno gana el criterio más exigente (§3.3) y, si no cae en ninguno, el §4 pide memoria técnica de diseño. Es el mínimo estatal del REBT: cada comunidad autónoma puede añadir requisitos propios de documentación.

La misma página añade el veredicto de **inspección inicial** (ITC-BT-05 §4.1): la lista de instalaciones que se inspeccionan una vez ejecutadas —industriales con proyecto y más de 100 kW instalados, pública concurrencia, riesgo de incendio o explosión de clase I, locales mojados con más de 25 kW, piscinas con más de 10 kW, quirófanos, alumbrado exterior con más de 5 kW y estaciones de recarga que exijan proyecto— evaluada grupo a grupo contra la previsión guardada.

Y para las líneas, cada módulo devuelve:

| Salida | LGA (ITC-BT-14) | DI (ITC-BT-15) |
|--------|-----------------|----------------|
| Intensidad de cálculo `Ib` | trifásica | monofásica |
| Sección por caída de tensión | % máximo configurable | % máximo configurable |
| Sección normalizada adoptada | primera que cumple caída + `Iz`, fijable a mano | ídem, fijable a mano |
| Intensidad admisible `Iz` | de tabla y corregida por agrupamiento | ídem |
| Protección `In` | serie normalizada, con verificación `Ib ≤ In ≤ Iz` | ídem |
| Neutro y PE | — | prefijados desde la sección de fase y editables |

Entre la LGA y la DI, la pestaña de la LGA incluye la card **Formas de contadores** (ITC-BT-16): forma de colocación (individual · CPM, concentrada en un lugar · LGA 0,5 % / DI 1 %, concentrada en más de un lugar · LGA 1 % / DI 0,5 %), conjunto de medida (caja de protección y medida, local, armario, módulos o paneles), tipo de armario, número de contadores y de concentraciones, planta y unidades funcionales, con los requisitos del cuarto a la vista. La card verifica las combinaciones (armario solo hasta 16 contadores por concentración, local obligatorio por encima, interruptor general de maniobra de 160 o 250 A según potencia) y de ella se deriva el supuesto de enlace que fija las caídas de la LGA y de la DI.

La pestaña **Cuadros** tiene dos bloques. El primero muestra el cuadro de mando y protección de cada vivienda: el IGA que fija su escalón de potencia, la potencia máxima admisible, el ICP que implica la potencia contratada y los diferenciales de 30 mA (la ITC-BT-25 exige uno por cada cinco circuitos en ambos grados: 5 circuitos en básica → 1, 10 en elevada → 2), más la protección contra sobretensiones. Debajo despliega la tabla de circuitos de la ITC-BT-25 del grado (nombre, PIA, sección, tubo, máximo de puntos y potencia por toma; C13 si hay recarga de vehículos). C4 puede dividirse en dos o tres circuitos independientes con PIA de 16 A según la nota (8) de la tabla 1: la pareja la elige el proyectista, no hay que pasar a electrificación elevada y no se añade diferencial; los puntos de C4 se reparten entre las ramas sin duplicar la previsión. La sección «Diferenciales · protección y agrupación» permite declarar más dispositivos que el mínimo, asignar a cada uno su tipo (AC/A/F/B), sensibilidad y circuitos propios, y marcar un diferencial selectivo de cabecera; todos los circuitos quedan protegidos a 30 mA, y los 300 mA sólo se admiten aguas arriba, sin circuitos propios, en un dispositivo tipo S; C13 recibe un dispositivo dedicado con tipo B o tipo A + RDC-DD. Los circuitos sin asignar se arrastran desde su chip hasta el diferencial que los protegerá; el selector «Añadir circuito» de cada fila es la alternativa con teclado. La columna Sección es un selector: «Calculada» es la recomendada por la tabla 1 y la caída, y queda siempre marcada. Elegir una sección mayor se propaga al ELEC-3 y al informe; una menor queda en rojo con la causa —mínimo de tabla o caída— y el ELEC-3 sigue usando la recomendada. En modo didáctico, el desarrollo de Cuadros incluye C4, los diferenciales declarados y las secciones elegidas. Con la longitud de cada circuito para verificar la caída al 3 % y adoptar la sección superior cuando la de tabla no alcanza. Más abajo se cargan las estancias con su superficie y longitud y la tabla 2 de la ITC-BT-25 calcula los puntos mínimos de luz y tomas por circuito, con los circuitos que exige cada acumulado. La superficie de la vivienda sale de la previsión de cargas (m² por vivienda) y la card avisa si la suma de estancias la supera. El segundo resuelve el **cuadro interior de un local o de los servicios generales**, que no tienen lista fija de circuitos: se cargan las cargas reales (descripción, uso, potencia y longitud) y cada una se dimensiona con la ITC-BT-19 (3 % en alumbrado, 5 % en los demás usos), la protección `Ib ≤ In ≤ Iz` y el diferencial de 30 mA, con el interruptor general propuesto a partir de la intensidad del conjunto y la potencia del suministro con su IGA.

Valores de referencia (los parámetros de cálculo se editan desde *Parámetros de cálculo*):

- Escalones de potencia de vivienda (ITC-BT-25, tabla A): **básica** 5.750 W (25 A) o 7.360 W (32 A) · **elevada** 9.200 W (40 A), 11.500 W (50 A) o 14.490 W (63 A)
- Locales: mínimo **3.450 W** por abonado · industria **10.350 W** y **125 W/m²**
- Garaje ventilación **forzada**: 20 W/m² · **natural**: 10 W/m²
- Alumbrado: portal **15 W/m²** (incandescencia) / **8 W/m²** (fluorescencia o LED) · escalera **7** / **4 W/m²** · lámparas de descarga **×1,8**
- IRVE: **3.680 W** por plaza
- Conversión CV → W: **735,5 W/CV**

---

## Cálculos

Cada fórmula se implementa una sola vez en `lib/` y la consumen la fila en pantalla, el subtotal, el PDF y los exports. Los valores entre paréntesis son los predeterminados y se editan desde *Parámetros de cálculo*. Cada bloque del formulario cita en su pie el apartado del BOE del que sale el criterio, con enlace al texto consolidado.

### P1 · Viviendas

- `Pmedia = Σ(potencia_i × n_i) / Σ n_i`
- `Cs` sale de la tabla de simultaneidad de la ITC-BT-10 para `n ≤ 21`, o de `15,3 + (n − 21) × 0,5` para `n > 21`.
- `P1 = Pmedia × Cs`
- Cada fila registra la **superficie de una vivienda** (m²/viv.). Es informativa: no interviene en P1 y solo alimenta la tarjeta de superficie construida, que multiplica por el número de viviendas de la fila.

### P2 · Servicios generales

```text
P2 = (Σ ascensores) × 1,3
   + Σ motores
   + (1,25 − 1) × motor de mayor potencia
   + Σ otras cargas
   + alumbrado de zonas comunes
```

- Los motores y las otras cargas entran a valor nominal: la ITC-BT-10 no aplica reducción por simultaneidad a los servicios generales.
- El incremento del 25 % de la ITC-BT-47 se aplica **una sola vez** y solo al motor de mayor potencia.
- Conversión de unidades: `1 CV = 735,5 W`.

#### Alumbrado de zonas comunes

`P base` es la potencia declarada si existe; si no, la superficie por la densidad de la guía ITC-BT-10:

| Fila | Incandescencia | Fluorescencia/LED |
|------|----------------|-------------------|
| Portal y espacios comunes | 15 W/m² | 8 W/m² |
| Caja de escalera | 7 W/m² | 4 W/m² |
| Potencia instalada conocida | solo la potencia declarada | solo la potencia declarada |

`P prevista = P base × 1,8` cuando la lámpara es de descarga (fluorescencia/LED); en incandescencia el factor es 1.

Ejemplo cargado: ascensor 3.680 W → 4.784 W; motor de 1 CV (735,5 W) más 183,9 W de incremento; alumbrado conocido de 1.500 W → 2.700 W. `P2 = 8.403 W`.

### P3 · Locales, oficinas e industrias

`P prevista = max(previsión real, superficie × densidad, mínimo por abonado)`

| Tipo | Densidad | Mínimo por abonado |
|------|----------|--------------------|
| Comercial/oficina | 100 W/m² | 3.450 W |
| Industria | 125 W/m² | 10.350 W |

El tipo se elige por fila, así que un mismo edificio puede sumar locales comerciales y una concentración industrial (varias naves) en el mismo bloque. Una fila sin superficie ni previsión real aporta 0.

### P4 · Garajes

`P prevista = max(superficie × densidad, 3.450 W)`

- Ventilación forzada: 20 W/m² · natural: 10 W/m².
- Una fila sin superficie aporta 0.
- Cada garaje registra su **número de plazas**. Es informativo: no interviene en la fórmula de P4 y solo se suma para mostrar el total de plazas de estacionamiento, que es el dato que la ITC-BT-10 §5.2 usa en el mínimo del 10 % de IRVE.

### P5 · IRVE

`P5 = plazas consideradas × 3.680 W × Cs`

- `Cs = 1` sin SPL · `Cs = 0,3` con SPL.
- Con la opción de mínimo 10 % se consideran `⌈plazas × 0,1⌉` plazas, con las plazas declaradas: sin plazas no hay previsión. El redondeo al alza es criterio del programa, no de la instrucción, y la interfaz lo declara junto al resultado.
- El 10 % es el mínimo reglamentario de **previsión de potencia** y lo publica la ITC-BT-10 §5.2 para vivienda nueva con garaje en régimen de condominio, incorporado por la disposición final 4.ª del RD 1053/2014; el Anexo 2 de la Guía-BT-52 lo reproduce como guía de aplicación. La instrucción no fija regla de redondeo: redondear al alza es criterio de este programa. La **preinstalación de conductos** es otra obligación: el CTE (DB-HE 6) la lleva al 100 % de las plazas en residencial privado. Las opciones «todas las plazas» son una previsión ampliada.

### Total del suministro

`Total = P1 + P2 + P3 + P4 + P5`

### LGA y DI

```text
Ib      = P / (k × U × cos φ)              k = √3 (trifásica) · 1 (monofásica)
ΔUadm   = U × caída_máx / 100
S_caída = (m × P × L) / (γ × U × ΔUadm)    m = 1 (trifásica) · 2 (monofásica)
```

La caída se plantea directamente como sección: al sustituir `I = P / (k × U × cos φ)` en la fórmula de caída, el `cos φ` se cancela. Por eso el trifásico no lleva `√3` en la sección y el monofásico lleva el factor 2 del retorno.

La conductividad `γ` sale del anexo 2 de la Guía Técnica de Aplicación del REBT: se toma la de la temperatura máxima de servicio del conductor, que la ITC-BT-07 fija en 70 °C para el aislamiento termoplástico (PVC → 48 m/(Ω·mm²)) y 90 °C para el termoestable (XLPE/EPR → 44). La LGA va siempre a 44 porque la ITC-BT-14 sólo admite XLPE. La derivación individual puede apartarse de la recomendada con el selector del panel —`gammaOverride`, con 0 = la del aislamiento— y el desarrollo del cálculo deja constancia de que el valor se eligió a mano; ningún valor `gamma` guardado por un proyecto antiguo puede sustituirla. Los valores están en `COPPER_CONDUCTIVITY` y `CONDUCTIVITY_CHOICES`, dentro de `lib/normative-tables.ts` y `lib/line-state.ts`.

1. Se recorre la serie comercial y se elige la **primera sección** que cumpla a la vez `S ≥ S_caída`, `Iz_corregida ≥ Ib` y la sección mínima normativa (10 mm² en cobre para LGA, 6 mm² para DI).
2. `Iz_corregida = Iz_tabla × factor de reducción`, con el factor de agrupamiento, capas, tubos o resistividad del terreno según el caso (`lib/cable-tables.ts`).
3. Si no se fija una protección, se propone la de la serie normalizada y se verifica `Ib ≤ In ≤ Iz_corregida`.
4. Cuando ninguna sección cumple, el módulo lo dice y explica cuál de los dos criterios falla; no devuelve en silencio la mayor.
4 bis. Antes de recorrer la serie, las entradas se validan (`lib/line-input-validation.ts`): una tensión, una longitud, una conductividad o una caída no finita, negativa o fuera de rango físico, y un `cos φ` fuera de `(0, 1]`, **detienen el dimensionamiento** con un aviso `INPUT-INVALID` o `INPUT-PENDING` que nombra el campo. Un campo sin declarar y un cero válido son estados distintos. Cuando la combinación de material y método no está tabulada, el aviso es `METHOD-NOT-COVERED` y no se entrega sección: el aluminio nunca se dimensiona con una tabla de cobre.
5. El conductor de protección se deriva de la sección de fase con la tabla 2 de la ITC-BT-18 (S hasta 16 mm², 16 mm² hasta 35 mm² y S/2 por encima) y, cuando esa mitad no es una sección normalizada, se toma la superior más próxima: 95 → 50, 150 → 95. El neutro parte de la fase; ambos quedan editables en el formulario.
6. La tarjeta, el PDF y el JSON declaran el **momento eléctrico** `M = P(kW) · L` y el **γ** con el que se calculó, para que la memoria pueda justificar la sección con las dos columnas que pide el ELEC-3.
7. Cuando la protección se fija a mano en el formulario, la caída se comprueba también con `In` y ese es el criterio que elige la sección: es lo que la Guía-BT-25 escribe como `M = 230 · In · L` y lo que usan sus tablas de longitudes máximas. La tarjeta muestra la caída con `Ib` y con `In` y dice cuál gobernó. Con la protección en automático, la caída con `In` se informa pero no cambia el resultado, para no mover memorias ya emitidas.
8. El tubo de la LGA tiene **mínimo de tabla** (tabla 1 de la ITC-BT-14: 10 mm² → 75 mm, 50 → 125, 70 → 140, 240 → 200) y por debajo se avisa. El de la derivación sigue siendo un campo libre: la tabla de diámetros de la Guía-BT-15 no está transcrita en el repositorio y la app no inventa el valor.
9. La **designación del cable** sale de la línea y su instalación: `RZ1-K 0,6/1 kV` en la LGA (la ITC-BT-14 sólo admite RZ1-K o DZ1-K), `ES07Z1-K 450/750 V` en la DI al aire (tabla C de la guía) y `RZ1-K 0,6/1 kV` en la DI enterrada (tabla E, el multiconductor que pide la instrucción).
10. Las derivaciones de vivienda llevan el **IGA de su escalón de potencia** y su potencia máxima admisible, `230 × IGA`; si la potencia prevista la supera, el aviso sale en la tarjeta. El IGA no es el ICP: fija un límite de diseño, no la potencia contratada.

En la LGA y en la DI la sección adoptada se puede fijar a mano desde el bloque «Sección adoptada» del apartado Cables: el desplegable abre todas las secciones con intensidad admisible publicada, deja siempre marcada la **automática** (la recomendada por mínimo, caída y `Iz`) y el motor recalcula `Iz`, la caída, el neutro y el PE sobre la sección elegida. Elegir una sección mayor se propaga al rail, al esquema unifilar, al informe y al ELEC-3. Elegir una menor deja el control en rojo con el motivo —por debajo del mínimo de la instrucción, `Iz` menor que `Ib` o caída por encima del límite— y la sección elegida se sigue viendo en el panel, pero la memoria y el ELEC-3 imprimen la automática: nunca se certifica un cable por debajo de la recomendación.

La potencia prevista de una derivación no se edita en el panel: pertenece a la previsión de cargas y el botón «Editar en Previsión» lleva a la pestaña donde vive; así el valor no se puede cambiar y revertir en silencio. Las derivaciones `custom` de un proyecto importado conservan la potencia editable, porque no tienen fuente en la previsión. En la LGA la potencia ni siquiera ocupa un campo: la banda muestra el valor automático de la previsión y el campo aparece solo al pulsar «Editar manual». La tensión no es un campo en ninguna de las dos: se lee en la cabecera de la tarjeta —230 V en monofásica, 400 V en trifásica— porque la fija el sistema. La caída máxima no se elige: es un dato que fija el supuesto de enlace derivado de la card de contadores de la pestaña LGA y el panel lo muestra sin selector —en la derivación, 0,5 % con contadores en más de un lugar, 1 % totalmente centralizados y 1,5 % en un único usuario sin LGA (ITC-BT-15 §3); en la LGA, 0,5 % y 1 % (ITC-BT-14 §3).

Caída de tensión máxima admisible, según el supuesto de enlace:

| Supuesto de enlace | LGA (ITC-BT-14 §3) | DI (ITC-BT-15 §3) |
|--------------------|--------------------|-------------------|
| Contadores totalmente centralizados | 0,5 % | 1 % |
| Contadores concentrados en más de un lugar | 1 % | 0,5 % |
| Único usuario sin LGA | no existe | 1,5 % |

El supuesto se elige una vez por proyecto («Supuesto de enlace» en los módulos LGA y DI) y fija **los dos límites a la vez** (`lib/installation-config.ts`); el valor se guarda con el proyecto. Si después editás el porcentaje a mano, el módulo avisa de que no coincide con el límite del supuesto, y en el caso de único usuario indica que no hay línea general. El módulo no inventa un supuesto: sin elección, arranca en contadores totalmente centralizados.

---

## Formatos de exportación

Un solo botón, **Descargar datos**, abre un diálogo con cuatro salidas. Las cuatro salen del mismo snapshot, así que no pueden divergir.

| Formato | Extensión | Contenido |
|---------|-----------|-----------|
| **PDF** | `.pdf` | Memoria técnica A4: cabecera de empresa con logo, potencias, detalle por bloque y dimensionado de líneas, con paginación |
| **JSON** | `.json` | Datos crudos: `projectInfo`, `inputs`, `settings`, `calculations` y `lines` (LGA y DI con sus resultados) |
| **Markdown** | `.md` | Informe con tablas, para pegar en un issue o en un README |
| **Texto simple** | `.txt` | El mismo informe sin marcado, para notas de obra |

Markdown y texto se generan en `lib/export-formats.ts` a partir de una estructura normalizada (proyecto, totales, secciones y líneas), no desde el JSX.

### El ELEC-3 de cada vivienda

La vista **Ver ELEC-3** de la pestaña *Cuadros* —una por vivienda, junto a su selector— se descarga en PDF y en Word (`.doc`). Las dos salidas salen del mismo documento que se ve en pantalla: la hoja 1 con la derivación individual y los circuitos de la vivienda y la hoja 2 con los datos administrativos. El `.doc` es un Word 97-2003 binario real —no un `.docx` renombrado—, con la página A4 horizontal y los márgenes del impreso oficial G146NSIN-157-00, y lo escribe `lib/elec3-doc.ts` con `doc-codec`; el PDF sale de `lib/elec3-pdf.ts`. Las celdas que la calculadora no conoce se imprimen con guion en las dos: la memoria nunca estima una celda.

La hoja 1 publica dos caídas por fila: la **parcial** del tramo y la **total**, que suma los tramos aguas arriba (LGA → DI → circuito). Por eso el total de la DI es su parcial más la LGA, y el de un circuito es su parcial más la DI; cada parcial se controla contra el límite de su propia instrucción, y la Guía-BT-25 admite compensar tramos siempre que el total no pase de la suma de los límites. En un suministro de **único usuario sin LGA** no hay tramo aguas arriba: el documento se arma sin LGA y el total de la derivación es igual a su parcial, no una celda pendiente ni la suma de una línea que no existe.

### Cargar un proyecto desde el JSON

En la sección **Proyecto y salidas** de la pestaña **Proyectos**, el botón **Cargar proyecto… (.db o .json)** abre el selector de archivos. Acepta el `.json` que escribió **Descargar datos** y también una copia `.db` de la base local. Del `.json` se restauran `projectInfo`, `inputs` (filas de previsión, supuesto de enlace, LGA, DI y derivaciones) y `settings` (parámetros de cálculo), así que el proyecto vuelve a calcular los mismos números que al exportarlo; `calculations`, `lines` y `project` se ignoran a propósito porque los recalcula el motor al cargar. Un archivo anterior a los parámetros no trae `settings` y conserva los de este navegador. Un `.db` válido reemplaza la base completa con todos los proyectos que contiene y guarda la base anterior como respaldo de un nivel.

- La validación es **todo o nada**: el proyecto solo se reemplaza si el archivo entero es válido, incluidos los parámetros. Si no lo es (JSON roto, archivo vacío, filas o parámetros malformados) no se toca nada y el motivo aparece bajo el botón.
- El archivo pasa por los mismos validadores que el snapshot de `localStorage` en el núcleo de la previsión, así que ambos caminos no pueden aceptar filas distintas. En los bloques opcionales la política difiere a propósito: un proyecto guardado sobrevive a un bloque ilegible (lo descarta), y un archivo importado no, porque su promesa es todo o nada.
- Cargar un proyecto **reemplaza el proyecto actual** y no tiene deshacer: descargá el JSON del proyecto en curso antes si querés conservarlo.
- La carga retira la marca de proyecto vaciado, así que recargar la página mantiene el proyecto importado en vez de reabrir el ejemplo.
- Un `.db` inválido, dañado o de una versión posterior a la actual se rechaza sin tocar la base ni el respaldo, y el motivo queda a la vista.

---

## Persistencia

Los proyectos se guardan en una base **SQLite local** (sql.js) cuyo binario completo vive en **IndexedDB** (`electrocalc-projects`). Cada fila de `projects` guarda el payload del proyecto, su membrete y su instantánea de documentación; `app_meta` guarda la versión del esquema y el proyecto activo. El autoguardado escribe ~500 ms después del último cambio y mantiene además un espejo síncrono del proyecto activo en `localStorage` para no perder el último cambio si la pestaña se cierra de golpe.

| Clave | Contenido |
|-------|-----------|
| `electrocalc-inputs:v1` | Espejo del snapshot de entradas del proyecto activo (filas, datos de documentación, supuesto de enlace y estado de LGA/DI) |
| `electrocalc-settings` | Parámetros de cálculo y preferencias de la interfaz |
| `electrocalc-project-info` | Espejo del membrete del proyecto activo (empresa, contacto, dirección de obra y logo) |
| `electrocalc-documentation-snapshot:v1` | Espejo de la instantánea derivada que lee `/requisitos` |
| `electrocalc-theme` | `light` o `dark`, aplicado por el script de arranque antes de hidratar |
| `electrocalc-explanation-mode` | `calculation` o `didactic`, modo activo de la cabecera |
| `electrocalc-electric-border-mode` | `on`, `off` o `intro` (por defecto): electricidad de las tarjetas en modo didáctico |
| `electrocalc-new-project` | Marca de proyecto vaciado a propósito; en el modo sin IndexedDB distingue «Limpiar» de una primera visita |

- El snapshot de entradas se valida fila por fila; un snapshot antiguo sin filas de alumbrado carga con los valores por defecto en vez de descartarse.
- **El primer arranque pregunta qué hacer.** Con la base local disponible (IndexedDB), un diálogo ofrece **Cargar 4 proyectos de ejemplo** —vivienda unifamiliar aislada, edificio con locales y garaje, comunidad con garaje e IRVE y nave sin viviendas, con «Edificio Colón 24 · 11 viviendas» activo— o **Empezar vacío** (crea «Proyecto 1» en blanco). La elección se guarda en `app_meta.examples_offered` y se hace una sola vez; los proyectos vacíos no se rellenan solos. Sin IndexedDB (fallback en `localStorage`), la primera visita sigue abriendo con el edificio de ejemplo.
- **Limpiar** borra las entradas y los datos del proyecto activo, pero **conserva** los parámetros de cálculo. Deja además la marca `electrocalc-new-project`, así que una recarga mantiene el proyecto vacío; **Cargar ejemplo**, en la pestaña Proyectos, carga el edificio de ejemplo en el proyecto activo y retira esa marca.
- **Cargar proyecto** reemplaza el proyecto en curso por el de un JSON exportado (o la base completa si es un `.db`) y también retira la marca `electrocalc-new-project`.
- Si se abre otra pestaña, la primera conserva el lock de escritura y la segunda entra en solo lectura con el aviso «El proyecto está abierto en otra pestaña» y el botón «Tomar control»; sin Web Locks la app avisa y gana la última escritura.
- Nada se envía a un servidor: no hay backend ni base de datos remota. Para llevarse los proyectos a otro equipo se descarga una copia `.db` o el JSON del activo.
- **El guardado declara su estado.** `saveCalculatorInputs` y `saveDocumentationSnapshot` devuelven `{ ok: true }` o `{ ok: false, reason: 'quota' | 'unavailable', message }`, y la calculadora muestra «Guardado en este dispositivo» o, si el navegador rechaza la escritura, un aviso con la **descarga del JSON de emergencia** para no perder el proyecto. Un fallo de almacenamiento nunca se presenta como un guardado correcto.

---

## Sistema de color

Los componentes **no usan la paleta cruda de Tailwind**. Cada color es un token semántico declarado en `app/styles/themes.css` (valores en `:root`, expuestos como utilidades con `@theme inline` en `app/globals.css`). Rebrandear es cambiar los valores de `:root`: ningún componente se toca.

| Grupo | Tokens | Uso |
|-------|--------|-----|
| Superficies | `surface-page` · `surface-muted` · `paper` · `panel` | Fondo de página, filas y chips, tarjetas, panel oscuro de resultados |
| Líneas | `line` · `line-soft` · `panel-line` · `panel-edge` | Bordes de tarjeta, separadores internos, bordes sobre el panel oscuro |
| Tinta | `ink` · `ink-strong` · `ink-soft` · `ink-muted` · `ink-subtle` · `ink-faint` · `ink-ghost` | De texto principal a texto auxiliar, en siete pasos |
| Marca | `brand` · `brand-strong` · `brand-ink` · `brand-soft` · `brand-line` · `brand-mark` · `brand-on-panel` | Acento de la app, estados activos, cifras destacadas |
| Panel oscuro | `panel-foreground` · `panel-muted` | Texto sobre el panel de resultados |
| Estados | `warning-soft` · `warning-ink` · `warning-mark` · `warning-on-panel` · `danger` | Avisos normativos y acciones destructivas |
| Pestañas | `tab-lga` · `tab-lga-soft` · `tab-lga-ink` · `tab-di` · `tab-di-soft` · `tab-di-ink` | Identidad de LGA y DI (cargas usa los tokens de marca) |

El bloque `.dark` redefine **solo los tokens que cambian** con la luz de noche; los invariantes (escala de radios, cabeceras de tabla, charts, anillos) viven una vez en `:root` y los hereda. Así, ningún componente sabe que existe el modo noche.

### Accesibilidad del color

- **Texto**: todos los pares texto/fondo que se renderizan superan **4,5:1** en ambos temas (`ink`…`ink-faint`). `ink-ghost` queda reservado a marcas decorativas —el guion de celda vacía— y no se usa para texto informativo.
- **Contornos de campo y foco**: `--input` y `--ring` están ajustados a **3:1** contra la tarjeta (1.4.11). El anillo de foco usa la marca a plena opacidad: se quitó el `/50` de las primitivas de shadcn porque a media opacidad ningún color alcanza 3:1 sobre fondo claro. Es la única desviación deliberada del registry, junto con la paleta del PDF.
- **Por qué los campos se ven más marcados**: en un tema claro, llegar a 3:1 obliga a un borde relativamente oscuro; no hay atajo con rellenos claros, porque el relleno también tendría que contrastar 3:1. Es una decisión consciente: se acepta el cambio de carácter visual a cambio de cumplir 1.4.11. Si algún día se revierte, hay que hacerlo con el criterio documentado, no bajando el valor "un poco" (quedaría igual de oscuro y seguiría fallando).
- Un test (`tests/contrast.test.mjs`) recalcula estos ratios desde los estilos de la app (`tests/css-source.mjs` resuelve los `@import` de `app/styles/`): si alguien retoca la paleta y un par baja de AA, falla antes de llegar al build.

Reglas:

- En `components/**` y `app/**` un `bg-slate-500`, un `text-cyan-700` o un `bg-[#f5f7f8]` es un bug: usá el token equivalente.
- `components/ui/**` son primitivas de shadcn y ya consumen sus propios tokens (`bg-background`, `border-input`, `text-muted-foreground`).
- **El PDF es la excepción**: jsPDF dibuja en su propio lienzo y no puede leer variables CSS. Sus colores viven en `lib/pdf-theme.ts` como equivalentes RGB de los mismos tokens y se mueven junto con `:root`.
- `conversion-de-planilla-a-web/` y `.agents/` están excluidos del escaneo de Tailwind (`@source not`), para que no inyecten clases en el bundle.

---

## Estructura del proyecto

```text
.
├── app/
│   ├── layout.tsx            # Metadatos, iconos y Analytics
│   ├── page.tsx              # Punto de entrada
│   ├── globals.css           # Entrada Tailwind: @source, @custom-variant y @theme inline
│   └── styles/               # CSS por dominio, importado por globals.css
│       ├── themes.css        # Tokens: :root, .dark y modos didáctico/cálculo
│       ├── base.css          # Capa base universal
│       ├── labels.css        # Etiquetas de campo y símbolos de magnitud
│       ├── mode-backdrop.css # Fondo de modo y blobs animados
│       ├── shell.css         # Ancho del shell y plegado del rail
│       ├── tabs.css          # Barra de módulos, indicador y reorden
│       ├── steps.css         # Pasos didácticos
│       ├── electric-card-borders.css # Capa del borde eléctrico y borde transparente en didáctico
│       ├── tables.css        # Tabla de conductores
│       ├── help-toc.css      # Índice plegable de la guía
│       ├── drag-preview.css  # Anillo de destino del drag
│       └── motion.css        # Movimiento reducido y cruce de tema
├── components/
│   ├── load-calculator.tsx   # Modelo (`useLoadCalculatorModel`) y vista de la calculadora
│   ├── line-modules.tsx      # Barrel de módulos LGA/DI, resultados y visor de tablas
│   ├── select-options.tsx    # Opciones compartidas de los selects de línea y circuito
│   ├── differential-trip-chart.tsx # Gráfica de disparo diferencial (recharts bajo demanda)
│   ├── unifilar-diagram.tsx  # Lámina del esquema unifilar
│   ├── unifilar-symbols.tsx  # Símbolos UNE-EN 60617, en variables CSS
│   ├── unifilar-panel.tsx    # Pestaña Esquema: lámina, leyenda y símbolos
│   ├── electric-card-borders.tsx # Canvas 2D único del borde eléctrico (solo didáctico)
│   └── ui/                   # Primitivas shadcn/ui (Base UI)
├── lib/                      # Fórmulas y tablas, sin React
├── tests/                    # Suite node:test
├── e2e/                      # Specs Playwright (rail, ancho, unifilar, pie, proyectos)
├── data/                     # Hoja original, guías del REBT, modelo ELEC-3 y subproyectos Vite (`memoria_tecnica`, `esquema-unifiliar`)
├── docs/                     # Fuentes normativas, plan de refactor de complejidad y nota de tests
├── public/                   # Iconos e imágenes
├── odd/tasks/                # Notas de diseño y especificaciones de features
└── mcp-excel-server/         # Utilidad aparte para leer la hoja original (opcional)
```

### Módulos de `lib/`

| Archivo | Responsabilidad |
|---------|-----------------|
| `simultaneity.ts` | Tabla 1 de la ITC-BT-10 y coeficiente para `n > 21` |
| `load-previews.ts` | Potencia por fila de locales, garajes y alumbrado |
| `service-loads.ts` | P2: ascensores, motor mayor, otras cargas y alumbrado |
| `line-sizing.ts` | Dimensionado de LGA/DI: `Ib`, sección por caída, protección, momento y caída con `In` |
| `line-compute.ts` | `computeLine`: entrada desde el estado de línea al motor de dimensionado (lo comparten paneles, JSON y PDF) |
| `line-elements.ts` | Elementos de conductor (fases, neutro, PE y tubo) para LGA y DI, con sus colores |
| `housing-supply.ts` | Escalones de potencia de vivienda: IGA y potencia máxima admisible |
| `meter-center.ts` | Centralización de contadores: selecciones de la ITC-BT-16 y sus verificaciones |
| `interior-installation.ts` | DGMP de la vivienda: IGA, ICP y diferenciales de la ITC-BT-25 |
| `interior-circuits.ts` | Cuadro interior de locales y servicios generales: circuitos libres de la ITC-BT-19 |
| `project-documentation.ts` | Clasificación ITC-BT-04 §3 y §4: ¿proyecto o memoria técnica de diseño? |
| `documentation-criteria.ts` | Los once criterios de documentación de ITC-BT-04 §3 (dos potencias y nueve interruptores) |
| `housing-circuits.ts` | Circuitos de la vivienda por grado, tabla 1 de la ITC-BT-25 |
| `housing-points.ts` | Puntos de utilización mínimos por estancia, tabla 2 de la ITC-BT-25 |
| `cable-tables.ts` | Intensidades admisibles y factores de corrección |
| `export-formats.ts` | Informe en Markdown y texto simple |
| `pdf-theme.ts` | Paleta del PDF (equivalente a los tokens de color) |
| `unifilar.ts` | Categorías, rótulos, diferenciales y geometría del esquema unifilar |
| `calculator-storage.ts` | Persistencia versionada con validación por fila |

La regla es una sola: **ninguna fórmula se duplica**. Si una regla aparece en la fila, en el subtotal y en el PDF, vive en `lib/` y los tres la llaman.

---

## Knowledge graph

El código, la documentación y el diseño viven en un **knowledge graph** generado con [Graphify](https://github.com/Graphify-Labs/graphify).

- **Visualización**: [`graphify-out/graph.html`](graphify-out/graph.html) — grafo interactivo (nodos, comunidades y conexiones).
- **Reporte**: [`graphify-out/GRAPH_REPORT.md`](graphify-out/GRAPH_REPORT.md) — god nodes, conexiones sorprendentes y preguntas sugeridas.
- **Datos**: [`graphify-out/graph.json`](graphify-out/graph.json) — grafo en crudo para consultas.

Consultas rápidas contra el grafo:

```bash
graphify query "<pregunta>"
graphify path "<A>" "<B>"
graphify explain "<concepto>"
```

---

## Pruebas

```bash
pnpm test                              # suite completa
node --test tests/line-sizing.test.mjs # un archivo
```

La suite de `tests/` no usa framework: `node:test` + `node:assert/strict`. Las pruebas de navegador de `e2e/` usan Playwright (`pnpm e2e`).

Varios tests de `tests/` fijan estructura leyendo el código fuente como texto; el diagnóstico y las opciones para reducir ese acoplamiento están en `docs/nota-tests-fuente.md`.

| Archivo | Cubre |
|---------|-------|
| `simultaneity.test.mjs` | Tabla de coeficientes y fórmula para `n > 21` |
| `load-previews.test.mjs` | Potencia por fila de locales, garajes y alumbrado |
| `service-loads.test.mjs` | P2 completo, incremento del motor mayor y ejemplo de referencia |
| `line-sizing.test.mjs` | Sección por caída, `Iz` corregida y verificación de protección |
| `line-modules.test.mjs` | Sección de protección y tablas de línea |
| `calculator-storage.test.mjs` | Persistencia, snapshots incompletos y limpieza |
| `export-formats.test.mjs` | Informe Markdown y texto |
| `unifilar.test.mjs` | Categorías, rótulos, geometría y diferenciales del esquema unifilar |
| `source-notes.test.mjs` | Cada card cita su apartado del BOE y el toggle las oculta |
| `project-documentation.test.mjs` | Clasificación por grupo de la ITC-BT-04 §3.1, §3.3 y §4, y persistencia del bloque de documentación |
| `documentation-inputs.test.mjs` | Card de documentación en la previsión: dos potencias, nueve criterios, autoguardado e importación/exportación |
| `requisitos-page.test.mjs` | Página `/requisitos`: veredicto, tabla de grupos y lectura de la instantánea |
| `inspection.test.mjs` | Clasificación de la inspección inicial de la ITC-BT-05 §4.1, grupo a grupo |
| `design-tokens.test.mjs` | Ningún color de paleta cruda ni token sin declarar |
| `contrast.test.mjs` | Contraste AA de los pares texto/fondo y 3:1 de bordes y foco, más el nombre accesible de cada control de tabla |
| `dialog-a11y-regression.test.mjs` | Diálogos accesibles y botones de acción |
| `shadcn-migration.test.mjs` | Primitivas shadcn en lugar de controles nativos |
| `hallmark-ui-audit.test.mjs` | Regresiones de interfaz (tablas, membrete, jerarquía) |

---

## Desarrollo

```bash
pnpm dev      # Servidor de desarrollo (hot reload)
pnpm build    # Build de producción
pnpm start    # Sirve el build de producción
pnpm test     # Suite de pruebas de node
pnpm typecheck # tsc --noEmit
pnpm e2e      # Playwright (usa el Chrome instalado; en CI, Chromium)
pnpm doctor   # React Doctor (npx react-doctor@latest); --verbose para el detalle
```

> **Ojo con los tipos**: `next.config.mjs` incluye `typescript.ignoreBuildErrors: true`, así que `pnpm build` **no** valida TypeScript. Antes de abrir un PR, ejecuta `pnpm typecheck` (`tsc --noEmit`) (los errores de `mcp-excel-server/` son preexistentes: esa utilidad tiene sus propias dependencias sin instalar).

### Calidad estática · React Doctor

El proyecto usa [React Doctor](https://www.react.doctor/) (`react-doctor` en devDependencies) para detectar problemas de seguridad, rendimiento, accesibilidad, tamaño de bundle y arquitectura en componentes React.

- `pnpm doctor` ejecuta el escáner; con `--verbose` muestra cada regla, archivo y línea.
- CI: `.github/workflows/react-doctor.yml` publica el score y comenta en cada PR los hallazgos nuevos (modo advisory, no bloquea).
- `npx react-doctor install` dejó además un hook `pre-commit` que escanea los archivos staged.
- Último scan del repositorio: **100 / 100, sin issues**. El escáner incluye también `data/` (subproyectos Vite), `design/` y `mcp-excel-server/`.
- Excepción documentada: `// react-doctor-disable-next-line react-doctor/no-initialize-state` sobre `setStorageLoaded(true)` en `components/load-calculator.tsx`. La restauración lee `localStorage` en un efecto de montaje porque el servidor no tiene `window` y `useSyncExternalStore` cambiaría el orden restauración → autoguardado que protege el modo estricto.

El plan del refactor de complejidad (pasos 0–9) está en `docs/plan-refactor-complejidad-react-doctor.md`.

### Versión y releases

La versión que muestra el pie **sale del tag de git**, no de un número escrito a mano:

- El workflow `.github/workflows/release.yml` corre `node scripts/release-tag.mjs --apply` en cada push a `main`.
- El script lee los commits desde el último tag y calcula el salto con Conventional Commits: `feat` → minor, `fix`/`perf`/`revert` → patch, `BREAKING CHANGE:` o `!` → major (en `0.x` sube minor), y `docs`/`chore`/`test`/`ci` no publican. **Sólo crea el tag**: no escribe `package.json` ni el lockfile, así que no hay commits automáticos en `main` que conflictúen con las ramas abiertas.
- Al abrir o actualizar un **PR**, la versión de `package.json` se sube con el mismo cálculo (`lib/release-version.ts`) sobre los commits de la rama y se commitea ahí mismo como `chore(release): bump version to X.Y.Z`. Sólo se modifica `package.json`, nunca `pnpm-lock.yaml`.
- `next.config.mjs` resuelve la versión con `git describe --tags --always --dirty` y la publica como `NEXT_PUBLIC_APP_VERSION`. Sin tags —o en un clon de Vercel sin etiquetas— cae a `v<package.json>+<commit>`.

Para verlo sin tocar nada: `node scripts/release-tag.mjs` informa el próximo tag. Con `--apply`, lo crea y lo empuja.

---

## Contribuciones

Este proyecto es **código abierto** y las contribuciones son bienvenidas. Cualquier mejora de cálculo, corrección normativa, accesibilidad, i18n o de interfaz ayuda a la comunidad de instalación eléctrica.

### Cómo contribuir

1. Haz un **fork** del repositorio.
2. Crea una rama para tu cambio:

   ```bash
   git checkout -b feat/mi-mejora
   ```

3. Implementa el cambio. Si alteras el motor de cálculo, **explica la referencia normativa** en la descripción de la PR.
4. Ejecuta `pnpm test`, `pnpm typecheck` y `pnpm doctor`.
5. Abre un **Pull Request** describiendo:
   - qué problema resuelve,
   - la referencia normativa (si aplica),
   - cómo lo has verificado.
   Antes de abrirlo, sube la versión de `package.json` según los commits de la rama (ver [Versión y releases](#versión-y-releases)) y déjala en un commit `chore(release): bump version to X.Y.Z`.

### Directrices

- **Precisión normativa ante todo**: cualquier cambio en coeficientes o fórmulas debe citar la ITC-BT-10 (u otra norma aplicable) y justificarse. Ante la duda, abre un *issue* antes de invertir trabajo.
- **Una fórmula, un lugar**: toda regla nueva va en `lib/`, con su prueba y su nota de fuente en la card correspondiente.
- **Mantén el alcance acotado**: un PR por cambio. Prefiere varias PRs pequeñas a una gigante.
- **Conserva el cálculo como función pura**: sin efectos secundarios dentro del cálculo.
- **Colores por token**: la paleta cruda de Tailwind no entra en los componentes (hay un test que lo impide).
- **Idioma de los artifacts**: código, nombres de archivo, comentarios y mensajes de commit en **inglés**; la interfaz de usuario permanece en **español**.
- **Commits convencionales**: `feat:`, `fix:`, `docs:`, `refactor:`, etc.

### Reportar errores

¿Has encontrado una discrepancia con la hoja de cálculo o un fallo en la interfaz? Abre un **issue** indicando:

- datos de entrada que has usado,
- resultado esperado (y la referencia normativa),
- resultado que devuelve la app,
- navegador y versión si es relevante.

---

## Aviso legal y responsabilidad

Esta herramienta es un **auxilio de cálculo** basado en los criterios generales de la ITC-BT-10, la ITC-BT-14 y la ITC-BT-15. Los valores por defecto son orientativos y **deben ajustarse a cada proyecto**. La responsabilidad de la correcta aplicación de la normativa y de la instalación recae siempre en el técnico competente. El proyecto se ofrece "tal cual", sin garantías.

---

## Licencia

Código abierto bajo licencia **MIT**. Puedes usar, modificar y distribuir el proyecto libremente conservando el aviso de copyright.

---

## Enlaces

- **Repositorio**: [github.com/fitoji/rebt-calc](https://github.com/fitoji/rebt-calc)
- **Hoja de referencia**: [`data/Prevision_de_cargas_ITC-BT10-47d8bc.xlsx`](data/)
- **Modelo oficial ELEC-3** (memòria tècnica, Gencat 2024): [`data/documentacion/elec3_model_memoria_tecnica_2024.doc`](data/documentacion/) · cobertura campo por campo en [`odd/tasks/elec3-cobertura.md`](odd/tasks/elec3-cobertura.md)
- **REBT consolidado** (RD 842/2002): [BOE-A-2002-18099](https://www.boe.es/buscar/act.php?id=BOE-A-2002-18099)
- **ITC-BT-52 / IRVE** (RD 1053/2014): [BOE-A-2014-13681](https://www.boe.es/buscar/doc.php?id=BOE-A-2014-13681)
