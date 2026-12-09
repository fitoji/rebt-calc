# Auditoría REBT Calc · pendiente después de la Fase 1

Espejo de lo que queda de [`auditoria-rebt-calc.md`](../../auditoria-rebt-calc.md) sobre el commit
`7701a9a`, una vez cerrada la Fase 1 (`odd/tasks/fase1-fiabilidad-nucleo.md`, rama
`feat/fase1-fiabilidad-nucleo`). El §2 está implementado; lo de abajo es lo que **no** está.

Cada fila dice qué pide la auditoría, por qué no entró en la Fase 1 y qué falta decidir antes de
empezarla. Las prioridades son las que fija la propia auditoría (P0–P3).

## Pendiente del §2 (Fase 1 cerrada con una excepción)

| Qué | Prioridad | Estado | Por qué quedó fuera |
| --- | --- | --- | --- |
| §2.7 · comprobar el tráfico saliente real con la app desplegada | P1 | Script y dependencia eliminados (`f9aff47`); falta la observación en producción | La verificación es de despliegue, no de repositorio: exige abrir la app publicada y mirar la pestaña Red |
| §2.3 · potencia instalada vs prevista | P0 | Documentada como hipótesis declarada | Decisión del usuario: mantener la prevista y declarar la hipótesis. Reabrir solo si se quiere la suma bruta de potencias nominales |
| §2.3 · reparto de potencia por CGP | P0 | Parcial: el grupo e de ITC-BT-04 ya divide por `cgpCount` de forma uniforme | Falta permitir repartos desiguales entre CGPs, que el modelo no representa |

## Fase 2 · completar ingeniería eléctrica

Ninguna tiene implementación hoy. Son las que la auditoría pone como máxima prioridad de desarrollo
después de los riesgos críticos.

| Qué | Referencia | Qué falta decidir |
| --- | --- | --- |
| Puesta a tierra | ITC-BT-18 (§3.1 de la auditoría) | Estimación de diseño vs medición de puesta en servicio: son números distintos y la interfaz no puede mezclarlos. Datos de partida: resistividad, picas, anillos, conductores enterrados, tensión de contacto, coordinación con diferenciales |
| Cortocircuitos | ITC-BT-22 (§3.2) | Impedancia de red: la aporta la distribuidora y no está en el modelo. Sin ese dato, Ik máx solo puede acotarse por hipótesis declarada |
| Poder de corte | §3.2 | Depende del catálogo de protecciones: no hay datos de fabricante verificados en el repo |
| Coordinación y selectividad | §3.3 | Igual que la anterior. La auditoría prohíbe garantizar selectividad sin curvas del fabricante |
| Equilibrado de fases | §3.4 | Asignación de receptores monofásicos a L1/L2/L3: hoy no existe en el modelo del proyecto |
| Factor `I₂ ≤ 1,45 I_z` | §4.3 | Requiere el tipo de protección (magnetotérmico vs fusible) y su `I₂`; la serie normalizada actual solo lleva el calibre |
| Factores de corrección completos | §4.2 | Temperatura, resistividad térmica del suelo, profundidad y armónicos no están transcritos |
| Caída con reactancia | §4.1 | Segundo método (ΔU = √3·I·L·(R cos φ + X sen φ)) junto al resistivo actual |

## Fase 3 · flujo profesional

| Qué | Referencia | Nota |
| --- | --- | --- |
| Centro de validación del proyecto | §5 | `lib/project-warnings.mjs` ya emite avisos con código, gravedad, origen y destino: la base existe. Los cinco estados (cumple / no cumple / requiere revisión / no verificado / no aplicable) y el enlace al campo son lo que falta |
| Gestor multiproyecto | §6.1 | IndexedDB, versiones, duplicación, plantillas. Toca la capa de persistencia entera |
| Editor de instalaciones jerárquico | §6.2 | Árbol CGP → LGA → centralización → DI → cuadro; hoy el proyecto es plano |
| Unifilar interactivo | §7 | Sobre el generador existente; la clave es que siga conectado al modelo de cálculo, no un editor aparte |
| Informes configurables (resumido/técnico/didáctico) | §8 | Los `advisor-plans` ya detectaron el exceso de páginas en edificios grandes y la verificación visual pendiente del PDF |
| Mediciones y presupuesto | §12 | La auditoría lo señala como la ampliación más rentable: la app ya tiene circuitos, secciones, longitudes y protecciones |

## Fase 4 · escalabilidad

| Qué | Referencia | Nota |
| --- | --- | --- |
| Refactor incremental de `load-calculator.tsx` | §9 | ~1936 líneas que concentran estado, cálculo P1–P5 en un `useMemo`, almacenamiento, interfaz y documentos. La Fase 1 ya movió una regla a `lib/irve-forecast.mjs`: ese es el patrón |
| Migración de `.mjs` a TypeScript estricto | §9 | Empezar por conductores, sistemas, unidades, protecciones y resultados |
| Playwright E2E y regresión visual | §10 | Hoy hay pruebas que verifican el código con expresiones regulares; no demuestran que la interfaz funcione |
| Property-based testing | §10 | Propiedades como «aumentar la longitud no reduce la sección por caída» |
| PWA y uso sin conexión | §6.4 | |
| Perfiles documentales por comunidad autónoma | §8 | Verificar antes los modelos oficiales vigentes; empezar por Cataluña |

## Fase 5 · expansión

IRVE avanzado (§3.6), autoconsumo fotovoltaico ITC-BT-40 (§3.7), laboratorios didácticos (§11), plano
de vivienda con puntos eléctricos, catálogo de componentes, canalizaciones ITC-BT-21 (§3.5),
importación/exportación DXF.

## Lo que la auditoría desaconseja

- No incorporar un chatbot de IA como prioridad.
- No imponer cuentas obligatorias ni colaboración en la nube.
- No reescribir por completo el frontend.
- No intentar cubrir todas las ITC simultáneamente.

## Reglas de trabajo que esta Fase 1 deja fijadas

- **Prueba primero donde hay comportamiento.** Las cuatro reglas nuevas (`irveForecastSpots`,
  `validateLineInput`, la exención de 25 plazas y la tabla por material) tienen test propio con
  aserciones reales, no expresiones regulares sobre el fuente.
- **Una regla de la instrucción se cita con su texto literal**, no con la guía de aplicación: ver
  `docs/fuentes-normativas.md` §4.1 y §4.2.
- **Si falta la tabla, se dice.** `METHOD-NOT-COVERED` e `INPUT-INVALID` son la respuesta por defecto
  a una combinación no publicada, nunca una extrapolación silenciosa.
- **Un fallo se declara.** Ni el guardado ni el dimensionamiento devuelven un resultado que parezca
  correcto cuando no lo es.
- **Diferencial contra `main`** cuando el cambio toca código compartido: la Fase 1 lo corrió sobre 864
  combinaciones para el motor de líneas y salió 0 diferencias en cobre.
