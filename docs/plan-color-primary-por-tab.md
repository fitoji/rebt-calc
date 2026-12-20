# Plan · Color primary por pestaña

Cada pestaña (módulo) tiene su propio color primary: al estar en ella, los controles
primarios y el anillo de foco toman su color. La identidad de color se mantiene en modo
cálculo y didáctico, con variantes de contraste para claro y oscuro. El color de cada
pestaña es un token CSS, pensado para que en el futuro los ajustes permitan
personalizarlo por usuario.

## Decisiones cerradas

1. Cada pestaña usa su propio primary, con la paleta propuesta; el `--primary` global
   deja de ser el «naranja de todos» dentro de las pestañas.
2. El anillo de foco (`--ring`) sigue el color de la pestaña.
3. «Cuadros» tiene color propio (deja de copiar el acento de DI).

## Decisiones abiertas (con default recomendado)

1. **Qué queda en `--primary` fuera de una pestaña**: páginas `/ayuda` y `/requisitos`,
   header y primer render antes del efecto. *Recomendado*: se conserva el `--primary`
   por modo que existe hoy como default neutro; las reglas `html[data-active-tab]` solo
   lo reasignan dentro de la calculadora.
2. **Qué valor escribe el atributo raíz**: *recomendado* `activeTabValue` (la pestaña
   visible activa, ya resuelta por `resolveActiveTab`). Alternativa: `effectiveActiveTab`
   (`railTabValue`, `components/load-calculator.tsx:146-148`), que es lo que muestra el
   rail de proyecto — con el scope raíz el rail se tiñe con el color de la pestaña
   activa aunque muestre datos de Cargas cuando estás en Resumen o Administrativos.
3. **`lib/tab-theme.ts`**: *recomendado* fuera de esta implementación (el contrato CSS
   ya alcanza). Si se aprueba el feature de settings, se crea ahí y hay que resolver la
   copia de `TAB_ORDER`, hoy duplicada a propósito entre
   `lib/tab-visibility.ts:24-25` y `components/load-calculator.tsx:92` con un test que
   pina ambos literales.

## Paleta propuesta

| Pestaña | Color |
| --- | --- |
| Resumen | marca (teal) |
| Cargas | azul |
| LGA | naranja |
| DI | rojo |
| Cuadros | magenta |
| Esquema | ámbar (ya lo tiene) |
| Administrativos | pizarra / azul grisáceo |

Los valores exactos se calibran con `table-color` y los tests de contraste: hay que
verificar AA para texto sobre relleno, hover, anillo e icono.

> **Colisión a vigilar**: el rojo de DI debe quedar visualmente separado de
> `--danger` (`#b91c1c`, acciones destructivas y errores). Los controles destructivos
> siguen usando `--danger`; el rojo de DI usa otra luminosidad/saturación.

## Estado actual (verificado)

- Acentos por pestaña: `--tab-lga`, `--tab-di`, `--tab-esquema` (+ `-soft`, `-ink`) en
  `app/styles/themes.css`. El acento activo se reasigna en `app/styles/tabs.css` vía
  `[data-active-tab='…']` a `--tab-accent`, que consumen indicador, punto y menú móvil.
  `--tab-esquema` no tiene `-soft` ni `-ink` y solo se declara en `:root`/`.dark`
  (`themes.css:127,286`).
- `--primary` es global y se declara una vez por tema (cálculo claro `#d87943`, oscuro
  `#e78a53`; didáctico índigo). Lo consumen `components/ui/button.tsx`,
  `switch.tsx`, `checkbox.tsx`, `radio-group.tsx`, `field.tsx` y `--ring`.
- **El color se declara en 6 bloques**, no en 4: `:root`, `.dark`,
  `html[data-explanation-mode="didactic"]`, `html.dark[…="didactic"]`,
  `html[data-explanation-mode="calculation"]`, `html.dark[…="calculation"]`.
  Los tokens nuevos se declaran en los 6: `tests/theme.test.mjs:49-66` exige valor en
  `.dark {` y `tests/design-tokens.test.mjs:35-50` declaración en `:root` + alias
  `--color-<token>` en `@theme inline`.
- Guardas y qué pina cada una:
  - `tests/contrast.test.mjs`: cascade por bloque (`:120-147`), `resolve()` sigue
    **un solo nivel** de `var()` (`:33-39`), `rawTokens()` solo acepta
    `oklch(...)` / `var(--x)` / `#hex` terminados en `;` (`:25`), pares de texto
    (`:93-120`) y de UI (`:122-125`).
  - `tests/design-tokens.test.mjs:83-108`: dots `bg-brand-mark` / `bg-tab-lga` /
    `bg-tab-di`, reglas `.tab-bar[data-active-tab='lga'|'di']` y el assert
    «cargas is the default accent» (`.tab-bar { --tab-accent: var(--brand-mark) }`).
  - `tests/theme.test.mjs:49-66`: lista hardcodeada de tokens con valor oscuro.
  - `tests/explanation-mode.test.mjs:62-64`: `--primary: #d87943` y `#e78a53`.
- Verificado, **sin cambios**: `tests/shadcn-migration.test.mjs` no toca `--primary`;
  ningún e2e usa `data-active-tab`; la pestaña activa no se persiste
  (`useState('cargas')` en `load-calculator.tsx:225`, único setter en `:670`), así que
  el tab inicial es siempre `cargas`.

## Arquitectura

### Tokens por pestaña (en los 6 bloques)

```
--tab-<id>:                      /* acento: punto, indicador, barra */
--tab-<id>-primary:              /* relleno del control primario */
--tab-<id>-primary-foreground:   /* texto sobre el relleno (AA obligatorio) */
--tab-<id>-primary-hover:        /* hover explícito, no derivado del primary */
--tab-<id>-soft / -ink:          /* tintes; en esquema hay que crearlos */
```

- `primary-hover`, `foreground` y `soft/ink` se declaran explícitos (no con
  `color-mix()` ni `rgb()`): el harness de contraste (`rawTokens`, `tests/contrast.test.mjs:25`)
  solo captura valores que empiezan por `oklch(`, `var(--…)` o `#hex` y terminan en `;`.
  Un `oklch(… / 10%)` pasa, pero `color-mix()` no se resuelve: quedaría fuera del test
  sin error visible.
- **Acento y primary comparten hue**: el indicador y el punto de la pestaña tienen que
  leerse del mismo color que los botones. Dos caminos: declarar `--tab-<id>` con el
  mismo literal que `--tab-<id>-primary`, o aliasarlo con `var()` — esto último
  obliga a que `resolve()` siga cadenas de `var()`.

### Scope a nivel raíz

Los diálogos (`download-dialog`, `line-tables-dialog`, settings) se renderizan en
portals fuera de `TabsContent`, así que no heredarían variables scoped al panel. Por
eso el mapeo va en `html`:

```css
html[data-active-tab='di'] {
  --primary: var(--tab-di-primary);
  --primary-foreground: var(--tab-di-primary-foreground);
  --primary-hover: var(--tab-di-primary-hover);
  --ring: var(--tab-di-primary);
}
```

- Un efecto en `LoadCalculator` escribe `document.documentElement.dataset.activeTab`
  con el valor elegido en «Decisiones abiertas» (2) y **lo limpia al desmontar**, para
  que `/ayuda` y `/requisitos` no hereden el color de la última pestaña.
- **`app/layout.tsx` no se toca**: no se hardcodea `data-active-tab` en el `<html>` del
  server (esas dos páginas comparten `RootLayout` y quedarían teñidas con Cargas).
  Como el tab inicial es `cargas`, el efecto lo fija antes de que el usuario interactúe.
- Resultado: en DI todo primary (botones, switch, foco) es rojo, incluidos los
  diálogos abiertos desde esa pestaña y el header (switch de modo didáctico, links a
  `/requisitos` y `/ayuda` en `load-calculator.tsx:1326`); la barra conserva el punto
  de color de cada pestaña con su tono.
- **Cascada y especificidad (corregido)**: los bloques de modo tienen especificidad
  distinta según el tema:
  `html[data-explanation-mode]` = (0,1,1) y `html.dark[data-explanation-mode]` =
  (0,2,1). Una regla `html[data-active-tab]` sola (0,1,1) **pierde en modo noche**
  contra el bloque `html.dark[data-explanation-mode]`, que pisaría el `--primary` de
  la pestaña. Por eso las reglas van en **dos selectores**, al final de `themes.css`:
  `html[data-active-tab='<id>']` y `html.dark[data-active-tab='<id>']` (este último
  (0,2,1), que empata con `html.dark[data-explanation-mode]` y gana por orden).
  Cualquier test de cascada debe cubrir el par claro y el oscuro de cada modo.

### Variantes por modo y tema

- El **hue es identidad estable** de cada pestaña en los 4 contextos efectivos
  (cálculo/didáctico × claro/oscuro); solo se ajusta luminosidad/saturación para
  cumplir AA (didáctico usa bordes negros duros; cálculo papeles claros). Nada de
  reapuntar el hue en didáctico (hoy `--tab-di` pasa de naranja a índigo: eso es lo que
  se elimina).
- **No cambian** los colores semánticos: warning, danger, tablas normativas, tipos del
  esquema unifilar y colores de circuitos. No son marca.
- **PDF fuera de alcance**: `lib/pdf-theme.ts` mantiene su paleta propia.

## Preparado para settings futuros (sin alcance ahora)

- Los **defaults viven en CSS** (los 6 bloques), tal como se pidió: `--tab-di-primary`
  es la fuente de verdad visual.
- Override de usuario: se guarda **un solo color base** por pestaña (no el par
  claro/oscuro), se valida contra AA y se calculan las variantes por tema; se aplica con
  `setProperty` sobre `--tab-<id>-primary/foreground/hover` y se recalcula al cambiar
  tema/modo. Persistencia en `localStorage` (`electrocalc-tab-colors`).
  Ningún componente cambia.
- El catálogo de pestañas (`lib/tab-theme.ts`) se decide en «Decisiones abiertas» (3).

## Archivos a tocar

| Archivo | Cambio |
| --- | --- |
| `app/styles/themes.css` | Tokens por pestaña en los 6 bloques + mapeo `html[data-active-tab]` al final |
| `app/globals.css` | Alias `--color-tab-*` nuevos en `@theme inline` (uno por token nuevo) |
| `app/styles/tabs.css` | `[data-active-tab]` extendido a los 7 módulos (barra y menú móvil) |
| `components/load-calculator.tsx` | `TAB_META` con `bg-tab-<id>`; efecto que escribe y limpia el atributo raíz |
| `app/layout.tsx` | **Sin cambios** (ver Scope) |
| `tests/contrast.test.mjs` | Cascade con `html[data-active-tab='<id>']` (7 tabs × 6 temas), `resolve()` con cadenas de `var()`, pares nuevos: primary/foreground, foreground/hover, ink/soft, primary sobre `--background` (icono del switch, `switch.tsx:28`), primary sobre `--paper` como texto (links, `field.tsx:138`), ring sobre paper, surface-page, surface-muted y panel |
| `tests/design-tokens.test.mjs` | Reescribir los asserts de `:83-108`: dots por tab, acento por tab y default de la barra; ampliar el grupo de tokens de `:35-50` |
| `tests/theme.test.mjs` | Sumar los tokens nuevos a la lista de `:49-66` |
| `tests/explanation-mode.test.mjs` | Quitar el hardcode de `--primary: #d87943` / `#e78a53` (`:62-64`) |
| `design/system.md` | Regenerar la sección de tokens (hoy documenta los valores viejos) |

## Fases

1. **Tokens y paleta**: definir `--tab-<id>*` en los 6 bloques; calibrar con contraste
   AA y `table-color`; verificar el rojo de DI contra `--danger`.
2. **Scope y atributo raíz**: reglas `html[data-active-tab]` al final de `themes.css`,
   efecto con cleanup en `load-calculator`, default neutro fuera de pestañas.
3. **Acentos y puntos**: extender `tabs.css` y `TAB_META` a los 7 módulos.
4. **Tests y docs**: actualizar las 4 suites (harness de contraste incluido) y
   `design/system.md`.
5. **Futuro (fuera de este plan)**: diálogo de personalización en ajustes.

## Riesgos y trampas

- DI rojo vs `--danger` (ver arriba).
- Portals: scope de panel no alcanza a los diálogos; va en `html`.
- Orden de cascade entre bloques de modo y `html[data-active-tab]`.
- El harness de contraste no ve las reglas nuevas ni las cadenas de `var()` si no se
  extiende; y solo acepta literales sin alfa ni `color-mix`.
- `design-tokens.test.mjs` no se «extiende»: sus asserts de acento y de default de la
  barra cambian de raíz.
- `TAB_META` hoy comparte `bg-brand-mark` entre Resumen, Cargas y Administrativos, y
  Cuadros copia `bg-tab-di`: deben pasar a su token propio. `--tab-esquema` no tiene
  `-soft`/`-ink`.
- El rail de proyecto y el header también heredan el color de la pestaña activa
  (ver «Decisiones abiertas» 2).
