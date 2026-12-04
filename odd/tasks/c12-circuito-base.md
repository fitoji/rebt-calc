# Cuadros · C12 declara qué circuito amplía

Feature: que C12 —el adicional de C3, C4 o C5 de la ITC-BT-25— elija qué circuito amplía y herede sus
características y su potencia, en vez de quedar como una fila sin datos.

## Specs

S1. Con electrificación elevada, la vivienda declara cuál de C3, C4 o C5 amplía C12. Sin declaración,
C12 queda como hoy: fila presente, sin características propias ni potencia.

S2. C12 hereda del circuito base declarado la potencia por toma, la base de enchufe, el calibre del PIA,
la sección y el tubo. No hereda el tope de puntos: `MAX_POINTS.C12` sigue sin tope, porque la tabla 1 no
lo publica para el adicional.

S3. La potencia prevista de C12 sale de su propia potencia por toma y de sus puntos declarados, y ese
número llega a la intensidad de cálculo, a la caída, al ELEC-3, a la planilla y al informe, que ya leen
la potencia de cada circuito.

S4. El rótulo de C12 nombra el circuito que amplía («Adicional de C3 · Cocina y horno»), para que la
tabla y los documentos digan qué se amplió.

S5. El selector del circuito base es accesible y sólo aparece en la fila de C12, que sólo existe con
electrificación elevada.

S6. La declaración viaja en el snapshot; una vivienda guardada sin ella sigue siendo válida y se comporta
como antes.

S7. La ayuda menciona el selector y la herencia.

## Tasks

| ID | Specs | Ruta | Commit |
| --- | --- | --- | --- |
| T1 | S1-S7 | inline · tests primero (RED) | — |
| T2 | S2, S3, S4 | inline · `lib/housing-circuits.mjs` | — |
| T3 | S1, S6 | inline · `lib/calculator-storage.mjs` | — |
| T4 | S1, S4, S5 | inline · `components/interior-panel.tsx` | — |
| T5 | S3, S7 | inline · documentos y ayuda | — |

## Log

L1 (pedido del usuario, literal): «vamos con esto: Si querés, la salida fina sería al revés de lo que
intentamos: en vez de declarar puntos de C12, elegir qué circuito base amplía (C3, C4 o C5) y que C12
herede sus características y su potencia. Eso sí es un dato con sentido y ya está modelado (base en
HOUSING_DERIVED_CIRCUITS).»

L2 (evidencia): `HOUSING_DERIVED_CIRCUITS.C12` tiene `base: null` y la nota «Toma las características del
circuito base al que amplía»; `housingCircuitsFor` arma hoy C12 partiendo de C3 y anulando potencia, fs,
fu, base, PIA, tope, sección y tubo. `MAX_POINTS.C12` es `null` por diseño.

L3 (decisión técnica): sin declaración no se hereda nada, para que ningún proyecto guardado cambie de
resultados. La herencia empieza cuando el instalador elige el base.
