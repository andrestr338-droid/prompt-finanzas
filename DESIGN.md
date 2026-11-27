# DESIGN.md — FinanzasCOP v2

> Sistema de diseño de la app. Dirección elegida por Andrés el 2026-11-24: base
> **1 Lima** con el fondo de color suave de **2 Aurora** (ver
> `referencias/mockups-ronda2-elegido-lima-aurora-2026-11-13.html`). Sus palabras:
> "moderno, nada rectangular, todo redondeado, paletas simples, sobrio pero bonito",
> con "colores neón y liquid glass para que se vea más vivo".
> **Todos los colores son tokens** (variables CSS + Tailwind). Cambiar la paleta =
> cambiar este archivo y `src/styles/tokens.css`, nada más.

## 1. Tokens de color

Modo único: oscuro. No hay modo claro en v2.

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#0E0F13` | Fondo de la app. Nunca negro puro. |
| `--card` | `#171920` | Tarjetas, filas, paneles sólidos. |
| `--card-2` | `#1E2129` | Superficie elevada dentro de una tarjeta (chips, inputs). |
| `--line` | `#242830` | Bordes y separadores. |
| `--text` | `#F3F3F6` | Texto principal. |
| `--text-2` | `#9A9DA8` | Texto secundario, etiquetas. |
| `--text-3` | `#5F6370` | Texto deshabilitado, placeholders. |
| `--neon` | `#C6FF3D` | **Único acento**: saldo positivo, barras de presupuesto en rango, pestaña activa, botón `+`, botón primario, checkbox tildado. |
| `--neon-ink` | `#0E0F13` | Texto sobre `--neon`. |
| `--alert` | `#FF6B6B` | Alertas, saldo negativo, presupuesto ≥ 80 %, eliminar. |
| `--aurora-1` | `#C6FF3D` | Mancha de fondo 1 (lima), opacidad 0.10. |
| `--aurora-2` | `#3DD6FF` | Mancha de fondo 2 (cian), opacidad 0.08. |
| `--aurora-3` | `#B05CFF` | Mancha de fondo 3 (violeta), opacidad 0.07. |
| `--glass` | `rgba(255,255,255,0.05)` | Relleno de superficies de vidrio. |
| `--glass-line` | `rgba(255,255,255,0.10)` | Borde de superficies de vidrio. |

Reglas:
- Un solo neón. El cian y el violeta existen **solo** como manchas de fondo
  desenfocadas; no se usan en texto, bordes ni iconos.
- Ingresos se muestran en `--text` con signo `+`; no hay "verde para ingresos y rojo
  para gastos" en listas. El color se reserva para estado (saldo, alertas).
- Contraste mínimo 4.5:1 para texto normal sobre `--card` (`--text-2` cumple;
  `--text-3` solo para placeholders y texto no esencial).

### Glow
Solo sobre elementos en `--neon`: `box-shadow: 0 0 24px rgba(198,255,61,0.25)` para
el botón `+` y `text-shadow: 0 0 18px rgba(198,255,61,0.35)` para el saldo. En ningún
otro lugar.

### Fondo Aurora
Tres manchas fijas (`position: fixed`, `pointer-events: none`, `filter: blur(80px)`)
detrás de todo, en las posiciones del mockup: lima arriba a la izquierda, cian a la
derecha a media altura, violeta abajo a la izquierda. Tamaño ~45 vw cada una. No se
animan. En `prefers-reduced-transparency` se bajan a la mitad de opacidad.

## 2. Vidrio (liquid glass)

`background: var(--glass); border: 1px solid var(--glass-line);
backdrop-filter: blur(18px) saturate(1.4); -webkit-backdrop-filter: igual`.

**Permitido solo en tres superficies:**
1. Tarjeta principal del saldo (Inicio).
2. Botones ◀ ▶ y píldora del mes en las cabeceras.
3. Barra inferior flotante.

Prohibido en filas, listas, paneles con scroll, hojas (bottom sheets) y modales. Las
hojas son `--card` sólido con sombra. Razón: `backdrop-filter` en capas con scroll
cuesta fluidez y batería en iPhone.

## 3. Forma

| Token | Valor | Uso |
|---|---|---|
| `--r-xl` | `28px` | Tarjeta del saldo, hojas (esquinas superiores). |
| `--r-lg` | `24px` | Tarjetas y paneles. |
| `--r-md` | `16px` | Inputs, chips grandes, filas tocables. |
| `--r-sm` | `12px` | Chips pequeños, etiquetas. |
| `--r-pill` | `999px` | Píldoras de mes, pestañas, botones redondos, barras de progreso. |

Nada rectangular: ningún elemento visible con radio menor a 12 px, salvo separadores
de 1 px. Barra inferior: píldora flotante a 12 px de los bordes y del `safe-area`
inferior, altura 64 px, con el `+` como círculo de 56 px que sobresale 12 px.

## 4. Tipografía

Fuentes del sistema, sin red:
`font-family: -apple-system, "SF Pro Text", Inter, system-ui, sans-serif`.
Números siempre con `font-variant-numeric: tabular-nums`.

| Rol | Tamaño / peso | Uso |
|---|---|---|
| Display | 40 px / 600, `letter-spacing: -0.02em` | Saldo del mes. |
| Monto grande | 32 px / 600 | Campo de monto en la hoja de agregar. |
| Título | 22 px / 600 | Título de pantalla. |
| Cuerpo | 16 px / 500 | Filas, botones. |
| Secundario | 14 px / 400 | Descripciones, etiquetas de fila. |
| Micro | 12 px / 500, mayúsculas, `letter-spacing: 0.06em` | Encabezados de sección ("PRESUPUESTOS"). |

Dinero: `$ 1.284.500` (espacio tras `$`, punto de miles, sin decimales, `es-CO`).
Negativos con `−` (U+2212) delante del `$`.

## 5. Iconos

`lucide-react`, trazo 1.75, tamaño 20 px en filas y 24 px en pestañas. **Nunca emojis
como iconos** (ni en categorías, ni en metas, ni en pestañas, ni en estados vacíos).

Mapa fijo (el constructor puede ajustar dentro de lucide, pero debe quedar en un solo
archivo `src/lib/iconos.ts`):

| Clave | Icono |
|---|---|
| Pestañas: Inicio / Gastos / Fijos / Más | `house` / `receipt` / `calendar-check` / `layout-grid` |
| Botón agregar | `plus` |
| Categorías gasto: comida / transporte / vivienda / servicios / salud / entretenimiento / ropa / educacion / deuda / ahorro / otros | `utensils` / `car` / `home` / `lightbulb` / `heart-pulse` / `gamepad-2` / `shirt` / `graduation-cap` / `credit-card` / `piggy-bank` / `package` |
| Categorías ingreso: salario / freelance / regalo / inversion / otro_ingreso | `briefcase` / `wrench` / `gift` / `trending-up` / `landmark` |
| Tipos de deuda: tarjeta / bancario / personal / hipotecario / vehiculo / otro | `credit-card` / `landmark` / `user` / `home` / `car` / `package` |
| Metas (iconos elegibles) | `target`, `plane`, `umbrella`, `car`, `home`, `laptop`, `graduation-cap`, `gem`, `shield`, `smartphone`, `music`, `dumbbell` |
| Acciones | editar `pencil`, eliminar `trash-2`, atrás `chevron-left`, adelante `chevron-right`, ajustes `settings`, tildado `check`, alerta `triangle-alert`, exportar `download`, importar `upload`, compartir `share` |

## 6. Espaciado y layout

Escala de 4 px: 4, 8, 12, 16, 20, 24, 32. Margen lateral de pantalla 20 px. Separación
entre tarjetas 12 px. Relleno interno de tarjeta 16 px (saldo: 20 px). Contenido con
`padding-bottom` = altura de la barra + 24 px + `safe-area-inset-bottom`. Cabecera con
`padding-top: max(16px, safe-area-inset-top)`.

Áreas táctiles mínimas 44 × 44 px. Filas de lista 56 px de alto mínimo.

## 7. Componentes base (en `src/components/ui/`)

- **Pantalla**: cabecera (título o selector de mes, acción opcional a la derecha) +
  contenido con scroll propio.
- **SelectorMes**: `◀ [ Noviembre 2026 ] ▶` en vidrio; tocar el centro vuelve al mes
  actual.
- **Tarjeta** (`--card`, `--r-lg`) y **TarjetaVidrio** (solo para el saldo).
- **Fila**: icono en círculo de 40 px (`--card-2`), título, subtítulo, valor a la
  derecha; toda la fila es tocable; `chevron-right` opcional.
- **Hoja** (bottom sheet): `--card`, esquinas `--r-xl` arriba, asa de 36 × 4 px,
  entra con `translateY` 280 ms `cubic-bezier(0.32, 0.72, 0, 1)`; fondo oscurecido
  `rgba(0,0,0,0.5)`; cerrar = tocar fondo, deslizar hacia abajo o botón atrás.
- **BotonPrimario** (`--neon` relleno, texto `--neon-ink`, `--r-md`, 52 px alto),
  **BotonSecundario** (`--card-2`, texto `--text`), **BotonPeligro** (texto
  `--alert`, sin relleno).
- **Chip** seleccionable (categorías): `--card-2` → al elegir, borde `--neon` y texto
  `--neon`; `--r-md`; icono + etiqueta.
- **Barra de progreso**: píldora de 8 px; relleno `--neon`; pasa a `--alert` al ≥ 80 %
  en presupuestos. Nunca con gradiente.
- **Toast**: píldora sólida `--card-2` abajo, 2,5 s; variante alerta con borde
  `--alert`.
- **EstadoVacio**: icono de línea 40 px en `--text-3`, título, texto corto, botón.
- **Toggle**, **CampoMonto** (prefijo `$`, teclado `inputMode="numeric"`, formatea
  miles al escribir), **CampoTexto**, **CampoFecha**.

## 8. Movimiento

- Transiciones de 150–200 ms para estados (color, opacidad, escala 0.97 al presionar).
- Hojas 280 ms; cambios de pestaña sin animación de página (cambio instantáneo).
- Contador del saldo: 600 ms, ease-out cúbico, escrito al DOM vía `ref`; desactivado
  con `prefers-reduced-motion`.
- Nada que se anime en bucle.

## 9. Tono de los textos

Español de Colombia, directo, segunda persona ("Llevas el 84 % del presupuesto de
comida"). Sin signos de exclamación en masa, sin emojis. Confirmaciones con el nombre
del objeto ("¿Eliminar 'Arriendo'?").

## 10. Cómo se implementa

- `src/styles/tokens.css`: todas las variables de las secciones 1 y 3.
- `tailwind.config.ts`: colores, radios y sombras mapeados a `var(--…)`; ninguna clase
  de color o radio con valor literal en los componentes.
- Prohibido: `#hex` o `rgb()` sueltos en componentes, `rounded` menor a `--r-sm`,
  `backdrop-filter` fuera de las tres superficies, emojis.
