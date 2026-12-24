-- ============================================================================
-- MANOJ CONFECTIONERY STORE — Database Schema
-- Migration 0001: Tables, indexes, triggers, functions, RLS
-- Run in Supabase SQL Editor (or `supabase db push`).
-- ============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ---------------------------------------------------------------------------
-- ENUMS
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.order_status as enum (
    'pending_payment','payment_successful','confirmed','preparing',
    'ready_for_pickup','picked_up','cancelled','refund_pending','refunded'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status as enum ('pending','paid','failed','refund_pending','refunded');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.complaint_status as enum ('new','in_review','processing','resolved','closed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.notification_audience as enum ('admin','customer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.inventory_reason as enum ('sale','restock','cancel','refund','adjustment','expiry');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- 1. USERS (mirror of auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email citext,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. CUSTOMERS
-- ---------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key references public.users(id) on delete cascade,
  full_name text not null default '',
  mobile text,
  address text,
  city text,
  pincode text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_customers_mobile on public.customers(mobile);

-- ---------------------------------------------------------------------------
-- 3. ADMIN_USERS
-- ---------------------------------------------------------------------------
create table if not exists public.admin_users (
  id uuid primary key references public.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('owner','admin','staff')),
  full_name text,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admin_users where id = auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- 4. CATEGORIES
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug citext not null unique,
  description text,
  image_url text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5. BRANDS
-- ---------------------------------------------------------------------------
create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  name citext not null unique,
  logo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 6. PRODUCTS
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug citext not null unique,
  description text,
  category_id uuid references public.categories(id) on delete set null,
  brand_id uuid references public.brands(id) on delete set null,
  mrp numeric(10,2) not null check (mrp >= 0),
  selling_price numeric(10,2) not null check (selling_price >= 0),
  discount_percent numeric(5,2) generated always as (
    case when mrp > 0 then round(((mrp - selling_price) / mrp) * 100, 2) else 0 end
  ) stored,
  sku text unique,
  barcode text,
  weight text,
  stock_quantity int not null default 0 check (stock_quantity >= 0),
  low_stock_threshold int not null default 5,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  sold_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint price_lte_mrp check (selling_price <= mrp)
);
create index if not exists idx_products_category on public.products(category_id);
create index if not exists idx_products_brand on public.products(brand_id);
create index if not exists idx_products_active on public.products(is_active) where is_active;
create index if not exists idx_products_name_trgm on public.products using gin (to_tsvector('simple', name || ' ' || coalesce(description,'')));

-- ---------------------------------------------------------------------------
-- 7. PRODUCT_IMAGES
-- ---------------------------------------------------------------------------
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  alt text,
  sort_order int not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_product_images_product on public.product_images(product_id);

-- ---------------------------------------------------------------------------
-- 8. CARTS / 9. CART_ITEMS
-- ---------------------------------------------------------------------------
create table if not exists public.carts (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references public.customers(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  quantity int not null check (quantity > 0),
  added_at timestamptz not null default now(),
  unique (cart_id, product_id)
);

-- ---------------------------------------------------------------------------
-- 10. ORDERS
-- ---------------------------------------------------------------------------
create sequence if not exists public.order_number_seq;
create sequence if not exists public.invoice_number_seq;
create sequence if not exists public.ticket_number_seq;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_mobile text not null,
  customer_address text not null,
  customer_city text not null,
  customer_pincode text not null,
  subtotal numeric(10,2) not null check (subtotal >= 0),
  discount_total numeric(10,2) not null default 0 check (discount_total >= 0),
  coupon_code text,
  total_amount numeric(10,2) not null check (total_amount >= 0),
  status public.order_status not null default 'pending_payment',
  payment_status public.payment_status not null default 'pending',
  payment_method text,
  pickup_code text,
  notes text,
  placed_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  picked_up_at timestamptz,
  cancelled_at timestamptz,
  cancel_reason text,
  stock_restored boolean not null default false
);
create index if not exists idx_orders_customer on public.orders(customer_id);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_placed_at on public.orders(placed_at desc);
create index if not exists idx_orders_payment_status on public.orders(payment_status);

-- ---------------------------------------------------------------------------
-- 11. ORDER_ITEMS
-- ---------------------------------------------------------------------------
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  brand_name text,
  sku text,
  image_url text,
  mrp numeric(10,2) not null,
  unit_price numeric(10,2) not null,
  quantity int not null check (quantity > 0),
  line_total numeric(10,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);
create index if not exists idx_order_items_order on public.order_items(order_id);
create index if not exists idx_order_items_product on public.order_items(product_id);

-- ---------------------------------------------------------------------------
-- 12. PAYMENTS
-- ---------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  razorpay_order_id text,
  razorpay_payment_id text unique,
  razorpay_signature text,
  amount numeric(10,2) not null,
  currency text not null default 'INR',
  method text,
  status public.payment_status not null default 'pending',
  verified_at timestamptz,
  refund_id text,
  raw_payload jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_payments_order on public.payments(order_id);
create index if not exists idx_payments_razorpay_order on public.payments(razorpay_order_id);

-- ---------------------------------------------------------------------------
-- 13. INVOICES
-- ---------------------------------------------------------------------------
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  invoice_number text not null unique,
  invoice_date timestamptz not null default now(),
  gst_enabled boolean not null default false,
  gstin text,
  shop_snapshot jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 14. COMPLAINTS / 15. COMPLAINT_REPLIES
-- ---------------------------------------------------------------------------
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  ticket_number text not null unique,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  mobile text not null,
  order_id uuid references public.orders(id) on delete set null,
  category text not null check (category in ('complaint','product_query','payment_issue','order_issue','refund_request','feedback','suggestion')),
  subject text not null,
  description text not null,
  image_url text,
  status public.complaint_status not null default 'new',
  admin_reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_complaints_customer on public.complaints(customer_id);
create index if not exists idx_complaints_status on public.complaints(status);

create table if not exists public.complaint_replies (
  id uuid primary key default gen_random_uuid(),
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  author_type text not null check (author_type in ('customer','admin')),
  author_id uuid references public.users(id) on delete set null,
  message text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_complaint_replies_complaint on public.complaint_replies(complaint_id);

-- ---------------------------------------------------------------------------
-- 16. NOTIFICATIONS
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  audience public.notification_audience not null,
  customer_id uuid references public.customers(id) on delete cascade,
  type text not null,
  title text not null,
  message text not null,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_audience on public.notifications(audience, is_read, created_at desc);
create index if not exists idx_notifications_customer on public.notifications(customer_id, created_at desc);
create index if not exists idx_notifications_created on public.notifications(created_at desc);

-- ---------------------------------------------------------------------------
-- 17. ADVERTISEMENTS
-- ---------------------------------------------------------------------------
create table if not exists public.advertisements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  discount_text text,
  image_url text,
  link_url text,
  position text not null default 'hero' check (position in ('hero','strip','sidebar')),
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists idx_advertisements_active on public.advertisements(is_active);

-- ---------------------------------------------------------------------------
-- 18. ANNOUNCEMENTS
-- ---------------------------------------------------------------------------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  type text not null default 'general' check (type in ('holiday','offer','timing','new_product','important','general')),
  is_active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 19. INVENTORY_TRANSACTIONS
-- ---------------------------------------------------------------------------
create table if not exists public.inventory_transactions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  change_qty int not null,
  reason public.inventory_reason not null,
  note text,
  created_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists idx_inventory_product on public.inventory_transactions(product_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 20. STORE_SETTINGS (single row)
-- ---------------------------------------------------------------------------
create table if not exists public.store_settings (
  id int primary key check (id = 1),
  store_name text not null default 'Manoj Confectionery Store',
  logo_url text,
  address text not null default '',
  mobile text not null default '',
  email text not null default '',
  upi_id text not null default 'shubhammaheshwari14@ybl',
  opening_hours text not null default '09:00',
  closing_hours text not null default '21:00',
  social_links jsonb not null default '{}'::jsonb,
  pickup_instructions text not null default 'Pay online and collect your order from the store with your pickup code.',
  min_order_amount numeric(10,2) not null default 0,
  gst_enabled boolean not null default false,
  gstin text,
  gst_rate numeric(5,2) not null default 0,
  invoice_prefix text not null default 'INV',
  invoice_footer_note text not null default 'Thank you for shopping with us!',
  updated_at timestamptz not null default now()
);
insert into public.store_settings (id) values (1) on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- 21. PAYMENT_WEBHOOKS
-- ---------------------------------------------------------------------------
create table if not exists public.payment_webhooks (
  id uuid primary key default gen_random_uuid(),
  event_id text,
  event_type text not null,
  signature_valid boolean not null default false,
  payload jsonb not null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_webhooks_event on public.payment_webhooks(event_id);

-- ---------------------------------------------------------------------------
-- EXTRA: coupons, product_reviews, wishlist_items (for feature section 9)
-- ---------------------------------------------------------------------------
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code citext not null unique,
  description text,
  discount_type text not null check (discount_type in ('percent','flat')),
  discount_value numeric(10,2) not null check (discount_value >= 0),
  min_order_amount numeric(10,2) not null default 0,
  max_discount numeric(10,2),
  usage_limit int,
  used_count int not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  rating int not null check (rating between 1 and 5),
  comment text,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  unique (product_id, customer_id)
);
create index if not exists idx_reviews_product on public.product_reviews(product_id);

create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (customer_id, product_id)
);

-- ---------------------------------------------------------------------------
-- UPDATED_AT TRIGGER
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['customers','categories','products','carts','orders','complaints','store_settings']
  loop
    execute format('drop trigger if exists trg_%1$s_updated on public.%1$s', t);
    execute format('create trigger trg_%1$s_updated before update on public.%1$s for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- ORDER NUMBER TRIGGER
-- ---------------------------------------------------------------------------
create or replace function public.generate_order_number()
returns trigger language plpgsql as $$
begin
  if new.order_number is null or new.order_number = '' then
    new.order_number := 'MCS' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-' || lpad(nextval('public.order_number_seq')::text, 4, '0');
  end if;
  if new.pickup_code is null then
    new.pickup_code := upper(substr(md5(random()::text || now()::text), 1, 6));
  end if;
  return new;
end $$;

drop trigger if exists trg_orders_number on public.orders;
create trigger trg_orders_number before insert on public.orders
  for each row execute function public.generate_order_number();

create or replace function public.generate_invoice_number()
returns trigger language plpgsql as $$
begin
  if new.invoice_number is null or new.invoice_number = '' then
    new.invoice_number := 'INV-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYYMM') || '-' || lpad(nextval('public.invoice_number_seq')::text, 5, '0');
  end if;
  return new;
end $$;

drop trigger if exists trg_invoices_number on public.invoices;
create trigger trg_invoices_number before insert on public.invoices
  for each row execute function public.generate_invoice_number();

create or replace function public.generate_ticket_number()
returns trigger language plpgsql as $$
begin
  if new.ticket_number is null or new.ticket_number = '' then
    new.ticket_number := 'TKT-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYYMMDD') || '-' || lpad(nextval('public.ticket_number_seq')::text, 4, '0');
  end if;
  return new;
end $$;

drop trigger if exists trg_complaints_number on public.complaints;
create trigger trg_complaints_number before insert on public.complaints
  for each row execute function public.generate_ticket_number();

-- ---------------------------------------------------------------------------
-- PRODUCT RATING TRIGGER
-- ---------------------------------------------------------------------------
create or replace function public.refresh_product_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare pid uuid := coalesce(new.product_id, old.product_id);
begin
  update public.products p set
    rating_avg = coalesce((select round(avg(rating)::numeric, 2) from public.product_reviews r where r.product_id = pid and r.is_visible), 0),
    rating_count = coalesce((select count(*) from public.product_reviews r where r.product_id = pid and r.is_visible), 0)
  where p.id = pid;
  return coalesce(new, old);
end $$;

drop trigger if exists trg_reviews_rating on public.product_reviews;
create trigger trg_reviews_rating after insert or update or delete on public.product_reviews
  for each row execute function public.refresh_product_rating();

-- ---------------------------------------------------------------------------
-- ADMIN NOTIFICATION HELPER
-- ---------------------------------------------------------------------------
create or replace function public.notify_admin(p_type text, p_title text, p_message text, p_link text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (audience, type, title, message, link)
  values ('admin', p_type, p_title, p_message, p_link);
$$;

-- ============================================================================
-- TRANSACTIONAL FUNCTIONS
-- ============================================================================

-- PLACE ORDER: validates stock, locks rows, creates order + items, decrements stock.
-- Prices are ALWAYS read from the database, never trusted from the client.
create or replace function public.place_order(
  p_customer_id uuid,
  p_customer jsonb,
  p_items jsonb,            -- [{product_id, quantity}]
  p_coupon text default null,
  p_notes text default null
) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders;
  v_item jsonb;
  v_prod public.products;
  v_qty int;
  v_subtotal numeric(10,2) := 0;
  v_discount numeric(10,2) := 0;
  v_coupon public.coupons;
  v_settings public.store_settings;
  v_order_id uuid := gen_random_uuid();
  v_ids uuid[];
  v_coupon_code text := null;
begin
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;

  -- Lock products in deterministic order to prevent deadlocks
  select array_agg((x->>'product_id')::uuid order by (x->>'product_id')::uuid)
    into v_ids from jsonb_array_elements(p_items) x;

  perform 1 from public.products where id = any(v_ids) order by id for update;

  -- Pass 1: validate + subtotal
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::int;
    if v_qty is null or v_qty <= 0 then raise exception 'INVALID_QUANTITY'; end if;
    select * into v_prod from public.products where id = (v_item->>'product_id')::uuid;
    if not found or not v_prod.is_active then raise exception 'PRODUCT_UNAVAILABLE:%', v_item->>'product_id'; end if;
    if v_prod.stock_quantity < v_qty then raise exception 'INSUFFICIENT_STOCK:%', v_prod.name; end if;
    v_subtotal := v_subtotal + v_prod.selling_price * v_qty;
  end loop;

  select * into v_settings from public.store_settings where id = 1;
  if v_subtotal < coalesce(v_settings.min_order_amount, 0) then
    raise exception 'MIN_ORDER_NOT_MET:%', v_settings.min_order_amount;
  end if;

  -- Coupon validation
  if p_coupon is not null and length(trim(p_coupon)) > 0 then
    select * into v_coupon from public.coupons where code = trim(p_coupon) and is_active;
    if found
       and (v_coupon.starts_at is null or v_coupon.starts_at <= now())
       and (v_coupon.ends_at is null or v_coupon.ends_at >= now())
       and v_subtotal >= v_coupon.min_order_amount
       and (v_coupon.usage_limit is null or v_coupon.used_count < v_coupon.usage_limit) then
      if v_coupon.discount_type = 'percent' then
        v_discount := round(v_subtotal * v_coupon.discount_value / 100.0, 2);
        if v_coupon.max_discount is not null then
          v_discount := least(v_discount, v_coupon.max_discount);
        end if;
      else
        v_discount := least(v_coupon.discount_value, v_subtotal);
      end if;
      update public.coupons set used_count = used_count + 1 where id = v_coupon.id;
      v_coupon_code := v_coupon.code;
    end if;
  end if;

  insert into public.orders (id, customer_id, customer_name, customer_mobile, customer_address, customer_city, customer_pincode,
                             subtotal, discount_total, coupon_code, total_amount, status, payment_status, notes)
  values (v_order_id, p_customer_id,
          trim(p_customer->>'customer_name'), trim(p_customer->>'customer_mobile'),
          trim(p_customer->>'customer_address'), trim(p_customer->>'customer_city'), trim(p_customer->>'customer_pincode'),
          v_subtotal, v_discount, v_coupon_code, v_subtotal - v_discount, 'pending_payment', 'pending', p_notes)
  returning * into v_order;

  -- Pass 2: insert items + decrement stock
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::int;
    select * into v_prod from public.products where id = (v_item->>'product_id')::uuid;
    insert into public.order_items (order_id, product_id, product_name, brand_name, sku, image_url, mrp, unit_price, quantity, line_total)
    select v_order_id, p.id, p.name, b.name, p.sku,
           (select url from public.product_images pi where pi.product_id = p.id order by is_primary desc, sort_order asc limit 1),
           p.mrp, p.selling_price, v_qty, p.selling_price * v_qty
    from public.products p left join public.brands b on b.id = p.brand_id
    where p.id = v_prod.id;

    update public.products set stock_quantity = stock_quantity - v_qty, sold_count = sold_count + v_qty
    where id = v_prod.id;

    insert into public.inventory_transactions (product_id, order_id, change_qty, reason, note)
    values (v_prod.id, v_order_id, -v_qty, 'sale', 'Stock reserved on order ' || v_order.order_number);
  end loop;

  perform public.notify_admin('new_order', 'New order placed',
    v_order.order_number || ' — ₹' || v_order.total_amount || ' by ' || v_order.customer_name,
    '/admin/orders/' || v_order.id);

  return v_order;
end $$;

-- CONFIRM PAYMENT: called only after server-side signature or webhook verification.
create or replace function public.confirm_payment(
  p_order_id uuid,
  p_razorpay_payment_id text,
  p_razorpay_signature text default null,
  p_method text default null,
  p_amount numeric default null,
  p_raw jsonb default null
) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders;
  v_item record;
  v_settings public.store_settings;
  v_invoice_id uuid;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.payment_status = 'paid' then return v_order; end if;
  if v_order.status in ('cancelled','refunded') then raise exception 'ORDER_CLOSED'; end if;

  update public.orders set payment_status = 'paid', status = 'confirmed', payment_method = coalesce(p_method, payment_method), updated_at = now()
  where id = p_order_id returning * into v_order;

  -- Update the pending row created at checkout; insert only if none exists.
  update public.payments set razorpay_payment_id = p_razorpay_payment_id, razorpay_signature = p_razorpay_signature,
    method = p_method, status = 'paid', verified_at = now(), raw_payload = p_raw
  where order_id = p_order_id and status = 'pending' and razorpay_payment_id is null;
  if not found then
    insert into public.payments (order_id, razorpay_payment_id, razorpay_signature, amount, method, status, verified_at, raw_payload)
    values (p_order_id, p_razorpay_payment_id, p_razorpay_signature, coalesce(p_amount, v_order.total_amount), p_method, 'paid', now(), p_raw)
    on conflict (razorpay_payment_id) do nothing;
  end if;

  select * into v_settings from public.store_settings where id = 1;
  insert into public.invoices (order_id, gst_enabled, gstin, shop_snapshot)
  values (p_order_id, v_settings.gst_enabled, v_settings.gstin,
          jsonb_build_object('store_name', v_settings.store_name, 'address', v_settings.address,
                             'mobile', v_settings.mobile, 'email', v_settings.email, 'logo_url', v_settings.logo_url,
                             'gst_enabled', v_settings.gst_enabled, 'gstin', v_settings.gstin, 'gst_rate', v_settings.gst_rate,
                             'invoice_prefix', v_settings.invoice_prefix, 'footer_note', v_settings.invoice_footer_note))
  on conflict (order_id) do nothing;

  -- Low stock alerts
  for v_item in
    select oi.product_id, oi.product_name, p.stock_quantity, p.low_stock_threshold
    from public.order_items oi join public.products p on p.id = oi.product_id
    where oi.order_id = p_order_id and p.stock_quantity <= p.low_stock_threshold
  loop
    perform public.notify_admin('low_stock', 'Low stock alert',
      v_item.product_name || ' — only ' || v_item.stock_quantity || ' left', '/admin/products/' || v_item.product_id);
  end loop;

  insert into public.notifications (audience, customer_id, type, title, message, link)
  values ('customer', v_order.customer_id, 'payment_success', 'Payment successful',
          'Your order ' || v_order.order_number || ' is confirmed. Pickup code: ' || v_order.pickup_code, '/orders/' || v_order.id);

  perform public.notify_admin('payment_success', 'Payment received',
    '₹' || v_order.total_amount || ' received for ' || v_order.order_number, '/admin/orders/' || v_order.id);

  return v_order;
end $$;

-- CANCEL ORDER: optionally restores stock exactly once.
create or replace function public.cancel_order(p_order_id uuid, p_reason text default null, p_restock boolean default true)
returns public.orders
language plpgsql security definer set search_path = public as $$
declare v_order public.orders; v_item record;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if v_order.status = 'cancelled' then return v_order; end if;

  if p_restock and not v_order.stock_restored and v_order.status <> 'picked_up' then
    for v_item in select * from public.order_items where order_id = p_order_id and product_id is not null loop
      update public.products set stock_quantity = stock_quantity + v_item.quantity, sold_count = greatest(0, sold_count - v_item.quantity)
      where id = v_item.product_id;
      insert into public.inventory_transactions (product_id, order_id, change_qty, reason, note)
      values (v_item.product_id, p_order_id, v_item.quantity, 'cancel', 'Stock restored: order ' || v_order.order_number || coalesce(' (' || p_reason || ')', ''));
    end loop;
  end if;

  update public.orders set status = case when payment_status = 'paid' then 'refund_pending'::public.order_status else 'cancelled'::public.order_status end,
    payment_status = case when payment_status = 'paid' then 'refund_pending'::public.payment_status else payment_status end,
    stock_restored = stock_restored or p_restock, cancelled_at = now(), cancel_reason = p_reason
  where id = p_order_id returning * into v_order;

  insert into public.notifications (audience, customer_id, type, title, message, link)
  values ('customer', v_order.customer_id, 'order_cancelled', 'Order cancelled',
          'Order ' || v_order.order_number || ' has been cancelled.' || case when v_order.payment_status = 'refund_pending' then ' Refund will be processed shortly.' else '' end,
          '/orders/' || v_order.id);

  perform public.notify_admin('order_cancelled', 'Order cancelled', v_order.order_number || coalesce(' — ' || p_reason, ''), '/admin/orders/' || v_order.id);
  return v_order;
end $$;

-- REFUND: admin marks refunded; restores stock if not already restored.
create or replace function public.refund_order(p_order_id uuid, p_refund_id text default null, p_note text default null)
returns public.orders
language plpgsql security definer set search_path = public as $$
declare v_order public.orders; v_item record;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;

  if not v_order.stock_restored and v_order.status <> 'picked_up' then
    for v_item in select * from public.order_items where order_id = p_order_id and product_id is not null loop
      update public.products set stock_quantity = stock_quantity + v_item.quantity, sold_count = greatest(0, sold_count - v_item.quantity)
      where id = v_item.product_id;
      insert into public.inventory_transactions (product_id, order_id, change_qty, reason, note)
      values (v_item.product_id, p_order_id, v_item.quantity, 'refund', 'Stock restored: refund for ' || v_order.order_number);
    end loop;
  end if;

  update public.payments set status = 'refunded', refund_id = coalesce(p_refund_id, refund_id)
  where order_id = p_order_id and status in ('paid','refund_pending');

  update public.orders set status = 'refunded', payment_status = 'refunded', stock_restored = true
  where id = p_order_id returning * into v_order;

  insert into public.notifications (audience, customer_id, type, title, message, link)
  values ('customer', v_order.customer_id, 'refund_done', 'Refund processed', 'Refund for order ' || v_order.order_number || ' has been processed.', '/orders/' || v_order.id);

  return v_order;
end $$;

-- EXPIRE UNPAID ORDERS: release reserved stock after 30 minutes.
create or replace function public.expire_unpaid_orders()
returns int language plpgsql security definer set search_path = public as $$
declare v_count int := 0; r record;
begin
  for r in select id from public.orders where status = 'pending_payment' and payment_status = 'pending' and placed_at < now() - interval '30 minutes' loop
    perform public.cancel_order(r.id, 'Payment timeout', true);
    update public.orders set status = 'cancelled' where id = r.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
alter table public.users enable row level security;
alter table public.customers enable row level security;
alter table public.admin_users enable row level security;
alter table public.categories enable row level security;
alter table public.brands enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.invoices enable row level security;
alter table public.complaints enable row level security;
alter table public.complaint_replies enable row level security;
alter table public.notifications enable row level security;
alter table public.advertisements enable row level security;
alter table public.announcements enable row level security;
alter table public.inventory_transactions enable row level security;
alter table public.store_settings enable row level security;
alter table public.payment_webhooks enable row level security;
alter table public.coupons enable row level security;
alter table public.product_reviews enable row level security;
alter table public.wishlist_items enable row level security;

-- USERS
drop policy if exists "users_self" on public.users;
create policy "users_self" on public.users for select using (id = auth.uid() or public.is_admin());

-- CUSTOMERS
drop policy if exists "customers_self" on public.customers;
create policy "customers_self" on public.customers for select using (id = auth.uid() or public.is_admin());
drop policy if exists "customers_self_update" on public.customers;
create policy "customers_self_update" on public.customers for update using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "customers_insert_self" on public.customers;
create policy "customers_insert_self" on public.customers for insert with check (id = auth.uid());

-- ADMIN_USERS
drop policy if exists "admin_users_admin" on public.admin_users;
create policy "admin_users_admin" on public.admin_users for select using (public.is_admin());

-- CATALOGUE (public read of active, admin all)
drop policy if exists "categories_public_read" on public.categories;
create policy "categories_public_read" on public.categories for select using (is_active or public.is_admin());
drop policy if exists "categories_admin_all" on public.categories;
create policy "categories_admin_all" on public.categories for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "brands_public_read" on public.brands;
create policy "brands_public_read" on public.brands for select using (is_active or public.is_admin());
drop policy if exists "brands_admin_all" on public.brands;
create policy "brands_admin_all" on public.brands for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products for select using (is_active or public.is_admin());
drop policy if exists "products_admin_all" on public.products;
create policy "products_admin_all" on public.products for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "product_images_public_read" on public.product_images;
create policy "product_images_public_read" on public.product_images for select using (
  exists (select 1 from public.products p where p.id = product_id and p.is_active) or public.is_admin()
);
drop policy if exists "product_images_admin_all" on public.product_images;
create policy "product_images_admin_all" on public.product_images for all using (public.is_admin()) with check (public.is_admin());

-- CARTS
drop policy if exists "carts_owner" on public.carts;
create policy "carts_owner" on public.carts for all using (customer_id = auth.uid() or public.is_admin()) with check (customer_id = auth.uid() or public.is_admin());

drop policy if exists "cart_items_owner" on public.cart_items;
create policy "cart_items_owner" on public.cart_items for all using (
  exists (select 1 from public.carts c where c.id = cart_id and c.customer_id = auth.uid()) or public.is_admin()
) with check (
  exists (select 1 from public.carts c where c.id = cart_id and c.customer_id = auth.uid()) or public.is_admin()
);

-- ORDERS
drop policy if exists "orders_owner_read" on public.orders;
create policy "orders_owner_read" on public.orders for select using (customer_id = auth.uid() or public.is_admin());
drop policy if exists "orders_admin_update" on public.orders;
create policy "orders_admin_update" on public.orders for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "order_items_owner_read" on public.order_items;
create policy "order_items_owner_read" on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.is_admin()))
);
drop policy if exists "order_items_admin_all" on public.order_items;
create policy "order_items_admin_all" on public.order_items for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "payments_owner_read" on public.payments;
create policy "payments_owner_read" on public.payments for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.is_admin()))
);

drop policy if exists "invoices_owner_read" on public.invoices;
create policy "invoices_owner_read" on public.invoices for select using (
  exists (select 1 from public.orders o where o.id = order_id and (o.customer_id = auth.uid() or public.is_admin()))
);

-- COMPLAINTS
drop policy if exists "complaints_owner_read" on public.complaints;
create policy "complaints_owner_read" on public.complaints for select using (customer_id = auth.uid() or public.is_admin());
drop policy if exists "complaints_owner_insert" on public.complaints;
create policy "complaints_owner_insert" on public.complaints for insert with check (customer_id = auth.uid());
drop policy if exists "complaints_admin_all" on public.complaints;
create policy "complaints_admin_all" on public.complaints for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "complaint_replies_read" on public.complaint_replies;
create policy "complaint_replies_read" on public.complaint_replies for select using (
  exists (select 1 from public.complaints c where c.id = complaint_id and (c.customer_id = auth.uid() or public.is_admin()))
);
drop policy if exists "complaint_replies_admin_write" on public.complaint_replies;
create policy "complaint_replies_admin_write" on public.complaint_replies for all using (public.is_admin()) with check (public.is_admin());

-- NOTIFICATIONS
drop policy if exists "notifications_read" on public.notifications;
create policy "notifications_read" on public.notifications for select using (
  (audience = 'customer' and customer_id = auth.uid()) or (audience = 'admin' and public.is_admin())
);
drop policy if exists "notifications_update" on public.notifications;
create policy "notifications_update" on public.notifications for update using (
  (audience = 'customer' and customer_id = auth.uid()) or (audience = 'admin' and public.is_admin())
);
drop policy if exists "notifications_delete_admin" on public.notifications;
create policy "notifications_delete_admin" on public.notifications for delete using (public.is_admin());
drop policy if exists "notifications_insert_admin" on public.notifications;
create policy "notifications_insert_admin" on public.notifications for insert with check (public.is_admin() and audience = 'customer');

-- ADS / ANNOUNCEMENTS / SETTINGS
drop policy if exists "advertisements_public_read" on public.advertisements;
create policy "advertisements_public_read" on public.advertisements for select using (is_active or public.is_admin());
drop policy if exists "advertisements_admin_all" on public.advertisements;
create policy "advertisements_admin_all" on public.advertisements for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "announcements_public_read" on public.announcements;
create policy "announcements_public_read" on public.announcements for select using (is_active or public.is_admin());
drop policy if exists "announcements_admin_all" on public.announcements;
create policy "announcements_admin_all" on public.announcements for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "store_settings_public_read" on public.store_settings;
create policy "store_settings_public_read" on public.store_settings for select using (true);
drop policy if exists "store_settings_admin_update" on public.store_settings;
create policy "store_settings_admin_update" on public.store_settings for update using (public.is_admin()) with check (public.is_admin());

-- INVENTORY + WEBHOOKS + COUPONS (admin only; writes via service role)
drop policy if exists "inventory_admin_all" on public.inventory_transactions;
create policy "inventory_admin_all" on public.inventory_transactions for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "webhooks_admin_all" on public.payment_webhooks;
create policy "webhooks_admin_all" on public.payment_webhooks for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "coupons_admin_all" on public.coupons;
create policy "coupons_admin_all" on public.coupons for all using (public.is_admin()) with check (public.is_admin());

-- REVIEWS / WISHLIST
drop policy if exists "reviews_public_read" on public.product_reviews;
create policy "reviews_public_read" on public.product_reviews for select using (is_visible or customer_id = auth.uid() or public.is_admin());
drop policy if exists "reviews_customer_write" on public.product_reviews;
create policy "reviews_customer_write" on public.product_reviews for insert with check (customer_id = auth.uid());
drop policy if exists "reviews_customer_update" on public.product_reviews;
create policy "reviews_customer_update" on public.product_reviews for update using (customer_id = auth.uid()) with check (customer_id = auth.uid());
drop policy if exists "reviews_admin_all" on public.product_reviews;
create policy "reviews_admin_all" on public.product_reviews for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "wishlist_owner" on public.wishlist_items;
create policy "wishlist_owner" on public.wishlist_items for all using (customer_id = auth.uid() or public.is_admin()) with check (customer_id = auth.uid() or public.is_admin());

-- ============================================================================
-- FUNCTION EXECUTE PERMISSIONS
-- Supabase grants EXECUTE on public functions to anon/authenticated by default.
-- These SECURITY DEFINER functions must ONLY be callable by the server
-- (service_role). Otherwise a customer could call confirm_payment() directly
-- via PostgREST and mark their own order paid without paying.
-- ============================================================================
revoke execute on function public.place_order(uuid, jsonb, jsonb, text, text) from public, anon, authenticated;
revoke execute on function public.confirm_payment(uuid, text, text, text, numeric, jsonb) from public, anon, authenticated;
revoke execute on function public.cancel_order(uuid, text, boolean) from public, anon, authenticated;
revoke execute on function public.refund_order(uuid, text, text) from public, anon, authenticated;
revoke execute on function public.expire_unpaid_orders() from public, anon, authenticated;
revoke execute on function public.notify_admin(text, text, text, text) from public, anon, authenticated;
revoke execute on function public.refresh_product_rating() from public, anon, authenticated;

grant execute on function public.place_order(uuid, jsonb, jsonb, text, text) to service_role;
grant execute on function public.confirm_payment(uuid, text, text, text, numeric, jsonb) to service_role;
grant execute on function public.cancel_order(uuid, text, boolean) to service_role;
grant execute on function public.refund_order(uuid, text, text) to service_role;
grant execute on function public.expire_unpaid_orders() to service_role;
grant execute on function public.notify_admin(text, text, text, text) to service_role;

-- ============================================================================
-- STORAGE BUCKETS
-- ============================================================================
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('store-assets', 'store-assets', true) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('complaint-images', 'complaint-images', true) on conflict (id) do nothing;

drop policy if exists "storage_public_read" on storage.objects;
create policy "storage_public_read" on storage.objects for select using (bucket_id in ('product-images','store-assets','complaint-images'));
drop policy if exists "storage_admin_write" on storage.objects;
create policy "storage_admin_write" on storage.objects for insert to authenticated with check (bucket_id in ('product-images','store-assets') and public.is_admin());
drop policy if exists "storage_admin_update" on storage.objects;
create policy "storage_admin_update" on storage.objects for update to authenticated using (bucket_id in ('product-images','store-assets') and public.is_admin());
drop policy if exists "storage_admin_delete" on storage.objects;
create policy "storage_admin_delete" on storage.objects for delete to authenticated using (bucket_id in ('product-images','store-assets') and public.is_admin());
drop policy if exists "storage_complaint_upload" on storage.objects;
create policy "storage_complaint_upload" on storage.objects for insert to authenticated with check (bucket_id = 'complaint-images');
