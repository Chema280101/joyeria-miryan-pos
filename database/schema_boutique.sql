-- ============================================================================
-- Atelier POS Boutique — Esquema SQL Completo (Supabase / PostgreSQL)
-- Sincronizado 1:1 con useBoutiqueStore.ts
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Configuración de la Tienda
create table if not exists public.store_settings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  store_name text not null default 'Joyería Miryan',
  subtitle text default 'Ventas al por mayor y menor · Joyas en acero rose Xuping',
  ruc text default '',
  razon_social text default '',
  address text default '',
  phone text default '',
  logo_url text default '/logos/joyeria-miryan.png',
  palette text not null default 'luxury-gold', -- 'luxury-gold' | 'soft-rose'
  currency text not null default 'PEN', -- 'PEN' | 'USD'
  invoicing_api_url text default '',
  invoicing_api_key text default '',
  boleta_serie text default 'B001',
  factura_serie text default 'F001',
  next_boleta_number integer not null default 1,
  next_factura_number integer not null default 1,
  categories jsonb not null default '["Bisutería","Vasos y Copas","Platos y Vajilla","Sets y Regalos","Otros"]'::jsonb,
  daily_goal numeric(10,2) not null default 600,
  component_styles jsonb not null default '{}'::jsonb,
  public_catalog_enabled boolean not null default false,
  public_slug text default 'joyeria-miryan',
  public_whatsapp text default '',
  catalog_show_stock boolean not null default true,
  catalog_show_wholesale boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint store_settings_owner_unique unique (owner_id)
);

-- 2. Productos (Catálogo Visual + Variantes + Precios Mayoristas/Promo)
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sku text not null,
  barcode text default '',
  name text not null,
  brand text default '',
  description text default '',
  category text not null default 'Bisutería',
  presentation text not null default 'Unidad',
  material text default '',
  color text default '',
  size_or_measure text default '',
  price numeric(10,2) not null default 0,
  promo_price numeric(10,2),
  wholesale_price numeric(10,2),
  wholesale_min_qty integer,
  tax_type text not null default 'GRAVADO', -- 'GRAVADO' | 'EXONERADO' | 'INAFECTO'
  cost numeric(10,2) not null default 0,
  stock integer not null default 0,
  min_stock integer not null default 3,
  max_stock integer,
  supplier text default '',
  location text default '',
  variants jsonb not null default '[]'::jsonb,
  image_url text default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Clientes (CRM & Segmentación)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  doc_type text not null default '1', -- '0' | '1' | '6'
  doc_number text not null default '',
  phone text default '',
  email text default '',
  address text default '',
  segment text not null default 'RETAIL', -- 'RETAIL' | 'WHOLESALE' | 'VIP'
  notes text default '',
  created_at timestamptz not null default now()
);

-- 4. Ventas / Pedidos (Soporta Ticket Interno vs Boleta/Factura + Pago Mixto)
create table if not exists public.sales (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sale_number text not null,
  customer_name text default 'Cliente Varios',
  customer_doc_type text default '0', -- '0' ninguno, '1' DNI, '6' RUC
  customer_doc_number text default '',
  customer_phone text default '',
  subtotal numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  payment_method text not null default 'YAPE', -- 'YAPE' | 'PLIN' | 'CASH' | 'CARD' | 'TRANSFER' | 'MIXED'
  payment_breakdown jsonb not null default '[]'::jsonb, -- [{ method, amount, reference }]
  document_type text not null default 'INTERNAL', -- 'INTERNAL' | 'BOLETA' | 'FACTURA'
  fiscal_series_number text default '',
  fiscal_status text default 'NONE', -- 'NONE' | 'ACEPTADO' | 'PENDIENTE'
  fiscal_hash text default '',
  fiscal_qr text default '',
  layaway_id uuid,
  notes text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id text,
  product_name text not null,
  variant_label text default '',
  qty integer not null default 1,
  unit_price numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0
);

-- 5. Caja del Día (Sesiones + Gastos)
create table if not exists public.cash_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  opening_cash numeric(10,2) not null default 0,
  declared_cash numeric(10,2),
  expected_cash numeric(10,2),
  difference numeric(10,2),
  total_sales numeric(10,2),
  status text not null default 'OPEN', -- 'OPEN' | 'CLOSED'
  notes text default ''
);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  session_id uuid references public.cash_sessions(id) on delete set null,
  description text not null,
  amount numeric(10,2) not null default 0,
  payment_method text not null default 'CASH',
  created_at timestamptz not null default now()
);

-- 6. Separados y Reservas (Layaways)
create table if not exists public.layaways (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  code text not null,
  customer_name text not null,
  customer_doc_type text not null default '1',
  customer_doc_number text not null default '',
  customer_phone text default '',
  items jsonb not null default '[]'::jsonb,
  total numeric(10,2) not null default 0,
  paid_amount numeric(10,2) not null default 0,
  balance numeric(10,2) not null default 0,
  payments jsonb not null default '[]'::jsonb, -- [{ id, amount, method, reference, notes, sessionId, createdAt }]
  due_date date not null,
  status text not null default 'ACTIVE', -- 'ACTIVE' | 'COMPLETED' | 'CANCELLED'
  sale_id uuid references public.sales(id) on delete set null,
  sale_number text default '',
  notes text default '',
  created_at timestamptz not null default now(),
  constraint layaways_owner_code_unique unique (owner_id, code)
);

-- 7. Proveedores y Compras
create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  ruc text default '',
  contact_name text default '',
  phone text default '',
  email text default '',
  category text default '',
  notes text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  purchase_number text not null,
  supplier_id uuid references public.suppliers(id) on delete set null,
  supplier_name text not null,
  document_type text not null default 'FACTURA', -- 'FACTURA' | 'BOLETA' | 'GUIA' | 'RECIBO'
  document_number text not null default '',
  items jsonb not null default '[]'::jsonb,
  total numeric(10,2) not null default 0,
  payment_status text not null default 'PAID', -- 'PAID' | 'PENDING'
  payment_method text default 'TRANSFER',
  notes text default '',
  created_at timestamptz not null default now(),
  constraint purchase_orders_owner_number_unique unique (owner_id, purchase_number)
);

-- 8. Kardex (Movimientos de Inventario) y Toma de Inventario
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid references public.products(id) on delete cascade,
  product_name text not null,
  sku text not null,
  variant_id text,
  variant_label text,
  type text not null, -- 'SALE' | 'PURCHASE' | 'ADJUSTMENT' | 'SHRINKAGE' | 'LAYAWAY' | 'RETURN' | 'COUNT'
  quantity_change integer not null,
  previous_stock integer not null,
  new_stock integer not null,
  reference text default '',
  reason text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_counts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  code text not null,
  items jsonb not null default '[]'::jsonb,
  total_checked integer not null default 0,
  total_discrepancies integer not null default 0,
  notes text default '',
  created_at timestamptz not null default now(),
  constraint inventory_counts_owner_code_unique unique (owner_id, code)
);

-- 9. Cambios, Devoluciones y Notas de Crédito
create table if not exists public.sale_returns (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  return_number text not null,
  sale_id uuid references public.sales(id) on delete set null,
  sale_number text not null,
  original_fiscal_series text default '',
  customer_name text not null,
  customer_doc_type text not null default '0',
  customer_doc_number text not null default '',
  items jsonb not null default '[]'::jsonb,
  total_amount numeric(10,2) not null default 0,
  resolution text not null, -- 'CREDIT_NOTE' | 'STORE_CREDIT' | 'EXCHANGE' | 'REFUND'
  refund_method text,
  credit_note_series text default '',
  credit_note_hash text default '',
  credit_note_qr text default '',
  store_voucher_code text default '',
  reason text not null default '',
  created_at timestamptz not null default now(),
  constraint sale_returns_owner_number_unique unique (owner_id, return_number)
);

-- Índices para consultas frecuentes
create index if not exists idx_products_owner_sku on public.products (owner_id, sku);
create index if not exists idx_sales_owner_created on public.sales (owner_id, created_at desc);
create index if not exists idx_sale_items_sale_id on public.sale_items (sale_id);
create index if not exists idx_stock_movements_owner_created on public.stock_movements (owner_id, created_at desc);
create index if not exists idx_cash_sessions_owner_status on public.cash_sessions (owner_id, status);

-- ============================================================================
-- RLS (Row Level Security) estricto por tienda (owner_id = auth.uid())
-- ============================================================================
alter table public.store_settings enable row level security;
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.cash_sessions enable row level security;
alter table public.expenses enable row level security;
alter table public.layaways enable row level security;
alter table public.suppliers enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.stock_movements enable row level security;
alter table public.inventory_counts enable row level security;
alter table public.sale_returns enable row level security;

drop policy if exists "Authenticated full access store_settings" on public.store_settings;
drop policy if exists "Authenticated full access products" on public.products;
drop policy if exists "Authenticated full access customers" on public.customers;
drop policy if exists "Authenticated full access sales" on public.sales;
drop policy if exists "Authenticated full access sale_items" on public.sale_items;
drop policy if exists "Authenticated full access cash_sessions" on public.cash_sessions;
drop policy if exists "Authenticated full access expenses" on public.expenses;
drop policy if exists "Authenticated full access layaways" on public.layaways;
drop policy if exists "Authenticated full access suppliers" on public.suppliers;
drop policy if exists "Authenticated full access purchase_orders" on public.purchase_orders;
drop policy if exists "Authenticated full access stock_movements" on public.stock_movements;
drop policy if exists "Authenticated full access inventory_counts" on public.inventory_counts;
drop policy if exists "Authenticated full access sale_returns" on public.sale_returns;

create policy "Owner access store_settings" on public.store_settings for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owner access products" on public.products for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owner access customers" on public.customers for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owner access sales" on public.sales for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owner access sale_items" on public.sale_items for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owner access cash_sessions" on public.cash_sessions for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owner access expenses" on public.expenses for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owner access layaways" on public.layaways for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owner access suppliers" on public.suppliers for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owner access purchase_orders" on public.purchase_orders for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owner access stock_movements" on public.stock_movements for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owner access inventory_counts" on public.inventory_counts for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "Owner access sale_returns" on public.sale_returns for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ============================================================================
-- RPC: Correlativo fiscal atómico (evita colisiones entre sesiones/pestañas)
-- ============================================================================
create or replace function public.next_fiscal_correlativo(p_doc_type text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_correlativo integer;
begin
  if v_uid is null then
    raise exception 'Usuario no autenticado';
  end if;

  insert into public.store_settings (owner_id)
  values (v_uid)
  on conflict (owner_id) do nothing;

  if p_doc_type = 'FACTURA' then
    update public.store_settings
    set next_factura_number = next_factura_number + 1,
        updated_at = now()
    where owner_id = v_uid
    returning next_factura_number - 1 into v_correlativo;
  else
    update public.store_settings
    set next_boleta_number = next_boleta_number + 1,
        updated_at = now()
    where owner_id = v_uid
    returning next_boleta_number - 1 into v_correlativo;
  end if;

  return v_correlativo;
end;
$$;

-- ============================================================================
-- Catálogo Web Público (Solo lectura segura para landing page / catálogo)
-- ============================================================================
create unique index if not exists idx_store_settings_public_slug
  on public.store_settings (lower(public_slug))
  where public_slug is not null and btrim(public_slug) <> '';

create or replace function public.get_public_catalog(p_slug text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_settings public.store_settings%rowtype;
  v_products jsonb;
begin
  if p_slug is null or btrim(p_slug) = '' then
    return jsonb_build_object('enabled', false, 'error', 'Slug requerido');
  end if;

  select *
  into v_settings
  from public.store_settings
  where lower(public_slug) = lower(btrim(p_slug))
    and public_catalog_enabled = true
  limit 1;

  if not found then
    return jsonb_build_object('enabled', false, 'error', 'Catálogo no disponible');
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'sku', p.sku,
        'name', p.name,
        'brand', nullif(p.brand, ''),
        'description', nullif(p.description, ''),
        'category', p.category,
        'presentation', p.presentation,
        'material', nullif(p.material, ''),
        'color', nullif(p.color, ''),
        'sizeOrMeasure', nullif(p.size_or_measure, ''),
        'price', p.price,
        'promoPrice', p.promo_price,
        'wholesalePrice', case when v_settings.catalog_show_wholesale then p.wholesale_price else null end,
        'wholesaleMinQty', case when v_settings.catalog_show_wholesale then p.wholesale_min_qty else null end,
        'variants', coalesce(p.variants, '[]'::jsonb),
        'imageUrl', nullif(p.image_url, ''),
        'inStock', (p.stock > 0),
        'stock', case when v_settings.catalog_show_stock then p.stock else null end,
        'updatedAt', p.updated_at
      )
      order by p.category asc, p.name asc
    ),
    '[]'::jsonb
  )
  into v_products
  from public.products p
  where p.owner_id = v_settings.owner_id
    and p.active = true;

  return jsonb_build_object(
    'enabled', true,
    'updatedAt', now(),
    'store', jsonb_build_object(
      'storeName', v_settings.store_name,
      'subtitle', v_settings.subtitle,
      'slug', v_settings.public_slug,
      'logoUrl', v_settings.logo_url,
      'address', v_settings.address,
      'whatsapp', coalesce(nullif(btrim(v_settings.public_whatsapp), ''), nullif(btrim(v_settings.phone), ''), ''),
      'currency', v_settings.currency,
      'palette', v_settings.palette,
      'categories', v_settings.categories,
      'showStock', v_settings.catalog_show_stock,
      'showWholesale', v_settings.catalog_show_wholesale
    ),
    'products', v_products
  );
end;
$$;

revoke all on function public.get_public_catalog(text) from public;
grant execute on function public.get_public_catalog(text) to anon, authenticated;
