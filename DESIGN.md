---
name: Joyería Miryan · Retícula Densa de Catálogo
description: Sistema de mostrador y gestión boutique con módulos blancos enmarcados, filetes de 1px, sombras táctiles y acentos en rojo señal sobre tinta carbón.
colors:
  canvas: "#f2f3f5"
  surface: "#ffffff"
  subtle: "#f8f9fa"
  muted: "#eaedf1"
  rail: "#ffffff"
  rail-hover: "#f4f5f7"
  rail-active: "#ecf7f3"
  rail-border: "#dfe2e6"
  ink-primary: "#111315"
  ink-secondary: "#374151"
  ink-muted: "#6b7280"
  border-subtle: "#dfe2e6"
  border-strong: "#c5cad1"
  brand-emerald: "#0f624a"
  brand-emerald-hover: "#0b4d3a"
  brand-emerald-soft: "#ecf7f3"
  brand-emerald-text: "#0b4d3a"
  pay-yape: "#742284"
  pay-plin: "#00838f"
  pay-cash: "#0f766e"
  pay-card: "#1d4ed8"
  pay-transfer: "#334155"
typography:
  display:
    fontFamily: "Bricolage Grotesque, DM Sans, sans-serif"
    fontWeight: 700
    letterSpacing: "-0.025em"
  body:
    fontFamily: "DM Sans, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  mono:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, monospace"
    fontWeight: 600
rounded:
  tag: "3px"
  input: "5px"
  module: "6px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-accent:
    backgroundColor: "{colors.brand-emerald}"
    textColor: "{colors.surface}"
    rounded: "{rounded.input}"
    padding: "8px 16px"
  button-primary:
    backgroundColor: "{colors.ink-primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.input}"
    padding: "8px 16px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.input}"
    padding: "8px 16px"
  module-card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.module}"
---

## Overview

Sistema visual de **Joyería Miryan** basado en la gramática de **Retícula Densa de Catálogo** (`japanese-high-density-web`). Prioriza la legibilidad inmediata de precios, SKUs, variantes y estados de caja en mostrador mediante módulos blancos nítidos, filetes de `1px`, jerarquía numérica tabular y acentos funcionales en rojo señal (`#d90429`).

## Colors

- **Lienzo y módulos:** Lienzo `#f2f3f5` (`--bg-canvas`) con módulos `#ffffff` (`--bg-surface`) y cabeceras internas `#f8f9fa` (`--bg-subtle`).
- **Navegación y tinta:** Rail lateral blanco arquitectónico `#ffffff` (`--bg-rail`) con cabecera de marca en esmeralda boutique `#0f624a`, texto `#111315` y bordes `#dfe2e6`. Ítem activo resaltado con fondo `#ecf7f3` y borde completo `#0f624a`.
- **Acento principal:** Esmeralda `#0f624a` (`--brand-accent`) reservado para precios destacados, pestañas activas, insignias de carrito y el botón principal de cobro. El rojo (`#dc2626`) se reserva exclusivamente para errores, agotados y acciones destructivas.
- **Canales de pago peruanos:** Yape (`#742284`), Plin (`#00838f`), Efectivo (`#0f766e`), Tarjeta (`#1d4ed8`) y Transferencia (`#334155`).
- **Paleta alternativa:** `soft-rose` (`Vitrina Zafiro & Pizarra`), con tinta `#0f172a` y acento `#1d4ed8`, seleccionable desde Ajustes.

## Typography

- **Títulos:** `Bricolage Grotesque` con tracking ajustado (`-0.025em`) y peso `700`.
- **Interfaz:** `DM Sans` para etiquetas, formularios y tablas.
- **Datos y precios:** `JetBrains Mono` con `font-variant-numeric: tabular-nums` en todos los importes (`S/`), SKUs, cantidades y totales de ticket.

## Layout

- **Estructura:** Rail lateral izquierdo fijo/colapsable (`256px` / `68px`), barra superior operativa de `56px` con estado de caja y ventas del día en vivo, y área principal de hasta `1560px`.
- **Punto de venta:** Grilla densa de 4 columnas en escritorio (2 columnas en móvil) a la izquierda y panel de ticket fijo a la derecha.

## Elevation & Depth

- **Bordes arquitectónicos:** `1px solid` (`--border-subtle` `#dfe2e6` en reposo, `--border-strong` `#c5cad1` en controles y tarjetas activas).
- **Sombras medidas:** `--shadow-card` (`0 1px 2px rgba(17,19,21,0.05)`) en módulos estándar, `--shadow-card-hover` al interactuar, y `--shadow-elevated` en el ticket lateral, modales y tarjetas principales.

## Shapes

- **Radios contenidos:** `6px` en paneles y módulos (`.panel`, `.metric-strip`), `5px` en botones e inputs (`.field-input`), y `3px`–`4px` en etiquetas de SKU, stock y contadores.
- **Cabeceras de módulo:** Franja `.module-head` con fondo `--bg-subtle` y filete inferior de `1px` para SKU y estado de inventario.

## Components

- **Botones (`.btn-base`):** Variantes `accent`, `primary`, `secondary`, `ghost`, `danger` y `danger-outline` con bisel superior sutil (`inset 0 1px 0`) y respuesta táctil al pulsar.
- **Pestañas de categoría:** Pestañas rectangulares con borde superior de `2.5px` en `--brand-accent` cuando están activas.
- **Ticket térmico (`.receipt-sheet`):** Hoja blanca con borde `--border-strong`, sombra elevada y borde inferior dentado (`.receipt-tear`).

## Do's and Don'ts

- **Hacer:** Usar `JetBrains Mono` tabular para todo monto en Soles (`S/`) y SKU; mantener los precios de catálogo en `--brand-accent`.
- **No hacer:** No añadir etiquetas *eyebrow* sobre los títulos principales, no usar barras laterales de acento sobre cajas redondeadas ni sombras difusas sin borde definido.
