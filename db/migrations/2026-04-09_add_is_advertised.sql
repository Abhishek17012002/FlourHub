-- Add "Advertised on homepage" flag for products (and optionally groceries).
-- Run this in Supabase SQL editor (or your Postgres migration flow).

alter table public.products
add column if not exists is_advertised boolean not null default false;

alter table public.products
add column if not exists ad_priority int not null default 0;

-- Optional: if you want groceries to also be advertisable via the same admin toggle.
alter table public.groceries
add column if not exists is_advertised boolean not null default false;

create index if not exists idx_products_is_advertised on public.products (is_advertised);
create index if not exists idx_products_ad_priority on public.products (ad_priority desc);
