# Logo de la empresa instaladora en ELEC-3 / ELEC-2 y límite de tamaño

Plan: sin plan escrito (cambio directo pedido por el usuario) · Rama: `feat/logo-empresa-elec` · Baseline: `b993f6d` (main) · Runner: `pnpm test` + `pnpm typecheck` + `pnpm build`

## Specs

S0. Contexto (verbatim): «revisa que ahora podemos agregar loco de la empressa instaladora». El logo ya se carga en Administrativos → Empresa instaladora y en el diálogo del membrete, y vive en `ProjectInfo.logo` (por proyecto, `project_info`).

S1. Usuario (verbatim): «en 1. me gustaria un boton dentro de elec3 y elec2 para decidir si queremos o no ponerlo. 3. pon un limite razonable». Referencias de la revisión previa: (1) ELEC-3 no imprime el logo; (3) no hay límite de tamaño para el logo.

S2. Toggle en ELEC-3 y ELEC-2: botón `aria-pressed` «Incluir logo» en las barras de herramientas de las vistas (`components/elec3-preview.tsx`, `components/elec2-preview.tsx`); `logo` llega como prop desde `components/load-calculator.tsx` (`projectInfo.logo`); si no hay logo el botón no se muestra (o queda deshabilitado y explicado); por defecto **incluido**; estado local del diálogo.

S3. ELEC-3: con el toggle activo, el logo se imprime en la cabecera del PDF (`lib/elec3-pdf.ts`, banda superior, sin tapar título ni «NÚM.») y en el documento Word (`lib/elec3-doc.ts`) si es directo; el XLSX puede quedar sin logo (documentar). La vista en pantalla del diálogo también muestra el logo cuando está incluido. Con el toggle apagado, ninguna salida de ELEC-3 lleva logo.

S4. ELEC-2: con el toggle activo, el logo se dibuja dentro del cajetín de la lámina (`components/elec2-sheet.tsx`, `<image>` SVG con el data URL en una zona libre del cajetín); la exportación a PDF lo hereda al serializar la capa `#elec2-sheet-layer`, y con «Ocultar cajetín» se oculta junto al cajetín. Con el toggle apagado, no aparece.

S5. Límite de tamaño: `MAX_LOGO_BYTES = 512 * 1024` (512 KB), tipos permitidos `image/png`, `image/jpeg`, `image/webp`; helper compartido `lib/logo-file.ts`; mensaje de error visible (`role="alert"`) «El logo no puede superar 512 KB.» (y tipo no permitido) en Administrativos → Empresa instaladora y en el diálogo del membrete; el input se limpia tras leer para permitir reelegir el mismo archivo. Además el formato de `addImage` se deriva del data URL (`PNG` / `JPEG`) en `load-report-pdf.ts` y ELEC-3 (bug previo: se pasaba siempre `'PNG'`).

## Tasks

- T1 — S0,S5 — inline — pending — `lib/logo-file.ts` (límite, tipos, lectura a data URL con error), uso en `components/administrative-panel.tsx` y `components/project-info-dialog.tsx`; formato de `addImage` en `lib/load-report-pdf.ts`.
- T2 — S1,S2,S3 — inline — pending — logo/toggle en ELEC-3 (`components/elec3-preview.tsx`, `lib/elec3-pdf.ts`, `lib/elec3-doc.ts`, `components/load-calculator.tsx`).
- T3 — S1,S2,S4 — inline — pending — logo/toggle en ELEC-2 (`components/elec2-preview.tsx`, `components/elec2-sheet.tsx`, `components/load-calculator.tsx`).
- T4 — S1–S5 — inline — pending — tests de helper/UI/exportaciones, pines, `pnpm test` + `pnpm typecheck` + `pnpm build`.

## Log

L1 (verbatim): «revisa que ahora podemos agregar loco de la empressa instaladora»
L2 (verbatim): «en 1. me gustaria un boton dentro de elec3 y elec2 para decidir si queremos o no ponerlo. 3. pon un limite razonable»

- 2026-12-21 — Revisión previa: logo ya cargable en Administrativos (Empresa instaladora) y diálogo; persiste en `ProjectInfo.logo`; solo el PDF de memoria lo imprime (`load-report-pdf.ts:125-134`) y con formato `'PNG'` fijo; ELEC-3/ELEC-2 no lo usan; sin límite de tamaño. Se crea la rama `feat/logo-empresa-elec` desde `main` (`b993f6d`).
