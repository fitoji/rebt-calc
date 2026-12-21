# Cuatro proyectos de ejemplo al primer arranque

Plan: `advisor-plans/012-ejemplos-proyectos.md` (commit `d66a421`) · Rama: `feat/proyectos-ejemplo` (desde `feat/logo-empresa-elec` con el plan; base `main` `78efeb3`) · Runner: `pnpm test` + `pnpm typecheck` + `pnpm build`

## Specs

S1. Solicitud original (verbatim): «genera 4 proyectos ejemplos, para cuando carga la pagina se pueda ver la capacidad de la app, una vivienda unifamiliar , pero no se como es mejor cargarlo, en un db aparte, y que el usuario elija si cargar db de muestra o empezar vacio? arma un plan». Aceptación: 4 proyectos de ejemplo cargables al primer arranque; la app muestra su capacidad (vivienda unifamiliar, edificio con locales y garaje, comunidad con garaje+IRVE, nave sin viviendas) con elección del usuario.

S2. Usuario (verbatim): «dejalo escrito» → plan escrito en `advisor-plans/012-ejemplos-proyectos.md`.

S3. Decisiones del plan cerradas por el usuario (verbatim): «aplica las correciones y las dos desiciones con tu recomendacion». Decisiones del §4 del plan (D1–D7): D1 diálogo al primer arranque si no hay bandera `examples_offered` en `app_meta` ni proyectos (sin proyecto activo ni persistencia mientras se decide; migración legacy o `.db` importado con proyectos → sin diálogo); D2 siembra sin red desde JSON en código; D3 con base (IndexedDB) se retira el auto-seed silencioso de `opensWithExample`, en fallback sin IndexedDB se mantiene el comportamiento actual; D4 los 4 ejemplos del §5; D5 `.db` de ejemplos opcional (E4); D6 Escape/clic fuera = «Empezar vacío»; D7 al sembrar queda activo el #2 «Edificio Colón 24 · 11 viviendas».

S4. Usuario (verbatim): «ok, commit» y «dale , vamos!» → ejecutar el plan (E0–E5, con E4 opcional al final).

## Tasks

- T1 — S1,S3,S4 — inline — done (`42d0d0e`) — E0: `lib/project-examples.ts` (4 ejemplos tipados, validados por `readProjectExport`) + `tests/project-examples.test.mjs`.
- T2 — S1,S3 — inline — done (`b8f156c`) — E1: sesión/`app_meta.examples_offered`, `needsExamplesChoice`, `seedExamples()`/`dismissExamples()`, sin crear blanco mientras se decide; tests.
- T3 — S1,S3 — inline — done (`76ded34`) — E2: `components/examples-choice-dialog.tsx` con `ui/dialog`, montaje en `load-calculator.tsx`; pins.
- T4 — S3,S4 — inline — in_progress — E3: retirar auto-seed con base, mantener fallback (D3), actualizar pines y e2e, docs.
- T5 — S3 — inline — pending — E4 (opcional): `scripts/build-example-db.mjs` → `public/ejemplos/demo.db` + verificación.
- T6 — S4 — inline — pending — E5: `/ayuda`, README, `graphify update`, verificación final (`pnpm test`, `pnpm typecheck`, `pnpm build`, `pnpm e2e`).

## Log

L1 (verbatim): «genera 4 proyectos ejemplos, para cuando carga la pagina se pueda ver la capacidad de la app, una vivienda unifamiliar , pero no se como es mejor cargarlo, en un db aparte, y que el usuario elija si cargar db de muestra o empezar vacio? arma un plan»

- 2026-12-21 — Plan 012 escrito y revisado (correcciones + decisiones D6/D7 adoptadas): baseline `796fc53`; commit `d66a421` en la rama `feat/logo-empresa-elec` (PR #28 de docs). Rama `feat/proyectos-ejemplo` creada desde ahí para ejecutar E0–E5. Arranca E0 (T1).
- 2026-12-21 — T1 (E0) en `42d0d0e`: `lib/project-examples.ts` (174 líneas, `ExampleProject` + `exampleProjects()`, 4 ejemplos con `ProjectInfo` completo), `lib/project-examples-data.json` (payload rico de Edificio Colón 24 desde el fixture e2e: LGA/DI, 16 derivaciones, `interior` en Vivienda 1) y `tests/project-examples.test.mjs` 7/7 (validación real `readProjectExport`, Σ 1/11/6/0, tipologías aislada/edificio, niveles 2/4/3/1, sin ventanas de vivienda en #4). `pnpm test` 1398/1398, `pnpm typecheck` exit 0, `pnpm build` OK (el import JSON `with { type: 'json' }` compila). Se arranca E1.
- 2026-12-21 — T2 (E1) en `b8f156c`: `components/use-projects.ts` con `EXAMPLES_OFFERED_META_KEY` (`examples_offered`), estado `needsExamplesChoice` (base sin flag y sin proyectos → sin fila blanco ni persistencia; con proyectos/migración/import se marca ofrecido), acciones `seedExamples()` (4 ejemplos, activo «Edificio Colón 24 · 11 viviendas», bandera, una persistencia) y `dismissExamples()` («Proyecto 1» blanco + bandera), guard de solo-lectura, fallback sin cambios. `tests/proyectos-ejemplo-sesion.test.mjs` 8/8; tests existentes ajustados (use-projects, project-switcher, projects-autosave, proyectos-tab). Suite 1406/1406, typecheck 0, react-doctor 100/100. Se arranca E2.
- 2026-12-21 — T3 (E2) en `76ded34`: `components/examples-choice-dialog.tsx` (Dialog con título «¿Cargar proyectos de ejemplo?», descripción, los 4 nombres de `exampleProjects()`, botón primario «Cargar 4 proyectos de ejemplo» + «Empezar vacío», Escape/clic fuera = dismiss, botones deshabilitados mientras la acción está pendiente) montado en `load-calculator.tsx` fuera de `<Tabs>` con `open={projects.needsExamplesChoice}`; el armazón se muestra mientras decide y los efectos de hidratación/seed y autosave salen temprano con `needsExamplesChoice`; fallback sin IndexedDB intacto. `tests/proyectos-ejemplo-dialog.test.mjs` 8/8; inventarios de `dialog-a11y-regression` y `shadcn-migration` actualizados (4 diálogos). Suite 1414/1414, typecheck 0, react-doctor 100/100, build OK.
