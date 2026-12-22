# Orden, hover y clic en las tarjetas de la pestaña Proyectos

Plan: `advisor-plans/013-proyectos-orden-hover-clic.md` · Rama: `feat/proyectos-orden-hover` · Baseline: `4f6a591` (re-basado desde `4702475`) · Runner: `pnpm test` + `pnpm typecheck` · Delivery: work-unit commits on the feature branch

## Specs

S1. Solicitud original (verbatim): «ahora unos temas de diseño ui, en el tab de proyectos, el listado quiero que lo pueda ordenar por el mas nuevo o mas antiguo o por orden alfabetico, arma un plan de como hacerlo, tambien que haya hover sobre los card de proyectos, y que pueda cliquear en el card o en el boton de abrir». Aceptación: la pestaña Proyectos ofrece ordenar por más recientes, más antiguos y A–Z; las tarjetas tienen hover y foco visible; se abre un proyecto cliqueando la tarjeta o el botón «Abrir».

S2. D1, elección del usuario (verbatim): «Por última modificación (recomendado)». Aceptación: «Más recientes» y «Más antiguos» ordenan por `updatedAt` (descendente / ascendente); «A–Z» ordena por `name` con `localeCompare('es', { numeric: true, sensitivity: 'base' })`; empate por `position`, `createdAt`, `id`.

S3. Rama de trabajo (verbatim): «revisa porque hay commits nuevos, puedes hacer el plan en un branch nuevo y luego mergeamos? porque estoy trabajando en main». Aceptación: todo el trabajo vive en `feat/proyectos-orden-hover`; sin push, PR ni merge sin pedido explícito; `main` no se toca.

S4. Plan 013 vinculante: las decisiones D1–D8 y las fases F0–F5 de `advisor-plans/013-proyectos-orden-hover-clic.md` son spec. Contrato de tipos entre unidades: `lib/proyectos-sort.ts` exporta `PROJECT_SORT_STORAGE_KEY = 'electrocalc-proyectos-sort'`, `type ProjectSort = 'recent' | 'oldest' | 'alpha'`, `normalizeProjectSort(raw: unknown): ProjectSort` y `sortProjects(projects: ProjectSummary[], sort: ProjectSort): ProjectSummary[]` (no muta). `ProyectosTabProps` y `SavedProjectsSection` suman `sort: ProjectSort` y `onSortChange: (sort: ProjectSort) => void`. `useProjectPersistence` suma `projectSort` y `projectSortLoaded`, y exporta `parseStoredProjectSort(raw: string): ProjectSort`.

## Tasks

- T1 — S1,S4 — worker — done (`a83d71a`) — F0: artboard `design/proyectos-tab/07-orden-hover-clic.html` + entrada 07 en `design/proyectos-tab/design.json`; canvas abierto por el padre.
- T2 — S1,S2,S4 — worker — done (`c90ddf3`) — F1: `lib/proyectos-sort.ts` + `tests/proyectos-sort.test.mjs`.
- T3 — S1,S2,S4 — worker — done (`dd619ae`) — F2+F3 (absorbjó T4): `projectSort`/`projectSortLoaded` en `components/use-project-persistence.ts` (clave `electrocalc-proyectos-sort` + `parseStoredProjectSort`), cableado en `components/load-calculator.tsx`, control «Ordenar por» en `SavedProjectsSection` (`components/proyectos-tab.tsx`) y pines en `tests/proyectos-tab.test.mjs` + `tests/use-project-persistence.test.mjs`. Suite 1449/1449, typecheck 0.
- T4 — S1,S2,S4 — dropped — absorbido por T3: el prop `sort`/`onSortChange` lo cablea la misma unidad para no dejar `typecheck` rojo entre T3 y T4.
- T5 — S1,S4 — worker — done (`570f7bf`), e2e escrito y sin ejecutar — F4: hover/foco y clic en `ProjectCard` (stretched link dentro del `<h4>`, guardas, `relative z-10` en acciones, formulario y confirmación), pines en `tests/proyectos-tab.test.mjs` y 4 flujos nuevos en `e2e/proyectos.spec.ts`. Suite 1450/1450, typecheck 0. `pnpm e2e` no corrió: `webServer` no puede levantar `pnpm dev --port 3100` porque hay otro `next dev` activo en el mismo directorio (puerto 3000).
- T6 — S1,S4 — worker — pending — F5: sección «Tus proyectos» de `/ayuda`, fila 013 de `advisor-plans/README.md` a DONE y cierre de este documento.

## Log

- L1 — 2026-12-21 — Pedido original (verbatim): «ahora unos temas de diseño ui, en el tab de proyectos, el listado quiero que lo pueda ordenar por el mas nuevo o mas antiguo o por orden alfabetico, arma un plan de como hacerlo, tambien que haya hover sobre los card de proyectos, y que pueda cliquear en el card o en el boton de abrir».
- L2 — 2026-12-21 — D1 confirmado por el usuario (verbatim): «Por última modificación (recomendado)». Se fija `updatedAt` como criterio de «más reciente / más antiguo».
- L3 — 2026-12-21 — Plan 013 escrito, revisado contra el código (D6 corregido para conservar el heading accesible y los e2e) y commiteado en `73bbb5d` («vamos con a»).
- L4 — 2026-12-22 — Usuario (verbatim): «revisa porque hay commits nuevos, puedes hacer el plan en un branch nuevo y luego mergeamos? porque estoy trabajando en main». Revisados los 5 commits de enlace: no tocan los archivos centrales del plan, pero corren las líneas de `components/load-calculator.tsx`; plan re-basado a `4f6a591` y rama `feat/proyectos-orden-hover` creada.
- L5 — 2026-12-22 — Usuario (verbatim): «ya esta todo comiteado». Checkout pasado a `feat/proyectos-orden-hover`; arranca la ejecución de F0–F5.
- L6 — 2026-12-22 — T2 (F1) en `c90ddf3`: `lib/proyectos-sort.ts` + `tests/proyectos-sort.test.mjs` (9 tests). RED `ERR_MODULE_NOT_FOUND`; GREEN 9/9, suite 1443/1443, typecheck 0. T4 se absorbió en T3 para que `sort`/`onSortChange` lleguen al componente en la misma unidad que la persistencia y no quede `typecheck` rojo.
- L7 — 2026-12-22 — T3 (F2+F3) en `dd619ae`: `parseStoredProjectSort`, efecto gateado por `projectSortLoaded`, cableado en `load-calculator.tsx`, select «Ordenar por» con las tres opciones y pines nuevos. Suite 1449/1449, typecheck 0. `ProjectCard` intacta (F4 pendiente).
- L8 — 2026-12-22 — T1 (F0) en `a83d71a`: artboard `07-orden-hover-clic.html` + entrada 07 en `design.json`. Canvas abierto en `http://127.0.0.1:55737/mMUztiie1AJWEbbOWpIXF-R45Ze0_YHX/d/proyectos-tab/`. Nota: en el árbol convive trabajo ajeno stageado (`help-doc.tsx`, `lib/load-report*.ts`, tests de ayuda y load-report); los commits de esta feature usan `git commit --only` con sus rutas.
- L9 — 2026-12-22 — T5 (F4) en `570f7bf`: `ProjectCard` con `relative`, hover/foco solo en tarjeta inactiva, botón del nombre dentro del `<h4>` con `after:absolute after:inset-0` y sin `aria-label`, guardas `isActive || readOnly || renaming || confirmingDelete`, `relative z-10` en fila de acciones, formulario y confirmación. Suite 1450/1450, typecheck 0. `pnpm e2e` bloqueado por el `next dev` activo en el puerto 3000; `next-env.d.ts` que tocó el intento fue restaurado. T6 (F5) queda a la espera de definir el trabajo ajeno stageado que también edita `components/help-doc.tsx`.
