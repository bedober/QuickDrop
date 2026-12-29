-- QuickDrop isolated schema objects inside the shared BrightNest project.
-- Existing BrightNest tables and policies are not modified.

create extension if not exists pgcrypto;

create table if not exists public.qd_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'customer'
    check (role in ('customer', 'rider', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.qd_orders (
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

create table if not exists public.qd_tracking_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.qd_orders(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  status text not null
    check (status in ('created', 'accepted', 'picked_up', 'in_transit', 'delivered', 'cancelled')),
  note text,
  latitude double precision check (latitude is null or latitude between -90 and 90),
  longitude double precision check (longitude is null or longitude between -180 and 180),
  created_at timestamptz not null default now()
);

create index if not exists qd_orders_user_created_idx on public.qd_orders (user_id, created_at desc);
create index if not exists qd_orders_tracking_idx on public.qd_orders (tracking_code);
create index if not exists qd_orders_rider_status_idx on public.qd_orders (rider_id, status);
create index if not exists qd_tracking_events_order_created_idx on public.qd_tracking_events (order_id, created_at);

alter table public.qd_profiles enable row level security;
alter table public.qd_orders enable row level security;
alter table public.qd_tracking_events enable row level security;

-- Remove only policies bearing this app's own qd_ prefix, then recreate them.
drop policy if exists qd_profiles_select_own on public.qd_profiles;
create policy qd_profiles_select_own on public.qd_profiles
  for select to authenticated using (id = (select auth.uid()));

drop policy if exists qd_profiles_insert_self_customer on public.qd_profiles;
create policy qd_profiles_insert_self_customer on public.qd_profiles
  for insert to authenticated
  with check (id = (select auth.uid()) and role = 'customer');

drop policy if exists qd_profiles_update_own_nonrole on public.qd_profiles;
create policy qd_profiles_update_own_nonrole on public.qd_profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists qd_orders_select_owner_or_assigned_rider on public.qd_orders;
create policy qd_orders_select_owner_or_assigned_rider on public.qd_orders
  for select to authenticated
  using (user_id = (select auth.uid()) or rider_id = (select auth.uid()));

drop policy if exists qd_orders_insert_own on public.qd_orders;
create policy qd_orders_insert_own on public.qd_orders
  for insert to authenticated
  with check (user_id = (select auth.uid()) and rider_id is null and status = 'created');

drop policy if exists qd_tracking_events_select_related_order on public.qd_tracking_events;
create policy qd_tracking_events_select_related_order on public.qd_tracking_events
  for select to authenticated
  using (exists (
    select 1 from public.qd_orders o
    where o.id = qd_tracking_events.order_id
      and (o.user_id = (select auth.uid()) or o.rider_id = (select auth.uid()))
  ));

-- No client-side updates to orders/events or role escalation. Privileged
-- dispatch/status changes must be performed by an authenticated server route.
revoke all on public.qd_profiles, public.qd_orders, public.qd_tracking_events from anon;
grant select on public.qd_profiles to authenticated;
grant insert (id, full_name, phone) on public.qd_profiles to authenticated;
grant update (full_name, phone, updated_at) on public.qd_profiles to authenticated;
grant select, insert on public.qd_orders to authenticated;
grant select on public.qd_tracking_events to authenticated;
