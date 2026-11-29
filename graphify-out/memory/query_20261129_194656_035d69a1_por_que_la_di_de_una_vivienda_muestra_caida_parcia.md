---
type: "query"
date: "2026-11-29T19:46:56.836802+00:00"
question: "Por que la DI de una vivienda muestra caida parcial 0,99 % y total 1,19 % si no hay LGA?"
contributor: "graphify"
outcome: "corrected"
correction: "Sin LGA el total debe igualar a la parcial, no sumar una LGA que la instalacion no tiene."
source_nodes: ["elec3.mjs", "elec3-dwelling.mjs", "line-modules.tsx"]
---

# Q: Por que la DI de una vivienda muestra caida parcial 0,99 % y total 1,19 % si no hay LGA?

## Answer

El ELEC-3 publica dos caidas por fila: la parcial del tramo y la total, que suma los tramos aguas arriba (LGA -> DI -> circuito). En la fila de la DI el total es parcial + LGA; en la de cada circuito, circuito + DI. Cada parcial se controla contra su propio limite y la Guia-BT-25 admite compensar tramos: el tope del total es la suma de los limites parciales. El caso reportado era un bug: calculateProject dimensionaba una LGA aunque el supuesto fuera de unico usuario sin LGA, y el ELEC-3 sumaba su caida. Ahora el documento se arma sin LGA en ese escenario y el total de la derivacion es igual a su parcial.

## Outcome

- Signal: corrected
- Correction: Sin LGA el total debe igualar a la parcial, no sumar una LGA que la instalacion no tiene.

## Source Nodes

- elec3.mjs
- elec3-dwelling.mjs
- line-modules.tsx