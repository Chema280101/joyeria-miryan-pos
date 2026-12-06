# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Dueña y cajeros de mostrador de **Joyería Miryan**, una boutique física de bisutería, joyería y artículos seleccionados para el hogar (vasos, platos, vajilla y accesorios). Operan en tienda física durante la jornada comercial, alternando entre atención rápida en caja, reposición/control de inventario y cierre diario.

## Product Purpose

Centralizar la operación diaria de la boutique en una sola herramienta web de mostrador y gestión: cobrar rápido con múltiples medios de pago peruanos, controlar el inventario con variantes y stock mínimo, cuadrar la caja al cierre, emitir comprobantes (nota interna, boleta, factura) y fidelizar clientes frecuentes.

## Positioning

Sistema POS y de gestión boutique hecho a medida para la realidad operativa de una tienda peruana de joyería y hogar: combina cobro táctil en mostrador (Yape, Plin, Efectivo, Tarjeta, Transferencia y pagos mixtos), variantes de producto, precios promocionales y por mayor, importación masiva por Excel y facturación electrónica/ticket térmico en una interfaz unificada.

## Operating Context

- Entorno de tienda física (mostrador con pantalla de escritorio/tablet y posible lector de código de barras o impresora térmica).
- Moneda local (Soles `S/`), documentos de identidad peruanos (`DNI`, `RUC`, sin documento) y comprobantes (`Nota interna`, `Boleta`, `Factura`, `IGV` / `GRAVADO`, `EXONERADO`, `INAFECTO`).
- Medios de pago locales integrados: Yape, Plin, Efectivo, Tarjeta, Transferencia y pagos divididos (`MIXED`).

## Capabilities and Constraints

- **Rutas y módulos existentes:** Autenticación (`/login`), Punto de venta (`/pos`), Arqueo de caja (`/caja`), Resumen del día (`/dashboard`), Inventario con carga/descarga Excel (`/inventario`), Ventas y boletas con vista previa de ticket (`/ventas`), Clientes con segmentación `RETAIL` / `WHOLESALE` / `VIP` (`/clientes`), Reportes (`/reportes`) y Ajustes (`/ajustes`).
- **Persistencia y sincronización:** Estado en Zustand con persistencia local e integración con Supabase (`@supabase/supabase-js`) y servicio de facturación electrónica (`invoicingService`).
- **Restricciones:** Preservar toda la lógica de negocio, cálculos fiscales, variantes, precios mayoristas/promocionales, flujo de caja y compatibilidad con Supabase y exportación Excel.

## Brand Commitments

- Nombre comercial: **Joyería Miryan** (nombre fijo en toda la aplicación, configurable en detalles operativos desde Ajustes).
- Activos de marca existentes en `public/logos/`: `joyeria-miryan.png`, `yape.png`, `plin.png`.
- Idioma de la interfaz: Español (Perú).

## Evidence on Hand

- Logotipo de marca: `public/logos/joyeria-miryan.png`
- Iconos oficiales de billeteras digitales: `public/logos/yape.png`, `public/logos/plin.png`
- Base de datos y esquema SQL: `database/schema_boutique.sql`

## Product Principles

1. **Velocidad y claridad en mostrador:** El cobro, la búsqueda por nombre/SKU/código de barras y el vuelto o pago mixto deben resolverse sin fricción ni ambigüedad.
2. **Precisión operativa y contable:** Stock, variantes, arqueos de caja, comprobantes y márgenes deben mostrarse con jerarquía numérica clara y sin errores visuales.
3. **Calidez y criterio de boutique:** La herramienta debe sentirse cuidada, profesional y propia de una joyería y tienda de hogar con identidad, evitando tanto el aspecto genérico de plantilla como la frialdad administrativa.
4. **Continuidad entre módulos:** Caja, inventario, ventas y clientes comparten un mismo lenguaje operativo para que dueña y cajeros cambien de tarea sin reaprender controles.
