# Referencias del ELEC-2

Material de consulta para el esquema unifilar. No lo sirve la aplicación: vive acá
porque es la especificación visual de lo que dibuja `components/elec2-sheet.tsx`.

| Archivo | Qué es |
|---|---|
| `elec2-basica.pdf` | ELEC-2 relleno de una vivienda con electrificación básica: cinco circuitos y un diferencial. |
| `elec2-elevada.pdf` | ELEC-2 relleno con electrificación elevada: siete circuitos y dos diferenciales, cada uno con su rama. |
| `guia-bt-25.pdf` | Guía técnica de aplicación BT-25 del REBT. De acá salen los símbolos (`public/interruptor_*.svg`), las figuras A a D y las tablas de circuitos. |

Las páginas están giradas 180° en el PDF original; al rasterizarlas hay que
aplicar `set_rotation(180)` para leerlas.

Lo que fijan las dos muestras y el código respeta:

- El texto de cada columna va **vertical**, de abajo hacia arriba.
- La sección se escribe `2x2,5+2,5T`: dos conductores por su sección, más la del
  conductor de protección, con la `T` pegada.
- En la columna del receptor va el nombre, no el código: el código ya está en las
  letras D/C del margen.
- El cajetín se completa con la sección de la derivación, la tensión y el
  emplazamiento.
