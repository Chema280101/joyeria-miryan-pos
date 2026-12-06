---
version: 1
slug: "src-pages-pospage-tsx"
primary_target: "src/pages/POSPage.tsx"
related_targets: ["src/components/MainLayout.tsx","src/pages/DashboardPage.tsx","src/pages/CatalogPage.tsx","src/pages/CashRegisterPage.tsx","src/pages/SalesPage.tsx","src/pages/CustomersPage.tsx","src/pages/ReportsPage.tsx","src/pages/SettingsPage.tsx","src/pages/AuthPage.tsx"]
---

# Surface Brief — Joyería Miryan (Todas las interfaces)

- **Scope:** Sistema completo de mostrador y gestión para Joyería Miryan (Login, Mostrador POS, Caja, Resumen del día, Inventario, Ventas y boletas, Clientes, Reportes, Ajustes).
- **Visitor mode:** Operate.
- **Audience & Job:** Dueña y cajeros de mostrador cobrando rápido en Soles (`S/`), controlando stock/variantes de joyería, bisutería y hogar (vasos, platos), y cuadrando caja diaria.
- **Constraints:** Preservar toda la lógica de negocio, cálculos fiscales, variantes, precios por mayor/promo, pagos mixtos, Excel, Supabase y nombre comercial fijo **Joyería Miryan**.

## Direction contract

- **THESIS:** Un mostrador de alta densidad y precisión editorial inspirado en catálogos japoneses contemporáneos, que rechaza las tarjetas genéricas con relleno excesivo para mostrar más productos, precios y estados en un solo vistazo.
- **OWN-WORLD:** Base `#F4F4F4` con módulos `#FFFFFF`, tinta `#111111`, acento rojo señal `#D90429` / `#E60012` para precios destacados, pestañas activas y CTA principal; bordes nítidos de `1px` (`#DCDCDC`), radios contenidos (`4px`–`6px`), sombras sutiles de apoyo y tipografía tabular `JetBrains Mono` + `DM Sans` / `Bricolage Grotesque`.
- **STORY:** El cajero o la dueña identifica al instante el turno de caja, filtra o escanea SKUs, ve precios y alertas de stock sin desplazarse de más, y cobra con Yape, Plin, Efectivo, Tarjeta o pago mixto con total seguridad.
- **FIRST VIEWPORT:** Cabecera/navegación nítida con la marca Joyería Miryan y estado de caja en vivo; grilla densa de productos en módulos enmarcados con cabecera SKU/stock, precio rojo tabular y panel lateral derecho de ticket con métodos de pago y botón de cobro destacado.
- **FORM:** Retícula Densa de Catálogo (`japanese-high-density-web`, elegida por el usuario sobre la mano asignada), `seed:9378694e3231bf5a`.
- **FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
