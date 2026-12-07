-- B STORE public seller storefronts.
-- Run this migration in the Supabase SQL Editor before deploying the frontend.

alter table public.sellers
  add column if not exists store_name text,
  add column if not exists store_slug text,
  add column if not exists store_description text not null default '',
  add column if not exists store_logo_url text,
  add column if not exists store_banner_url text,
  add column if not exists storefront_enabled boolean not null default true;

-- Give existing sellers a stable, unique public store link.
update public.sellers
set store_name = coalesce(nullif(btrim(store_name), ''), nullif(btrim(full_name), ''), 'B STORE Shop'),
    store_slug = coalesce(
      nullif(btrim(store_slug), ''),
      trim(both '-' from regexp_replace(lower(coalesce(nullif(full_name, ''), 'b-store-shop')), '[^a-z0-9]+', '-', 'g'))
        || '-' || left(replace(user_id::text, '-', ''), 6)
    )
where store_slug is null or btrim(store_slug) = '' or store_name is null or btrim(store_name) = '';

create unique index if not exists sellers_store_slug_unique_idx
  on public.sellers (lower(store_slug))
  where store_slug is not null;

-- Public, read-only storefront data. This RPC deliberately returns only public fields;
-- it does not expose seller phone/address or any other private seller columns.
create or replace function public.get_public_storefront(p_slug text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'seller', jsonb_build_object(
      'full_name', s.full_name,
      'store_name', s.store_name,
      'store_slug', s.store_slug,
      'store_description', s.store_description,
      'store_logo_url', s.store_logo_url,
      'store_banner_url', s.store_banner_url,
      'whatsapp', s.whatsapp,
      'region', s.region
    ),
    'products', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', p.id,
          'name', p.name,
          'description', p.description,
          'category_name', p.category_name,
          'price', p.price,
          'stock', p.stock,
          'image_url', p.image_url,
          'seller_id', p.seller_id,
          'seller_name', p.seller_name
        ) order by p.created_at desc
      )
      from public.products p
      where p.seller_id = s.user_id
        and p.approval_status = 'approved'
        and p.is_active = true
        and coalesce(p.is_deleted, false) = false
    ), '[]'::jsonb)
  )
  from public.sellers s
  where lower(s.store_slug) = lower(btrim(p_slug))
    and s.status = 'approved'
    and s.storefront_enabled = true
  limit 1;
$$;

revoke all on function public.get_public_storefront(text) from public;
grant execute on function public.get_public_storefront(text) to anon, authenticated;


-- Authenticated sellers can update only storefront-specific fields through this RPC.
-- This avoids granting broad UPDATE access to the sellers table from the client.
create or replace function public.update_my_storefront(
  p_store_name text,
  p_store_slug text,
  p_store_description text default '',
  p_store_logo_url text default null,
  p_store_banner_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slug text;
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to update your storefront.' using errcode = '42501';
  end if;

  if p_store_name is null or btrim(p_store_name) = '' then
    raise exception 'Store name is required.' using errcode = '22023';
  end if;

  v_slug := trim(both '-' from regexp_replace(lower(btrim(coalesce(p_store_slug, p_store_name))), '[^a-z0-9]+', '-', 'g'));
  if length(v_slug) < 3 or length(v_slug) > 48 then
    raise exception 'Store link must be between 3 and 48 characters.' using errcode = '22023';
  end if;

  update public.sellers
  set store_name = btrim(p_store_name),
      store_slug = v_slug,
      store_description = left(coalesce(p_store_description, ''), 500),
      store_logo_url = nullif(btrim(coalesce(p_store_logo_url, '')), ''),
      store_banner_url = nullif(btrim(coalesce(p_store_banner_url, '')), '')
  where user_id = auth.uid()
  returning jsonb_build_object(
    'store_name', store_name,
    'store_slug', store_slug,
    'store_description', store_description,
    'store_logo_url', store_logo_url,
    'store_banner_url', store_banner_url
  ) into v_result;

  if v_result is null then
    raise exception 'Seller profile not found.' using errcode = 'P0002';
  end if;

  return v_result;
end;
$$;

revoke all on function public.update_my_storefront(text, text, text, text, text) from public;
grant execute on function public.update_my_storefront(text, text, text, text, text) to authenticated;
