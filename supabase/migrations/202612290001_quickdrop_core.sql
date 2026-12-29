-- QuickDrop Supabase schema
-- Apply only to a dedicated QuickDrop Supabase project.
-- Uses Supabase Auth identities; never accept user_id from the browser.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'customer'
    check (role in ('customer', 'rider', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quickdrop_orders (
  id uuid primary key default gen_random_uuid(),
  tracking_code text not null unique
    default ('QD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  user_id uuid not null references auth.users(id) on delete restrict,
  pickup_address text not null,
  dropoff_address text not null,
  sender_name text not null,
  sender_phone text not null,
  receiver_name text not null,
  receiver_phone text not null,
  package_type text not null default 'Document',
  weight text,
  distance_km numeric(7,2) not null check (distance_km between 1 and 25),
  delivery_fee integer not null check (delivery_fee >= 0),
  status text not null default 'created'
    check (status in ('created', 'accepted', 'picked_up', 'in_transit', 'delivered', 'cancelled')),
  rider_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists quickdrop_orders_user_created_idx
  on public.quickdrop_orders (user_id, created_at desc);
create index if not exists quickdrop_orders_tracking_idx
  on public.quickdrop_orders (tracking_code);
create index if not exists quickdrop_orders_rider_status_idx
  on public.quickdrop_orders (rider_id, status);

alter table public.profiles enable row level security;
alter table public.quickdrop_orders enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "Customers can read own orders" on public.quickdrop_orders;
create policy "Customers can read own orders"
  on public.quickdrop_orders for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Customers can create own orders" on public.quickdrop_orders;
create policy "Customers can create own orders"
  on public.quickdrop_orders for insert to authenticated
  with check (user_id = (select auth.uid()));

-- Riders/admins require explicit server-side role authorization before any
-- privileged updates are added. Do not expose service-role keys to browsers.
