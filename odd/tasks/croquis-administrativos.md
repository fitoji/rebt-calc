# Croquis del proyecto en la pestaña Administrativos

Plan: `advisor-plans/011-croquis-administrativos.md` (commit `7b6498f`) · Rama: `feat/croquis-administrativos` · Baseline: `7b6498f` (main) · Runner: `pnpm test` + `pnpm typecheck` · Delivery: work-unit commits on the feature branch

## Specs

S1. Solicitud original (verbatim): «revisa @data/croquis/ es una app que genera un croquis de una vivienda ,con numero de casas , plantas , parking, parquin con vent forzada, locales y coche electrico, a ver como podemos adaptarlo a nuestra app para que en la pestaña de administrativos se vea un cuadro con el croquis del proyecto adaptado a nuestros datos, revisa y arma un plan». Aceptación: un cuadro con el croquis del proyecto en la pestaña Administrativos, generado desde nuestros datos (viviendas, plantas, parking, garajes, locales, IRVE, P total), según las fases C0–C3 del plan 011.

S2. D1 (verbatim): «d1 usar plantas del edificio de nuestra ui». Aceptación: plantas = `meterCenter.buildingFloors` con fallback `Number.isInteger(n) && n >= 1 ? n : 1`.

S3. D2 (verbatim): «d2,solo en pantalla». Aceptación: sin export a ELEC-3, PDF ni SVG descargable.

S4. D3 (verbatim): «d3, garage natural dibujarlo como playa en superficie». Aceptación: garaje `Natural` → playa en superficie etiquetada; garaje `Forzada` → fosa subterránea con ventiladores/conducto/expulsión/rampa.

S5. D4 (verbatim): «vamos con a». Aceptación: elevación arquitectónica (lámina) con tokens propios `--croquis-*` (mismos valores claros en `:root` y `.dark`, fuera del remape por `data-active-tab`), sin hex en el componente, sin fuentes externas; cajetín «Croquis orientativo · sin escala».

S6. D5 (verbatim): «utilicemos c». Aceptación: un garaje se dibuja si `plazas > 0 || area > 0`; el rótulo muestra `N plazas` si hay plazas, si no la superficie en m²; la fila 0/0 no se dibuja.

S7. Usuario (verbatim): «si tiene local, seria en la planta baja y la casa o casas arriba». Aceptación: con locales y viviendas, el local ocupa la planta baja y las viviendas se dibujan en las plantas superiores; con `buildingFloors` = 1 se dibujan 2 plantas (PB del local + 1 planta de viviendas) — subtítulo, cota vertical y cajetín siguen los niveles efectivos; con ≥ 2 plantas declaradas no se agrega ninguna; sin viviendas no se agrega planta.

## Tasks

- T1 — S1,S2,S4,S5,S6 — inline — reopened by S7 → done (`884264a`, `056a987`) — C0: `lib/croquis.ts` (constantes `CROQUIS_VIEW_W/H`, `CROQUIS_GROUND_Y`, `CROQUIS_PX_PER_METER`, `CROQUIS_SHEET_NOTE`; tipos `CroquisInputs`/`CroquisSpec`; `croquisSpec(inputs)` con tipología, `floorH` 40/56, anchos por tipo, ventanas `min(homes,6)`, garajes D5 C, `hasEv`, `isEmpty`, etiquetas y cajetín sin `ESC 1:100`) + `tests/croquis.test.mjs` 16/16. `tsconfig.json`: `data/croquis` al exclude (la app de referencia local rompía `pnpm typecheck` por incluirse en `**/*.ts`; `data/` ya está en `.gitignore`). `pnpm test` 1336/1336 y `pnpm typecheck` exit 0 tras el exclude.
- T2 — S1,S2 — inline — done (`0b70ac4`) — C1: `lib/croquis-inputs.ts` (`croquisInputsFromProject(inputs, result)` → Σ `housing[].homes` redondeado, `buildingFloors` con fallback, `parking`, `garages`, `locals {count, area}`, `irveOption`, `powerW = result.total`) + `tests/croquis-inputs.test.mjs` 8/8. `pnpm test` 1344/1344, `pnpm typecheck` exit 0.
- T3 — S1,S5 — inline — done (`feat(croquis): add sheet tokens and the SVG elevation renderer (C2)`) — C2: `app/styles/themes.css` con `--croquis-paper/ink/line/muted/accent` en `:root` (valores claros fijos; heredan en `.dark` y no los toca el remape por pestaña), `design/system.md` sección «Croquis (lámina)», `components/croquis-elevation.tsx` (588 líneas, SVG accesible con `role="img"`, `<title>`/`<desc>`, todo desde `CroquisSpec`, solo `var(--croquis-*)`, sin hex), `tests/croquis-elevation.test.mjs` 3/3. `pnpm test` 1347/1347, `pnpm typecheck` exit 0, react-doctor 100/100.
- T4 — S1,S3,S5 — inline — done (`7d591de`) — C3: `components/administrative-croquis-card.tsx` (card «Croquis del proyecto» con `CroquisElevation spec={croquisSpec(inputs)}` y estado vacío «Sin datos del edificio todavía…»), `components/administrativos-tab.tsx` suma `croquisInputs` y monta la card después de `<InteriorAdministrativeCard>` sin tocar marcadores, `components/load-calculator.tsx` cablea `croquisInputsFromProject({ housing, locals, garages, parking, irveOption, meterCenter }, { total: result.total })`. `tests/administrative-croquis.test.mjs` 8/8; suite 1355/1355; `pnpm typecheck` exit 0; `pnpm build` OK; react-doctor 100/100. Sin export/PDF/ELEC-3 (D2). **Plan 011 C0–C3 completo.**

## Log

L1 (verbatim): «revisa @data/croquis/ es una app que genera un croquis de una vivienda ,con numero de casas , plantas , parking, parquin con vent forzada, locales y coche electrico, a ver como podemos adaptarlo a nuestra app para que en la pestaña de administrativos se vea un cuadro con el croquis del proyecto adaptado a nuestros datos, revisa y arma un plan»

- 2026-12-20 — Revisión de `data/croquis/` (app Vite+React 18+TS, 665 líneas) y de la pestaña Administrativos; plan escrito en `advisor-plans/011-croquis-administrativos.md` (commit `7b6498f`, mergeado a main en `432f53e`).
- 2026-12-20 — Decisiones del usuario: D1 `buildingFloors` de la UI; D2 solo en pantalla; D3 garaje natural en superficie; D4 A · lámina con tokens propios `--croquis-*` siempre claros; D5 C · garaje si `plazas > 0 || area > 0`.
- 2026-12-20 — Usuario (verbatim): «empecemos a ejecutar el plan». Rama `feat/croquis-administrativos` creada desde `main` (`7b6498f`). Se arranca C0 (T1).
- 2026-12-20 — T1 (C0) en `884264a`: `lib/croquis.ts` puro + 16 tests (RED `ERR_MODULE_NOT_FOUND`, GREEN 16/16). El worker reportó `pnpm typecheck` rojo por la app de referencia local `data/croquis/` (ignorada por git pero incluida por `**/*.ts`); se agregó `"data/croquis"` al `exclude` de `tsconfig.json` → typecheck exit 0, `pnpm test` 1336/1336. Nota: el árbol de trabajo tiene cambios sucios de otra línea (README, app/globals.css, app/styles/*.css, components/load-calculator.tsx, tests de tema/contraste/proyectos) que no se tocaron.
- 2026-12-20 — T2 (C1) en `0b70ac4`: `lib/croquis-inputs.ts` (`croquisInputsFromProject`) + `tests/croquis-inputs.test.mjs` 8/8; `pnpm test` 1344/1344, `pnpm typecheck` exit 0. Se delega C2 (T3); ojo: `app/styles/themes.css` y `components/load-calculator.tsx` están sucios por la otra línea (`--tab-proyectos`), así que al commitear C2/C3 hay que stagear solo los hunks propios.
- 2026-12-20 — T4 (C3) en `7d591de`: card + cableado + 8 pins; `pnpm test` 1355/1355, `pnpm typecheck` exit 0, `pnpm build` OK, react-doctor 100/100. **Plan 011 C0–C3 completo** en la rama `feat/croquis-administrativos`; falta abrir PR (no pedido).
- 2026-12-20 — Usuario (verbatim): «si tiene local, seria en la planta baja y la casa o casas arriba». Reabre T1 (S7): con locales + viviendas y `buildingFloors` = 1 el croquis dibujaba solo el escaparate y las viviendas desaparecían; ahora `levels = max(declarado, 2)` cuando hay locales y viviendas. Corregido en `056a987` (`lib/croquis.ts` + `tests/croquis.test.mjs` S7); `pnpm test` 1356/1356, `pnpm typecheck` exit 0. Plan 011 §5 anotado.
