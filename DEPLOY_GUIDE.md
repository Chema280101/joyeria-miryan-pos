# Guía de Despliegue — Atelier POS Boutique

## 1. Probar en local (Modo Demo inmediato)
```bash
npm install
npm run dev
```
En la pantalla de login puedes pulsar **"Entrar directo en Modo Demo"** para mostrarle a tu clienta el sistema completo precargado con bisutería, vasos, platos, pagos Yape/Plin y selector Ticket Interno vs. Boleta/Factura.

## 2. Conectar Supabase (Producción)
1. Crea un proyecto gratuito en Supabase para la tienda.
2. En el **SQL Editor** de Supabase, ejecuta el archivo `database/schema_boutique.sql`.
3. Copia `.env.example` a `.env.local` y coloca `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.

## 3. Desplegar en Vercel (Año 1 con dominio y Año 2 sin costo)
1. Sube este proyecto a un repositorio privado o despliega directo con Vercel.
2. Agrega las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en Vercel.
3. **Año 1:** Conecta su dominio `.com` en Vercel.
4. **Año 2:** Si la clienta decide no renovar el dominio `.com`, simplemente quitas el dominio personalizado y sigue entrando desde el subdominio gratuito `su-tienda.vercel.app`.

## 4. Facturación Electrónica (a cargo de la clienta)
Cuando contrate su proveedor PSE/OSE (ej. Nubefact), solo ingresa en **Ajustes → Facturador Electrónico** su URL de API y Token.
