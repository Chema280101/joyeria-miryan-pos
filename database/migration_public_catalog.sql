-- ============================================================================
-- Migración incremental: Conexión segura de Catálogo Web Público
-- Ejecutar en Supabase SQL Editor sobre una base existente
-- ============================================================================

alter table public.store_settings
  add column if not exists public_catalog_enabled boolean not null default false,
  add column if not exists public_slug text default 'joyeria-miryan',
  add column if not exists public_whatsapp text default '',
  add column if not exists catalog_show_stock boolean not null default true,
  add column if not exists catalog_show_wholesale boolean not null default false;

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
