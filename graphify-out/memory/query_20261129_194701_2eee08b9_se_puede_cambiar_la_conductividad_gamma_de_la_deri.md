---
type: "query"
date: "2026-11-29T19:47:01.138802+00:00"
question: "Se puede cambiar la conductividad gamma de la derivacion individual?"
contributor: "graphify"
outcome: "useful"
source_nodes: ["line-state.mjs", "line-conductivity-select.tsx", "line-modules.tsx"]
---

# Q: Se puede cambiar la conductividad gamma de la derivacion individual?

## Answer

Si, solo en la DI. El selector ofrece los tres valores del anexo 2 (56 a 20 C, 48 a 70 C, 44 a 90 C) y marca como recomendada la que fija el aislamiento (48 en PVC, 44 en XLPE). Se guarda por derivacion en gammaOverride (0 = recomendada); un campo gamma antiguo se sigue ignorando y la LGA queda fija en 44 porque la ITC-BT-14 solo admite XLPE. Si el valor aplicado no es el recomendado, el panel y el paso didactico lo declaran.

## Outcome

- Signal: useful

## Source Nodes

- line-state.mjs
- line-conductivity-select.tsx
- line-modules.tsx