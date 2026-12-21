# Design system — Electro-cálculos (REBT)

Extraído de `app/globals.css`, `app/styles/themes.css`, `app/styles/*.css`, `app/layout.tsx`, `components/ui/*` y los componentes que consumen los tokens. Solo valores presentes en las fuentes.

La app declara la paleta **seis veces** en `app/styles/themes.css`: `:root` (`:3`), `.dark` (`:248`), `html[data-explanation-mode="calculation"]` (`:618`) / `html.dark[data-explanation-mode="calculation"]` (`:719`) y `html[data-explanation-mode="didactic"]` (`:397`) / `html.dark[data-explanation-mode="didactic"]` (`:510`). `app/globals.css` ya no declara paleta: solo importa las hojas de `app/styles/` y traduce los tokens a utilidades Tailwind con `@theme inline`.

`app/layout.tsx:53` sirve `<html data-explanation-mode="calculation">`; el script de arranque (`app/layout.tsx:39-41`, inyectado en `:58`) lee `localStorage` y, antes del primer pintado, cambia el modo a `didactic` si estaba guardado y añade la clase `dark` cuando `electrocalc-theme === 'dark'`. El **modo por defecto es `calculation` claro**, y los hex de este documento son los que se ven. Las fuentes llegan por `next/font` (`app/layout.tsx:6-9`): `--font-geist-mono`, `--font-jetbrains-mono`, `--font-dm-sans` y `--font-space-mono`.

Los bloques de modo solo redeclaran los nombres que cambian; el resto hereda de `:root`. Cada tabla cita la línea que gana en el modo indicado.

## Color — modo `calculation` (por defecto)

### Superficies
| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--surface-page` | `#f5f6f8` | fondo de la app | `app/styles/themes.css:640` |
| `--paper` | `#ffffff` | tarjetas, paneles, barra de tabs, cabecera | `app/styles/themes.css:639` |
| `--surface-muted` | `#f3f4f6` | pozos y métricas secundarias | `app/styles/themes.css:641` |
| `--line` | `#e5e7eb` | bordes de tarjeta y separadores | `app/styles/themes.css:642` |
| `--line-soft` | `#eeeeee` | separadores internos de tabla | `app/styles/themes.css:643` |

### Tinta
| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--ink` | `#111827` | texto principal y títulos | `app/styles/themes.css:644` |
| `--ink-strong` | `#111827` | títulos fuertes / tab activa | `app/styles/themes.css:645` |
| `--ink-soft` | `#111827` | subtítulos de sección / ítem de menú | `app/styles/themes.css:646` |
| `--ink-muted` | `#68707d` | texto de apoyo | `app/styles/themes.css:647` |
| `--ink-subtle` | `#68707d` | párrafos de la intro | `app/styles/themes.css:648` |
| `--ink-faint` | `#5f6673` | eyebrows, hints, labels | `app/styles/themes.css:649` |
| `--ink-ghost` | `#6b7280` | texto deshabilitado / asa de reorden | `app/styles/themes.css:650` |

### Marca
| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--brand` | `#527575` | teal de marca: iconos, acentos, links | `app/styles/themes.css:651` |
| `--brand-strong` | `#527575` | hover de marca | `app/styles/themes.css:652` |
| `--brand-ink` | `#111827` | texto sobre `brand-soft` | `app/styles/themes.css:653` |
| `--brand-soft` | `#eeeeee` | chips y fondos suaves de marca | `app/styles/themes.css:654` |
| `--brand-line` | `#d87943` | borde de acento cálido | `app/styles/themes.css:655` |
| `--brand-mark` | `#d87943` | punto/marca de acento | `app/styles/themes.css:656` |
| `--brand-on-panel` | `#e78a53` | cifras, eyebrows y barras dentro del panel oscuro | `app/styles/themes.css:657` |

Dentro de la calculadora, las reglas `html[data-active-tab='<id>']` y `html.dark[data-active-tab='<id>']` del final de `themes.css` (`:840-1062`) reapuntan los alias a los tokens de la pestaña activa: `--primary` y `--ring` = `--tab-<id>-primary`, `--primary-foreground` = `--tab-<id>-primary-foreground`, `--primary-hover` = `--tab-<id>-primary-hover`, `--brand`/`--brand-line`/`--brand-mark` = `--tab-<id>-primary`, `--brand-strong` = `--tab-<id>-primary-hover`, `--brand-ink` = `--tab-<id>-ink`, `--brand-soft` = `--tab-<id>-soft`, `--brand-on-panel` = el hex brillante de la paleta oscura de esa pestaña (el panel es oscuro en los seis temas) y los velos `--control-hover`/`--control-hover-line` = `color-mix(in oklab, var(--tab-<id>-primary) 14%, transparent)` y `color-mix(in oklab, var(--border), var(--tab-<id>-primary) 45%)`. Así cabecera, rail, chips, acordeones y tarjetas siguen el color de la pestaña. Fuera de una pestaña (`/ayuda`, `/requisitos`) valen los valores neutros de arriba.

### Acción
| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--primary` | `#d87943` | default neutro fuera de pestañas; dentro de la calculadora lo reemplaza la pestaña activa | `app/styles/themes.css:625` |
| `--primary-hover` | `#bd6533` | hover del primario neutro | `app/styles/themes.css:627` |
| `--primary-foreground` | `#ffffff` | texto del primario neutro | `app/styles/themes.css:626` |
| `--border` | `#e5e7eb` | borde por defecto de controles | `app/styles/themes.css:636` |
| `--input` | `#6b7280` | borde de campo (3,1:1 sobre tarjeta) | `app/styles/themes.css:637` |
| `--ring` | `#527575` | anillo de foco con marca (5,2:1) | `app/styles/themes.css:638` |
| `--secondary` | `#527575` | relleno secundario | `app/styles/themes.css:628` |
| `--secondary-foreground` | `#ffffff` | texto sobre secundario | `app/styles/themes.css:629` |
| `--destructive` | `#ef4444` | acción destructiva | `app/styles/themes.css:634` |
| `--destructive-foreground` | `#fafafa` | texto sobre destructivo | `app/styles/themes.css:635` |
| `--danger` | `#b91c1c` | texto y borde de error | `app/styles/themes.css:667` |
| `--control-hover` | `color-mix(in oklab, var(--ink) 10%, transparent)` | velo de hover; vive en `:root` y las reglas por pestaña lo tiñen | `app/styles/themes.css:91` |
| `--control-hover-line` | `color-mix(in oklab, var(--border), var(--ink) 22%)` | borde que se densifica al acercarse | `app/styles/themes.css:92` |

### Panel de resultado (oscuro)
| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--panel` | `#111827` | fondo del panel de resultado | `app/styles/themes.css:658` |
| `--panel-foreground` | `#c1c1c1` | texto del panel | `app/styles/themes.css:659` |
| `--panel-muted` | `#888888` | labels P1–P5 y leyendas | `app/styles/themes.css:660` |
| `--panel-line` | `#222222` | separadores y pista de las barras | `app/styles/themes.css:661` |
| `--panel-edge` | `#333333` | pozo de notas del panel | `app/styles/themes.css:662` |

### Avisos y notas
| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--warning-soft` | `#f3f4f6` | fondo de aviso | `app/styles/themes.css:663` |
| `--warning-ink` | `#111827` | texto de aviso | `app/styles/themes.css:664` |
| `--warning-mark` | `#d87943` | marca de aviso | `app/styles/themes.css:665` |
| `--warning-on-panel` | `#d87943` | aviso dentro del panel oscuro | `app/styles/themes.css:666` |
| `--note-sand` | `#eeeeee` | fondo de nota de fuente | `app/styles/themes.css:668` |
| `--note-sand-ink` | `#111827` | texto de nota de fuente | `app/styles/themes.css:669` |

### Color por pestaña

Cada pestaña declara seis tokens por variante clara y oscura: `--tab-<id>` (acento), `--tab-<id>-primary` (relleno), `--tab-<id>-primary-foreground` (texto sobre el relleno), `--tab-<id>-primary-hover`, `--tab-<id>-soft` (tinte) y `--tab-<id>-ink` (texto tintado). El efecto de `LoadCalculator` escribe `data-active-tab` en `<html>` y lo limpia al desmontar. En los bloques didácticos (`:449-490` y `:562-603`) estos mismos nombres repiten exactamente estos hex.

| Token | Valor (claro) | Fuente |
| --- | --- | --- |
| `--tab-resumen` | `#0f766e` | `app/styles/themes.css:670` |
| `--tab-resumen-primary` | `#0f766e` | `app/styles/themes.css:671` |
| `--tab-resumen-primary-foreground` | `#ffffff` | `app/styles/themes.css:672` |
| `--tab-resumen-primary-hover` | `#0b5f59` | `app/styles/themes.css:673` |
| `--tab-resumen-soft` | `#e6f4f1` | `app/styles/themes.css:674` |
| `--tab-resumen-ink` | `#0b4a45` | `app/styles/themes.css:675` |
| `--tab-cargas` | `#2563eb` | `app/styles/themes.css:676` |
| `--tab-cargas-primary` | `#2563eb` | `app/styles/themes.css:677` |
| `--tab-cargas-primary-foreground` | `#ffffff` | `app/styles/themes.css:678` |
| `--tab-cargas-primary-hover` | `#1d4ed8` | `app/styles/themes.css:679` |
| `--tab-cargas-soft` | `#e8f0ff` | `app/styles/themes.css:680` |
| `--tab-cargas-ink` | `#1e3a8a` | `app/styles/themes.css:681` |
| `--tab-lga` | `#c2410c` | `app/styles/themes.css:682` |
| `--tab-lga-primary` | `#c2410c` | `app/styles/themes.css:683` |
| `--tab-lga-primary-foreground` | `#ffffff` | `app/styles/themes.css:684` |
| `--tab-lga-primary-hover` | `#9a3412` | `app/styles/themes.css:685` |
| `--tab-lga-soft` | `#fff1e6` | `app/styles/themes.css:686` |
| `--tab-lga-ink` | `#7c2d12` | `app/styles/themes.css:687` |
| `--tab-di` | `#e11d48` | `app/styles/themes.css:688` |
| `--tab-di-primary` | `#e11d48` | `app/styles/themes.css:689` |
| `--tab-di-primary-foreground` | `#ffffff` | `app/styles/themes.css:690` |
| `--tab-di-primary-hover` | `#be123c` | `app/styles/themes.css:691` |
| `--tab-di-soft` | `#ffe9ee` | `app/styles/themes.css:692` |
| `--tab-di-ink` | `#881337` | `app/styles/themes.css:693` |
| `--tab-interiores` | `#c026d3` | `app/styles/themes.css:694` |
| `--tab-interiores-primary` | `#c026d3` | `app/styles/themes.css:695` |
| `--tab-interiores-primary-foreground` | `#ffffff` | `app/styles/themes.css:696` |
| `--tab-interiores-primary-hover` | `#a21caf` | `app/styles/themes.css:697` |
| `--tab-interiores-soft` | `#fbe9ff` | `app/styles/themes.css:698` |
| `--tab-interiores-ink` | `#701a75` | `app/styles/themes.css:699` |
| `--tab-esquema` | `#b45309` | `app/styles/themes.css:700` |
| `--tab-esquema-primary` | `#b45309` | `app/styles/themes.css:701` |
| `--tab-esquema-primary-foreground` | `#ffffff` | `app/styles/themes.css:702` |
| `--tab-esquema-primary-hover` | `#92400e` | `app/styles/themes.css:703` |
| `--tab-esquema-soft` | `#fff5db` | `app/styles/themes.css:704` |
| `--tab-esquema-ink` | `#78350f` | `app/styles/themes.css:705` |
| `--tab-administrativos` | `#64748b` | `app/styles/themes.css:706` |
| `--tab-administrativos-primary` | `#64748b` | `app/styles/themes.css:707` |
| `--tab-administrativos-primary-foreground` | `#ffffff` | `app/styles/themes.css:708` |
| `--tab-administrativos-primary-hover` | `#475569` | `app/styles/themes.css:709` |
| `--tab-administrativos-soft` | `#eef1f5` | `app/styles/themes.css:710` |
| `--tab-administrativos-ink` | `#1e293b` | `app/styles/themes.css:711` |

| Token | Valor (oscuro) | Fuente |
| --- | --- | --- |
| `--tab-resumen` | `#5eead4` | `app/styles/themes.css:771` |
| `--tab-resumen-primary` | `#5eead4` | `app/styles/themes.css:772` |
| `--tab-resumen-primary-foreground` | `#000000` | `app/styles/themes.css:773` |
| `--tab-resumen-primary-hover` | `#99f6e4` | `app/styles/themes.css:774` |
| `--tab-resumen-soft` | `#122b28` | `app/styles/themes.css:775` |
| `--tab-resumen-ink` | `#99f6e4` | `app/styles/themes.css:776` |
| `--tab-cargas` | `#60a5fa` | `app/styles/themes.css:777` |
| `--tab-cargas-primary` | `#60a5fa` | `app/styles/themes.css:778` |
| `--tab-cargas-primary-foreground` | `#000000` | `app/styles/themes.css:779` |
| `--tab-cargas-primary-hover` | `#93c5fd` | `app/styles/themes.css:780` |
| `--tab-cargas-soft` | `#172554` | `app/styles/themes.css:781` |
| `--tab-cargas-ink` | `#bfdbfe` | `app/styles/themes.css:782` |
| `--tab-lga` | `#fb923c` | `app/styles/themes.css:783` |
| `--tab-lga-primary` | `#fb923c` | `app/styles/themes.css:784` |
| `--tab-lga-primary-foreground` | `#000000` | `app/styles/themes.css:785` |
| `--tab-lga-primary-hover` | `#fdba74` | `app/styles/themes.css:786` |
| `--tab-lga-soft` | `#3a2412` | `app/styles/themes.css:787` |
| `--tab-lga-ink` | `#fed7aa` | `app/styles/themes.css:788` |
| `--tab-di` | `#fa4d6a` | `app/styles/themes.css:789` |
| `--tab-di-primary` | `#fa4d6a` | `app/styles/themes.css:790` |
| `--tab-di-primary-foreground` | `#000000` | `app/styles/themes.css:791` |
| `--tab-di-primary-hover` | `#fb7185` | `app/styles/themes.css:792` |
| `--tab-di-soft` | `#3b1219` | `app/styles/themes.css:793` |
| `--tab-di-ink` | `#fecdd3` | `app/styles/themes.css:794` |
| `--tab-interiores` | `#e879f9` | `app/styles/themes.css:795` |
| `--tab-interiores-primary` | `#e879f9` | `app/styles/themes.css:796` |
| `--tab-interiores-primary-foreground` | `#000000` | `app/styles/themes.css:797` |
| `--tab-interiores-primary-hover` | `#f0abfc` | `app/styles/themes.css:798` |
| `--tab-interiores-soft` | `#3d1a3f` | `app/styles/themes.css:799` |
| `--tab-interiores-ink` | `#f5d0fe` | `app/styles/themes.css:800` |
| `--tab-esquema` | `#fbbf24` | `app/styles/themes.css:801` |
| `--tab-esquema-primary` | `#fbbf24` | `app/styles/themes.css:802` |
| `--tab-esquema-primary-foreground` | `#000000` | `app/styles/themes.css:803` |
| `--tab-esquema-primary-hover` | `#fcd34d` | `app/styles/themes.css:804` |
| `--tab-esquema-soft` | `#3a2c10` | `app/styles/themes.css:805` |
| `--tab-esquema-ink` | `#fde68a` | `app/styles/themes.css:806` |
| `--tab-administrativos` | `#94a3b8` | `app/styles/themes.css:807` |
| `--tab-administrativos-primary` | `#94a3b8` | `app/styles/themes.css:808` |
| `--tab-administrativos-primary-foreground` | `#000000` | `app/styles/themes.css:809` |
| `--tab-administrativos-primary-hover` | `#cbd5e1` | `app/styles/themes.css:810` |
| `--tab-administrativos-soft` | `#1e293b` | `app/styles/themes.css:811` |
| `--tab-administrativos-ink` | `#cbd5e1` | `app/styles/themes.css:812` |

### Tablas normativas

Valores de `:root`; los bloques de modo no los redeclaran (el modo oscuro los invierte en `.dark`, ver más abajo). El `@theme inline` de `app/globals.css` mapea las tablas ITA y de coeficiente de simultaneidad a `--color-table-*`.

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--table-head` | `#2563eb` | cabecera de la tabla de tipos ITA | `app/styles/themes.css:7` |
| `--table-head-text` | `#ffffff` | texto de esa cabecera (5,17:1) | `app/styles/themes.css:8` |
| `--table-row-odd` | `#d7e5ff` | fila impar ITA | `app/styles/themes.css:9` |
| `--table-row-even` | `#e8f0ff` | fila par ITA | `app/styles/themes.css:10` |
| `--table-row-text` | `#000000` | texto de las filas ITA | `app/styles/themes.css:11` |
| `--table-cs-head` | `#0b4f82` | cabecera de coeficiente de simultaneidad | `app/styles/themes.css:14` |
| `--table-cs-head-text` | `#ffffff` | texto de esa cabecera (8,55:1) | `app/styles/themes.css:15` |
| `--table-cs-row-odd` | `#d6e8fc` | tira impar celeste | `app/styles/themes.css:16` |
| `--table-cs-row-even` | `#ecf5fe` | tira par celeste | `app/styles/themes.css:17` |
| `--table-cs-row-text` | `#000000` | texto de las tiras celestes | `app/styles/themes.css:18` |
| `--conductor-head` | `#0369a1` | cabecera de la tabla de conductores (Guía-BT-26) | `app/styles/themes.css:76` |
| `--conductor-head-text` | `#ffffff` | texto de esa cabecera | `app/styles/themes.css:77` |
| `--conductor-row-odd` | `#d6e3ef` | fila impar de conductores | `app/styles/themes.css:78` |
| `--conductor-row-even` | `#e8f0f6` | fila par de conductores | `app/styles/themes.css:79` |
| `--conductor-row-text` | `#000000` | texto de las filas de conductores | `app/styles/themes.css:80` |

### Categóricos del esquema unifilar

Seis tipos que deben distinguirse entre sí en el plano; viven una sola vez en `:root` (`:169-187`) y el modo oscuro los aclara en `.dark` (`:366-377`).

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--kind-dwelling` | `#2563eb` | trazo de vivienda | `app/styles/themes.css:176` |
| `--kind-dwelling-ink` | `#1d4ed8` | rótulo de vivienda | `app/styles/themes.css:177` |
| `--kind-local` | `#b45309` | trazo de local | `app/styles/themes.css:178` |
| `--kind-local-ink` | `#92400e` | rótulo de local | `app/styles/themes.css:179` |
| `--kind-common` | `#047857` | trazo de servicios comunes | `app/styles/themes.css:180` |
| `--kind-common-ink` | `#065f46` | rótulo de servicios comunes | `app/styles/themes.css:181` |
| `--kind-garage` | `#475569` | trazo de garaje | `app/styles/themes.css:182` |
| `--kind-garage-ink` | `#334155` | rótulo de garaje | `app/styles/themes.css:183` |
| `--kind-irve` | `#7c3aed` | trazo de IRVE | `app/styles/themes.css:184` |
| `--kind-irve-ink` | `#6d28d9` | rótulo de IRVE | `app/styles/themes.css:185` |
| `--kind-custom` | `#0e7490` | trazo de tipo personalizado | `app/styles/themes.css:186` |
| `--kind-custom-ink` | `#155e75` | rótulo de tipo personalizado | `app/styles/themes.css:187` |

### Tintes de circuitos de vivienda

Tintes de fila de la ITC-BT-25 (`app/styles/themes.css:189-203`), mapeados a utilidades en el `@theme inline` de `app/globals.css`; el modo oscuro los reemplaza en `.dark` (`:381-389`).

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--circuit-yellow` | `#fcf2dd` | familia amarilla (C1/C6) | `app/styles/themes.css:195` |
| `--circuit-red` | `#ffddd8` | familia roja (C2/C7) | `app/styles/themes.css:196` |
| `--circuit-gray` | `#e1e5e9` | familia gris (C3 y C12) | `app/styles/themes.css:197` |
| `--circuit-gray-soft` | `#f6f7fa` | gris suave | `app/styles/themes.css:198` |
| `--circuit-orange` | `#ffe3d8` | familia naranja | `app/styles/themes.css:199` |
| `--circuit-sky` | `#d9e9f6` | familia celeste | `app/styles/themes.css:200` |
| `--circuit-green-soft` | `#e9f7dd` | verde suave | `app/styles/themes.css:201` |
| `--circuit-lilac` | `#efe3ff` | familia lila | `app/styles/themes.css:202` |
| `--circuit-green` | `#dbefde` | familia verde | `app/styles/themes.css:203` |

### Tokens de andamiaje (shadcn)

`themes.css` conserva los tokens base de shadcn; la app los consume solo a través de su nombre semántico, y los bloques de modo los redeclaran con la paleta del proyecto. `--chart-*` y `--sidebar-*` no los usa ningún componente: el `@theme inline` de `app/globals.css` los expone como utilidades y no aparecen en `app/` ni en `components/`. Se listan sus valores de `:root` para que el mapa quede completo.

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--chart-1` | `oklch(0.87 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:39` |
| `--chart-2` | `oklch(0.556 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:40` |
| `--chart-3` | `oklch(0.439 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:41` |
| `--chart-4` | `oklch(0.371 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:42` |
| `--chart-5` | `oklch(0.269 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:43` |
| `--sidebar` | `oklch(0.985 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:52` |
| `--sidebar-foreground` | `oklch(0.145 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:53` |
| `--sidebar-primary` | `oklch(0.205 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:54` |
| `--sidebar-primary-foreground` | `oklch(0.985 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:55` |
| `--sidebar-accent` | `oklch(0.97 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:56` |
| `--sidebar-accent-foreground` | `oklch(0.205 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:57` |
| `--sidebar-border` | `oklch(0.922 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:58` |
| `--sidebar-ring` | `oklch(0.708 0 0)` | andamiaje sin consumidor | `app/styles/themes.css:59` |

### Modo `.dark` (mismos roles, otra escala)

El script de arranque añade la clase `dark` a `<html>` (`app/layout.tsx:41`). Sobre esa clase, `html.dark[data-explanation-mode="calculation"]` (`app/styles/themes.css:719-826`) redeclara los tokens semánticos y de pestaña; los nombres que ese bloque no repite —filas de tabla, conductores, `--kind-*`, `--circuit-*`— toman el valor de `.dark` (`:248-390`). Radios, tipografía y curvas de movimiento no cambian en oscuro. `--chart-*` tampoco se redeclara. Los valores por pestaña están en la tabla **Color por pestaña — oscuro**.

| Token | Valor (oscuro) | Fuente |
| --- | --- | --- |
| `--surface-page` | `#0c0d0e` | `app/styles/themes.css:741` |
| `--paper` | `#121212` | `app/styles/themes.css:740` |
| `--surface-muted` | `#222222` | `app/styles/themes.css:742` |
| `--line` | `#222222` | `app/styles/themes.css:743` |
| `--line-soft` | `#333333` | `app/styles/themes.css:744` |
| `--ink` | `#c1c1c1` | `app/styles/themes.css:745` |
| `--ink-strong` | `#c1c1c1` | `app/styles/themes.css:746` |
| `--ink-soft` | `#c1c1c1` | `app/styles/themes.css:747` |
| `--ink-muted` | `#888888` | `app/styles/themes.css:748` |
| `--ink-subtle` | `#888888` | `app/styles/themes.css:749` |
| `--ink-faint` | `#8f8f8f` | `app/styles/themes.css:750` |
| `--ink-ghost` | `#888888` | `app/styles/themes.css:751` |
| `--brand` | `#5f8787` | `app/styles/themes.css:752` |
| `--brand-strong` | `#5f8787` | `app/styles/themes.css:753` |
| `--brand-ink` | `#c1c1c1` | `app/styles/themes.css:754` |
| `--brand-soft` | `#333333` | `app/styles/themes.css:755` |
| `--brand-line` | `#e78a53` | `app/styles/themes.css:756` |
| `--brand-mark` | `#e78a53` | `app/styles/themes.css:757` |
| `--brand-on-panel` | `#e78a53` | `app/styles/themes.css:758` |
| `--primary` | `#e78a53` | `app/styles/themes.css:726` |
| `--primary-hover` | `#f5ab7f` | `app/styles/themes.css:728` |
| `--primary-foreground` | `#121113` | `app/styles/themes.css:727` |
| `--border` | `#222222` | `app/styles/themes.css:737` |
| `--input` | `#888888` | `app/styles/themes.css:738` |
| `--ring` | `#e78a53` | `app/styles/themes.css:739` |
| `--secondary` | `#5f8787` | `app/styles/themes.css:729` |
| `--secondary-foreground` | `#121113` | `app/styles/themes.css:730` |
| `--destructive` | `#5f8787` | `app/styles/themes.css:735` |
| `--destructive-foreground` | `#121113` | `app/styles/themes.css:736` |
| `--danger` | `#f87171` | `app/styles/themes.css:768` |
| `--control-hover` | `color-mix(in oklab, var(--ink) 10%, transparent)` | `app/styles/themes.css:91` |
| `--control-hover-line` | `color-mix(in oklab, var(--border), var(--ink) 22%)` | `app/styles/themes.css:92` |
| `--panel` | `#121212` | `app/styles/themes.css:759` |
| `--panel-foreground` | `#c1c1c1` | `app/styles/themes.css:760` |
| `--panel-muted` | `#888888` | `app/styles/themes.css:761` |
| `--panel-line` | `#222222` | `app/styles/themes.css:762` |
| `--panel-edge` | `#333333` | `app/styles/themes.css:763` |
| `--warning-soft` | `#222222` | `app/styles/themes.css:764` |
| `--warning-ink` | `#c1c1c1` | `app/styles/themes.css:765` |
| `--warning-mark` | `#e78a53` | `app/styles/themes.css:766` |
| `--warning-on-panel` | `#e78a53` | `app/styles/themes.css:767` |
| `--note-sand` | `#333333` | `app/styles/themes.css:769` |
| `--note-sand-ink` | `#c1c1c1` | `app/styles/themes.css:770` |
| `--background` | `#0c0d0e` | `app/styles/themes.css:720` |
| `--foreground` | `#c1c1c1` | `app/styles/themes.css:721` |
| `--card` | `#121212` | `app/styles/themes.css:722` |
| `--card-foreground` | `#c1c1c1` | `app/styles/themes.css:723` |
| `--popover` | `#121113` | `app/styles/themes.css:724` |
| `--popover-foreground` | `#c1c1c1` | `app/styles/themes.css:725` |
| `--muted` | `#222222` | `app/styles/themes.css:731` |
| `--muted-foreground` | `#888888` | `app/styles/themes.css:732` |
| `--accent` | `#333333` | `app/styles/themes.css:733` |
| `--accent-foreground` | `#c1c1c1` | `app/styles/themes.css:734` |
| `--table-row-odd` | `#182741` | `app/styles/themes.css:253` |
| `--table-row-even` | `#12203a` | `app/styles/themes.css:254` |
| `--table-row-text` | `#ffffff` | `app/styles/themes.css:255` |
| `--table-cs-row-odd` | `#192c46` | `app/styles/themes.css:257` |
| `--table-cs-row-even` | `#162234` | `app/styles/themes.css:258` |
| `--table-cs-row-text` | `#ffffff` | `app/styles/themes.css:259` |
| `--conductor-row-odd` | `#2c3b53` | `app/styles/themes.css:303` |
| `--conductor-row-even` | `#2c364a` | `app/styles/themes.css:304` |
| `--conductor-row-text` | `#ffffff` | `app/styles/themes.css:305` |
| `--kind-dwelling` | `#60a5fa` | `app/styles/themes.css:366` |
| `--kind-dwelling-ink` | `#93c5fd` | `app/styles/themes.css:367` |
| `--kind-local` | `#f59e0b` | `app/styles/themes.css:368` |
| `--kind-local-ink` | `#fbbf24` | `app/styles/themes.css:369` |
| `--kind-common` | `#34d399` | `app/styles/themes.css:370` |
| `--kind-common-ink` | `#6ee7b7` | `app/styles/themes.css:371` |
| `--kind-garage` | `#94a3b8` | `app/styles/themes.css:372` |
| `--kind-garage-ink` | `#cbd5e1` | `app/styles/themes.css:373` |
| `--kind-irve` | `#a78bfa` | `app/styles/themes.css:374` |
| `--kind-irve-ink` | `#c4b5fd` | `app/styles/themes.css:375` |
| `--kind-custom` | `#22d3ee` | `app/styles/themes.css:376` |
| `--kind-custom-ink` | `#67e8f9` | `app/styles/themes.css:377` |
| `--circuit-yellow` | `#5d523c` | `app/styles/themes.css:381` |
| `--circuit-red` | `#5d2f35` | `app/styles/themes.css:382` |
| `--circuit-gray` | `#343d4f` | `app/styles/themes.css:383` |
| `--circuit-gray-soft` | `#535b6a` | `app/styles/themes.css:384` |
| `--circuit-orange` | `#603935` | `app/styles/themes.css:385` |
| `--circuit-sky` | `#214261` | `app/styles/themes.css:386` |
| `--circuit-green-soft` | `#3c593c` | `app/styles/themes.css:387` |
| `--circuit-lilac` | `#4a3670` | `app/styles/themes.css:388` |
| `--circuit-green` | `#244d3e` | `app/styles/themes.css:389` |
| `--sidebar` | `oklch(0.205 0 0)` | `app/styles/themes.css:278` |
| `--sidebar-foreground` | `oklch(0.985 0 0)` | `app/styles/themes.css:279` |
| `--sidebar-primary` | `oklch(0.488 0.243 264.376)` | `app/styles/themes.css:280` |
| `--sidebar-primary-foreground` | `oklch(0.985 0 0)` | `app/styles/themes.css:281` |
| `--sidebar-accent` | `oklch(0.269 0 0)` | `app/styles/themes.css:282` |
| `--sidebar-accent-foreground` | `oklch(0.985 0 0)` | `app/styles/themes.css:283` |
| `--sidebar-border` | `oklch(1 0 0 / 10%)` | `app/styles/themes.css:284` |
| `--sidebar-ring` | `oklch(0.556 0 0)` | `app/styles/themes.css:285` |

Las cabeceras de tabla conservan su valor de `:root` en oscuro (`app/styles/themes.css:251-252`, `:300-302`). El modo `didactic` (`:397`, `:510`) redeclara la misma lista de nombres de color con su propia paleta (p. ej. `--primary` `#4f46e5` en `:404` y `#818cf8` en `:517`); no se detalla porque el modo por defecto es `calculation`.

## Croquis (lámina)

La elevación del proyecto (croquis administrativo) usa una paleta clara fija, como un papel dentro de la tarjeta. Los tokens viven solo en `:root` (`app/styles/themes.css:106-110`) con los valores del modo `calculation` claro: no se redeclaran en `.dark` ni en los remapes `html[data-active-tab='<id>']`, así que heredan siempre los mismos valores y la lámina no se oscurece ni cambia de acento con la pestaña activa. El componente (`components/croquis-elevation.tsx`) solo consume `var(--croquis-*)`; los hex viven en `themes.css`.

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--croquis-paper` | `#ffffff` | fondo de la lámina y del papel del SVG | `app/styles/themes.css:106` |
| `--croquis-ink` | `#111827` | trazos, ventanas, coches y rótulos principales | `app/styles/themes.css:107` |
| `--croquis-line` | `#e5e7eb` | rejilla, cristales y achurados de cubierta | `app/styles/themes.css:108` |
| `--croquis-muted` | `#68707d` | leyendas, cotas y rótulos secundarios | `app/styles/themes.css:109` |
| `--croquis-accent` | `#d87943` | toldos, flechas, poste EV y marca de norte | `app/styles/themes.css:110` |

## Tipografía

| Token | Valor | Ámbito | Fuente |
| --- | --- | --- | --- |
| `--font-sans` | `var(--font-geist-mono)` | `calculation` (claro y oscuro) | `app/styles/themes.css:713` |
| `--font-mono` | `var(--font-jetbrains-mono)` | `calculation` (claro y oscuro) | `app/styles/themes.css:714` |
| `--font-sans` | `var(--font-dm-sans)` | `didactic` (claro y oscuro) | `app/styles/themes.css:504` |
| `--font-mono` | `var(--font-space-mono)` | `didactic` (claro y oscuro) | `app/styles/themes.css:505` |

| Regla | Valor | Fuente |
| --- | --- | --- |
| `font-family` en `calculation` | `var(--font-geist-mono)` | `app/styles/themes.css:715` |
| `letter-spacing` en `calculation` | `0rem` | `app/styles/themes.css:716` |
| `font-family` en `didactic` | `var(--font-dm-sans)` | `app/styles/themes.css:506` |
| `letter-spacing` en `didactic` | `normal` | `app/styles/themes.css:507` |
| Base del documento | `body` con `bg-background text-foreground`; `html { overflow-x: auto }` | `app/styles/base.css:12-17` |

En `calculation` **todo el texto es monoespaciado** (Geist Mono). Sin `@font-face`: las cuatro fuentes llegan por `next/font` (`app/layout.tsx:6-9`) y el proyecto solo declara los nombres de variable `--font-geist-mono`, `--font-jetbrains-mono`, `--font-dm-sans` y `--font-space-mono`, sin un valor literal en el repositorio. Los mockups estáticos usan la pila de sistema `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` como sustituto honesto de Geist Mono.

| Rol | Reglas observadas | Fuente |
| --- | --- | --- |
| Cifras | `tabular-nums` en toda cifra alineada (`font-bold tabular-nums tracking-tight` en la cifra del panel) | `components/rail-result.tsx`, `components/project-summary.tsx` |
| Eyebrow de panel | `text-xs font-semibold uppercase tracking-[0.2em] text-brand-on-panel` | `components/rail-result.tsx` |
| Cabecera de marca | `text-xs font-bold uppercase tracking-[0.22em] text-brand`; título `text-lg font-bold tracking-tight` | `components/site-header.tsx:26-27` |
| Título de sección | `h3` `font-bold`; chip `P#` en `font-mono text-[11px] leading-none tracking-[0.08em]` sobre `rounded-tab border border-brand-line bg-brand-soft text-brand-ink` | `components/cargas-tab.tsx:203`, `components/di-tab.tsx:53` |
| Etiqueta de campo | `.label`: `block text-xs font-semibold uppercase tracking-wide text-ink-faint`; `.label-symbol`: `text-transform: none` | `app/styles/labels.css:5-15` |
| Rótulo de métrica | `text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint` | `components/project-summary.tsx` |

## Espaciado

Sin escala propia: se usa la de Tailwind por defecto (base de 4 px). Los únicos tokens de medida son los del shell (`app/styles/shell.css`).

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--shell-max` | `80rem` | ancho de lectura por defecto del `.mode-shell` | `app/styles/shell.css:10` |
| `--shell-max` | `100%` | ancho completo con `.mode-shell[data-wide='true']` | `app/styles/shell.css:28` |
| `--sticky-tabs-height` | `3.5rem` | alto de la barra sticky en móvil | `app/styles/shell.css:15` |
| `--sticky-tabs-height` | `6.25rem` | reserva a partir de `40rem` hasta que el ResizeObserver mide dos filas | `app/styles/shell.css:23` |
| `--rail-sticky-top` | `calc(var(--sticky-tabs-height) + 1.5rem)` | tope sticky del rail | `app/styles/shell.css:16` |
| `--rail-sticky-max` | `calc(100dvh - var(--sticky-tabs-height) - 3rem)` | altura máxima del rail | `app/styles/shell.css:17` |
| `--wide-grid-min` | `18rem` | columna mínima de `.wide-grid` | `app/styles/shell.css:112` |
| `--wide-grid-min` | `14rem` | columna mínima de `.wide-grid-tight` | `app/styles/shell.css:116` |

Patrones observados: `p-5` (20 px) en tarjetas y `sm:p-6` en el mosaico de métricas (`components/load-calculator.tsx`, `components/project-summary.tsx`), `p-6` (24 px) en el panel de resultado (`components/rail-result.tsx`), `gap-6` (24 px) entre columnas y en el root de `Tabs` (`components/load-calculator.tsx`), `gap-3` (12 px) entre filas, `p-1` (4 px) en la barra de pestañas y en `.tab-menu` (`components/load-calculator.tsx`, `app/styles/tabs.css:22-29`), `.tab-menu-item` con `gap: 0.625rem`, `min-height: 2.75rem` y `padding: 0.5rem 0.75rem` (`app/styles/tabs.css:134-146`).

## Radio

Cálculo (por defecto):

| Token | Valor | Fuente |
| --- | --- | --- |
| `--tab-radius` | `4px` | `app/styles/themes.css:209` |
| `--tab-track-radius` | `calc(var(--tab-radius) + 4px)` | `app/styles/themes.css:212` |
| `--control-radius` | `5px` | `app/styles/themes.css:213` |
| `--card-radius` | `8px` | `app/styles/themes.css:214` |
| `--panel-radius` | `10px` | `app/styles/themes.css:215` |
| `--radius` | `0.5rem` | `app/styles/themes.css:712` |
| `--radius` | `0.625rem` | `app/styles/themes.css:44` |
| `--radius-sm` | `calc(var(--radius) * 0.6)` | `app/styles/themes.css:45` |
| `--radius-md` | `calc(var(--radius) * 0.8)` | `app/styles/themes.css:46` |
| `--radius-lg` | `var(--radius)` | `app/styles/themes.css:47` |
| `--radius-xl` | `calc(var(--radius) * 1.4)` | `app/styles/themes.css:48` |
| `--radius-2xl` | `calc(var(--radius) * 1.8)` | `app/styles/themes.css:49` |
| `--radius-3xl` | `calc(var(--radius) * 2.2)` | `app/styles/themes.css:50` |
| `--radius-4xl` | `calc(var(--radius) * 2.6)` | `app/styles/themes.css:51` |

`--radius` es `0.625rem` en `:root` y el bloque `calculation` lo fija en `0.5rem` (`app/styles/themes.css:712`); `.dark` no lo redeclara.

Didáctico:

| Token | Valor | Fuente |
| --- | --- | --- |
| `--tab-radius` | `6px` | `app/styles/themes.css:491` |
| `--tab-track-radius` | `calc(var(--tab-radius) + 4px)` | `app/styles/themes.css:212` |
| `--control-radius` | `8px` | `app/styles/themes.css:492` |
| `--card-radius` | `12px` | `app/styles/themes.css:493` |
| `--panel-radius` | `14px` | `app/styles/themes.css:494` |

El `@theme inline` de `app/globals.css` expone los alias de Tailwind, sin valores propios:

| Alias | Valor | Fuente |
| --- | --- | --- |
| `--radius-tab` | `var(--tab-radius)` | `app/globals.css:72` |
| `--radius-tab-track` | `var(--tab-track-radius)` | `app/globals.css:73` |
| `--radius-control` | `var(--control-radius)` | `app/globals.css:74` |
| `--radius-card` | `var(--card-radius)` | `app/globals.css:75` |
| `--radius-panel` | `var(--panel-radius)` | `app/globals.css:76` |

## Sombras

Cálculo claro (por defecto; el bloque `calculation` no las redeclara, valen las de `:root`):

| Token | Valor | Fuente |
| --- | --- | --- |
| `--shadow-ink` | `oklch(0% 0 0)` | `app/styles/themes.css:218` |
| `--rim` | `oklch(100% 0 0)` | `app/styles/themes.css:220` |
| `--card-lift` | `0 1px 0 color-mix(in oklab, var(--shadow-ink) 13%, transparent), 0 3px 7px -5px color-mix(in oklab, var(--shadow-ink) 32%, transparent)` | `app/styles/themes.css:224-226` |
| `--panel-lift` | `0 1px 0 color-mix(in oklab, var(--shadow-ink) 14%, transparent), 0 26px 40px -24px color-mix(in oklab, var(--shadow-ink) 60%, transparent)` | `app/styles/themes.css:227-230` |
| `--control-lift` | `inset 0 1px 2px color-mix(in oklab, var(--shadow-ink) 12%, transparent), inset 0 -1px 0 color-mix(in oklab, var(--paper) 80%, transparent)` | `app/styles/themes.css:231-235` |

Cálculo oscuro:

| Token | Valor | Fuente |
| --- | --- | --- |
| `--card-lift` | `0 1px 0 color-mix(in oklab, var(--shadow-ink) 65%, transparent), 0 3px 8px -6px color-mix(in oklab, var(--shadow-ink) 90%, transparent), inset 0 1px 0 color-mix(in oklab, var(--rim) 6%, transparent)` | `app/styles/themes.css:815-818` |
| `--panel-lift` | `0 1px 0 color-mix(in oklab, var(--shadow-ink) 75%, transparent), 0 26px 42px -20px color-mix(in oklab, var(--shadow-ink) 95%, transparent), inset 0 1px 0 color-mix(in oklab, var(--rim) 7%, transparent)` | `app/styles/themes.css:819-822` |
| `--control-lift` | `inset 0 1px 2px color-mix(in oklab, var(--shadow-ink) 70%, transparent), inset 0 -1px 0 color-mix(in oklab, var(--rim) 4%, transparent)` | `app/styles/themes.css:823-825` |

Didáctico claro:

| Token | Valor | Fuente |
| --- | --- | --- |
| `--card-lift` | `0 1px 2px color-mix(in oklab, var(--shadow-ink) 9%, transparent), 0 16px 30px -16px color-mix(in oklab, var(--shadow-ink) 50%, transparent)` | `app/styles/themes.css:495-497` |
| `--panel-lift` | `0 3px 6px color-mix(in oklab, var(--shadow-ink) 10%, transparent), 0 30px 50px -26px color-mix(in oklab, var(--shadow-ink) 60%, transparent)` | `app/styles/themes.css:498-500` |
| `--control-lift` | `0 1px 2px color-mix(in oklab, var(--shadow-ink) 10%, transparent)` | `app/styles/themes.css:501` |

Didáctico oscuro:

| Token | Valor | Fuente |
| --- | --- | --- |
| `--card-lift` | `0 1px 2px color-mix(in oklab, var(--shadow-ink) 55%, transparent), 0 18px 34px -16px color-mix(in oklab, var(--shadow-ink) 85%, transparent), inset 0 1px 0 color-mix(in oklab, var(--rim) 7%, transparent)` | `app/styles/themes.css:605-608` |
| `--panel-lift` | `0 3px 8px color-mix(in oklab, var(--shadow-ink) 60%, transparent), 0 34px 56px -28px color-mix(in oklab, var(--shadow-ink) 95%, transparent), inset 0 1px 0 color-mix(in oklab, var(--rim) 8%, transparent)` | `app/styles/themes.css:609-612` |
| `--control-lift` | `0 1px 2px color-mix(in oklab, var(--shadow-ink) 50%, transparent), inset 0 1px 0 color-mix(in oklab, var(--rim) 5%, transparent)` | `app/styles/themes.css:613-615` |

Alias de Tailwind (`@theme inline` de `app/globals.css`), sin valores propios:

| Alias | Valor | Fuente |
| --- | --- | --- |
| `--shadow-card` | `var(--card-lift)` | `app/globals.css:82` |
| `--shadow-panel` | `var(--panel-lift)` | `app/globals.css:83` |
| `--shadow-control` | `var(--control-lift)` | `app/globals.css:84` |

## Componentes

- **Barra de pestañas** `.tab-bar` (`app/styles/tabs.css:10-13`): `--tab-accent: var(--tab-cargas)`, `--tab-accent-ink: var(--ink-strong)` y `box-shadow: var(--card-lift)`. Las siete pestañas reescriben `--tab-accent` en `.tab-bar[data-active-tab='<id>']` (`:31-57`) y `.tab-menu[data-active-tab='<id>']` (`:67-93`); cada `.tab-trigger[data-tab='<id>']` y `.tab-menu-item[data-tab='<id>']` fija su acento propio para el hover (`:99-132`). En el DOM la barra lleva `rounded-tab-track border border-line bg-paper p-1 gap-1` (`components/load-calculator.tsx`) y los puntos de `TAB_META` usan `bg-tab-<id>` (`components/load-calculator.tsx`).
- **`.tab-toolbar`** (`app/styles/tabs.css:22-29`): `position: sticky; top: 0; z-index: 40; padding-block: 0.5rem; margin-block: -0.5rem; background: var(--surface-page)`.
- **`.tab-indicator`** (`app/styles/tabs.css:183-199`): `border-radius: var(--tab-radius)`; fondo `color-mix(in oklab, var(--tab-accent) 18%, var(--paper))`; relieve `inset 0 0 0 1px color-mix(in oklab, var(--tab-accent) 46%, transparent), var(--control-lift)`; transición `translate var(--dur-base) var(--ease-out)` y `background-color var(--dur-base) ease`. La geometría la publica JS en `--active-tab-width/height/left/top` (consumidos por `width`, `height` y `translate`): un mockup estático debe fijarla.
- **`.tab-trigger`** (`app/styles/tabs.css:201-276`): `color: var(--ink-muted)`; transición de `color`/`background-color` con `var(--dur-fast) ease` y de `scale`/`box-shadow` con `var(--dur-fast) var(--ease-out)`; hover solo bajo `@media (hover: hover) and (pointer: fine)`: `color: var(--ink)` y `color-mix(in oklab, var(--tab-accent) 14%, transparent)`; el tab activo (`[data-active]`) usa `--tab-accent-ink` y en hover queda sin tinte; press `scale: 0.97`. `.tab-grip` (`:211-236`): `color: var(--ink-ghost)`, `opacity: 0.45`, y `opacity: 1` + `color: var(--ink-muted)` al enfocar el tab o con puntero fino encima.
- **`.tab-menu-item`** (`app/styles/tabs.css:134-173`): `gap: 0.625rem`, `min-height: 2.75rem`, `padding: 0.5rem 0.75rem`, `border-radius: var(--tab-radius)`, `color: var(--ink-soft)`, `font-size: 0.875rem`, `font-weight: 600`, transición `background-color`/`color` con `var(--dur-fast) ease`; `[data-highlighted]` tiñe 14% de `--tab-accent` y pasa a `color: var(--ink)`; `[data-checked]` usa `color: var(--ink-strong)`, fondo al 18% sobre `--paper`, `inset 0 0 0 1px` al 46% y `var(--control-lift)`; `focus-visible` con `outline: 2px solid var(--ring); outline-offset: -2px`.
- **`.tab-dot`** (`app/styles/tabs.css:278-292`): `opacity: 0.55`; activo `scale: 1` y `opacity: 1`; inactivo `scale: 0.72`; transición `scale var(--dur-base) var(--ease-out), opacity var(--dur-base) linear`.
- **Reorden de la barra** (`app/styles/tabs.css:243-254`, `:314-338`): marcador de hueco `::after` de 2 px en `var(--brand-mark)`; tab arrastrado `scale: 1.02`, `translate: var(--drag-x, 0px) var(--drag-y, 0px)`, fondo `var(--paper)` y sombra `0 0 0 1px var(--line), 0 12px 24px -10px color-mix(in oklab, var(--shadow-ink) 35%, transparent)`, con `translate 0.2s` y `scale`/`box-shadow 0.16s` `cubic-bezier(0.22, 1, 0.36, 1)`; los hermanos desplazan `translate: var(--shift-x, 0px)` en `0.2s`; el agarrado usa `box-shadow: var(--control-lift), 0 0 0 1px var(--brand-line)`.
- **Botón** (`components/ui/button.tsx:6-41`): base `rounded-control border border-transparent text-sm font-medium`; foco `focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring`; press `active:scale-[0.97]` (ya no `translate-y`); transición `duration-150` y `active:duration-100`; deshabilitado `opacity-50`. Variantes: `default` = `bg-primary text-primary-foreground hover:bg-primary-hover`; `outline` = `border-border bg-background hover:border-control-hover-line hover:bg-control-hover hover:text-foreground` más `dark:border-input dark:bg-input/30`; `secondary` = `bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_12%)]`; `ghost` = `hover:bg-control-hover hover:text-foreground`; `destructive` = `bg-destructive/10 text-destructive hover:bg-destructive/25`; `link` = `text-primary underline-offset-4 hover:underline`. Alturas: `xs h-6`, `sm h-7`, `default h-8`, `lg h-9`, `icon size-8`, `icon-sm size-7`, `icon-lg size-9`, `icon-xs size-6`; los tamaños pequeños usan `rounded-[min(var(--radius-md),10px)]` o `12px` según variante.
- **Tarjeta** (`components/load-calculator.tsx`): `rounded-card border border-line bg-paper p-5 shadow-card`. Pulsable: `hover:border-brand-line hover:bg-brand-soft/40`, `transition-colors` y `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`; la tarjeta de acceso a ajustes añade `grid w-full grid-cols-[auto_1fr] gap-x-3 gap-y-2`.
- **Panel de resultado** (`components/rail-result.tsx`): `relative isolate overflow-hidden rounded-panel bg-panel text-panel-foreground shadow-panel` con filo superior `h-1 w-full bg-brand-on-panel`; cuerpo `border-b border-panel-line p-6`; eyebrow `text-xs font-semibold uppercase tracking-[0.2em] text-brand-on-panel`; cifra `mt-5 text-4xl font-bold tabular-nums tracking-tight` y unidad `text-lg font-medium text-panel-muted`; leyenda `text-sm text-panel-muted`; nota `rounded-lg bg-panel-edge/60 p-3 text-xs leading-5 text-panel-muted`; hijos en `flex flex-col gap-3 p-6`. El contenido va en `relative z-10` y en didáctico se enciende `.rail-river` / `.rail-river-pulse` (`app/styles/river.css`). Barras (`components/rail-result.tsx`): pista `h-1 rounded-full bg-panel-line`, relleno `bg-brand-on-panel/80`. La barra de total móvil (`components/cargas-tab.tsx:94`) repite `border-b border-panel-line bg-panel px-5 py-2.5 text-panel-foreground shadow-lg shadow-panel/20` y se pega en `top-[var(--sticky-tabs-height)]`.
- **Metric** (`components/interior-administrative-card.tsx:106-107`, `components/interior-panel-settings.tsx:117-118`): `rounded-control bg-surface-muted p-3 text-xs`, etiqueta `font-semibold text-ink-muted`, valor `tabular-nums`. El mosaico de resumen (`components/project-summary.tsx`) usa `p-5 sm:p-6`, `hover:bg-control-hover`, cifra `text-[1.75rem] font-bold tracking-tight tabular-nums text-ink-strong sm:text-[2rem]`, rótulo `text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-faint` con punto `size-1.5 rounded-full` y nota `text-xs text-ink-subtle`.
- **Card-heading dot** (`components/di-tab.tsx:53`, `components/interior-administrative-card.tsx:87`): `size-2 rounded-full` en el acento de la tab (`bg-tab-di`) o en `bg-brand-mark`; `components/project-summary.tsx` usa `size-2 rounded-full bg-tab-lga` y también `var(--tab-resumen)`/`var(--warning-mark)`.
- **Cabecera** (`components/site-header.tsx:19-27`): `border-b border-line bg-paper`; icono en `rounded-control bg-panel ring-1 ring-panel-edge`; línea de marca `text-xs font-bold uppercase tracking-[0.22em] text-brand`; título `text-lg font-bold tracking-tight`. Al consumir los alias `--brand*`, sigue el color de la pestaña activa.
- **Etiquetas** (`app/styles/labels.css:5-15`): `.label` = `block text-xs font-semibold uppercase tracking-wide text-ink-faint`; `.label-symbol` = `text-transform: none`.
- **Acordeón** (`components/ui/accordion.tsx:24`, `:40-41`): trigger `rounded-control px-1 py-2 text-xs font-semibold text-ink-muted transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[panel-open]:text-ink`; panel `text-xs leading-5 text-ink-faint` con `h-[var(--accordion-panel-height)]` medido por Base UI; el movimiento vive en `app/styles/motion.css:8-31`.
- **Primitiva de tabla** (`components/ui/table.tsx:7-19`, `:54-60`): contenedor con `overflow-x-auto`, tabla `w-full caption-bottom text-sm`, filas `border-b transition-colors hover:bg-control-hover/50`.
- **Fondo de modo** (`app/styles/mode-backdrop.css:27-57`, `:60-119`): en `calculation` brilla `.mode-backdrop-grid` (rejilla de 120 px con `--brand` al 22 % y de 24 px con `--ink` al 7 %, `mask-image` de 85 % a 30 % en el 55 % y a 8 %, `opacity: 1`); en `didactic` se encienden `.mode-backdrop-dots` (`--ink` al 10 % cada 26 px, `opacity: 0.22`) y los `.mode-blob` (deriva `blob-drift-a/b/c`; velocidad por defecto 34 s, y 40 s/46 s en los blobs B/C). `main` lleva `isolation: isolate` (`app/styles/base.css:20-22`).
- **Tabla de conductores** (`app/styles/tables.css:3-6`): `.table-conductor` aplica `--conductor-head`/`-head-text` en `thead th`, y `--conductor-row-odd`/`-even`/`-text` en filas y celdas.
- **Variables de la barra de pestañas**: cada `[data-active-tab='<id>']` y cada `[data-tab='<id>']` reescriben el acento de su pestaña (`app/styles/tabs.css:31-132`).

| Token | Valor | Fuente |
| --- | --- | --- |
| `--tab-accent` | `var(--tab-cargas)` | `app/styles/tabs.css:11` |
| `--tab-accent-ink` | `var(--ink-strong)` | `app/styles/tabs.css:12` |

- Nota de fuente: `components/load-calculator.tsx` y `components/unifilar-diagram.tsx:475` usan las clases `bg-danger-soft` y `border-danger-line`, pero ningún CSS del proyecto declara `--danger-soft` ni `--danger-line`; no hay valor que documentar aquí.

## Movimiento

| Token | Valor | Fuente |
| --- | --- | --- |
| `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | `app/styles/themes.css:238` |
| `--ease-in-out` | `cubic-bezier(0.77, 0, 0.175, 1)` | `app/styles/themes.css:239` |
| `--ease-pop` | `var(--ease-out)` | `app/styles/themes.css:240` |
| `--ease-pop` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | `app/styles/themes.css:503` |
| `--dur-fast` | `160ms` | `app/styles/themes.css:241` |
| `--dur-base` | `200ms` | `app/styles/themes.css:242` |
| `--dur-slow` | `240ms` | `app/styles/themes.css:243` |
| `--dur-accordion-open` | `500ms` | `app/styles/themes.css:244` |
| `--dur-accordion-close` | `400ms` | `app/styles/themes.css:245` |

`--ease-pop` vale `var(--ease-out)` en `:root` y el rebote `cubic-bezier(0.34, 1.56, 0.64, 1)` en `html[data-explanation-mode="didactic"]` (`app/styles/themes.css:503`).

| Token | Valor | Uso | Fuente |
| --- | --- | --- | --- |
| `--blob-alpha` | `26%` | opacidad de mezcla del blob en claro | `app/styles/mode-backdrop.css:61` |
| `--blob-alpha` | `34%` | opacidad de mezcla del blob en `.dark` | `app/styles/mode-backdrop.css:76` |
| `--blob-strength` | `26%` | blob B en `.dark` | `app/styles/mode-backdrop.css:80` |
| `--blob-strength` | `16%` | blob C en `.dark` | `app/styles/mode-backdrop.css:84` |
| `--blob-strength` | `20%` | blob B | `app/styles/mode-backdrop.css:105` |
| `--blob-strength` | `11%` | blob C | `app/styles/mode-backdrop.css:115` |
| `--blob-speed` | `40s` | deriva del blob B | `app/styles/mode-backdrop.css:107` |
| `--blob-speed` | `46s` | deriva del blob C | `app/styles/mode-backdrop.css:117` |
| `--blob-color` | `var(--brand)` | blob A | `app/styles/mode-backdrop.css:96` |
| `--blob-color` | `var(--secondary)` | blob B | `app/styles/mode-backdrop.css:104` |
| `--blob-color` | `var(--accent)` | blob C | `app/styles/mode-backdrop.css:114` |
| `--blob-drift` | `blob-drift-a` | keyframes del blob A | `app/styles/mode-backdrop.css:97` |
| `--blob-drift` | `blob-drift-b` | keyframes del blob B | `app/styles/mode-backdrop.css:106` |
| `--blob-drift` | `blob-drift-c` | keyframes del blob C | `app/styles/mode-backdrop.css:116` |

Conducta observada:

- **Indicador de pestaña**: `translate var(--dur-base) var(--ease-out)` y `background-color var(--dur-base) ease` (`app/styles/tabs.css:196-198`); el panel de la pestaña no entra animado (`app/styles/tabs.css:294-297`). En reorden, `translate 0.2s cubic-bezier(0.22, 1, 0.36, 1)` y `scale`/`box-shadow 0.16s` con la misma curva (`:320-328`).
- **Press**: `.tab-trigger` baja a `scale: 0.97` (`app/styles/tabs.css:274-276`); el botón usa `active:scale-[0.97]` (`components/ui/button.tsx:6`).
- **Acordeón**: el panel transita `height var(--dur-accordion-open) var(--ease-out)` al abrir y `height var(--dur-accordion-close) var(--ease-out)` al cerrar (`app/styles/motion.css:8-14`); su contenido entra con `opacity`/`translate` en `--dur-accordion-open` desde `translate: 0 -4px` y sale con `0 2px` en `--dur-accordion-close` (`:16-31`).
- **Pasos**: `.step-reveal` usa `animation: step-reveal var(--dur-slow) var(--ease-pop) both` (`app/styles/steps.css:5`), keyframes `from { opacity: 0; transform: translate3d(0, 6px, 0) }` (`:18-22`); en didáctico `.step-chosen` se tiñe con `--brand` al 12 % (`:14-16`).
- **Shell**: `.shell-width` transita `max-width var(--dur-base) var(--ease-out)` (`app/styles/shell.css:31-34`); `.shell-grid` y `.rail-panel` usan `var(--dur-slow) var(--ease-in-out)` y el rail colapsado desplaza `translate: -8px 0` con `visibility` diferida `var(--dur-slow)` (`:59-82`).
- **Índice de la guía**: `.help-toc::details-content` transita `block-size var(--dur-base) var(--ease-out)`, `opacity var(--dur-base) linear` y `content-visibility var(--dur-base) allow-discrete` (`app/styles/help-toc.css:10-15`).
- **Arrastre de circuito**: `[data-drag-preview]` transita `box-shadow var(--dur-fast) var(--ease-out)` y el destino marca `0 0 0 2px var(--brand-mark)` (`app/styles/drag-preview.css:4-9`).
- **Cruce de tema y modo**: `::view-transition-old(root)` / `::view-transition-new(root)` con `animation-duration: 300ms` y `animation-timing-function: cubic-bezier(0.77, 0, 0.175, 1)` (`app/styles/motion.css:85-88`).
- **Fondo**: `opacity 520ms ease` en la rejilla y `620ms ease` en puntos y blobs (`app/styles/mode-backdrop.css:38`, `:47`, `:72`); los blobs solo derivan en didáctico (`:88-90`), con `blob-drift-a/b/c` desplazando hasta 8/6 vmax y escalando entre 0.9 y 1.16 (`:121-146`).
- **Río de luz del panel** (`app/styles/river.css`, solo didáctico): `.rail-river` nace con `opacity: 0` y `transition: opacity 520ms ease`, y el atributo `data-explanation-mode='didactic'` lo enciende; las hebras `.rail-river-path` oscilan con `rail-river-sway` y los pulsos `.rail-river-pulse` avanzan con `rail-river-flow` (`animation-play-state: running` solo en didáctico). Con `prefers-reduced-motion: reduce` ambas animaciones pasan a `none` y los pulsos a `opacity: 0`.
- **Movimiento reducido**: con `prefers-reduced-motion: reduce`, `app/styles/motion.css:34-80` apaga `animation` de `.mode-blob` y `.step-reveal`, baja `transition-duration` a `1ms` en `.tab-indicator`, `.tab-dot`, `.tab-trigger`, `.tab-menu-item`, `[data-drag-preview]`, `.help-toc::details-content` y los paneles de acordeón, anula los desplazamientos/zoom de `tw-animate-css` con estos valores y anula `::view-transition-*`; `app/styles/tabs.css:342-355` deja el indicador en `background-color 120ms linear` y el reorden con `translate: 0; scale: 1`; `app/styles/shell.css:45-49` y `:91-94` usan `transition: none`; `app/styles/river.css` deja el río del panel sin animación y con los pulsos en `opacity: 0`.

| Token | Valor | Fuente |
| --- | --- | --- |
| `--tw-enter-translate-x` | `0` | `app/styles/motion.css:56` |
| `--tw-enter-translate-y` | `0` | `app/styles/motion.css:57` |
| `--tw-enter-scale` | `1` | `app/styles/motion.css:58` |
| `--tw-enter-rotate` | `0` | `app/styles/motion.css:59` |
| `--tw-exit-translate-x` | `0` | `app/styles/motion.css:60` |
| `--tw-exit-translate-y` | `0` | `app/styles/motion.css:61` |
| `--tw-exit-scale` | `1` | `app/styles/motion.css:62` |
| `--tw-exit-rotate` | `0` | `app/styles/motion.css:63` |
