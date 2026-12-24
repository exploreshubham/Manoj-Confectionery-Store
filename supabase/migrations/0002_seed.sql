-- ============================================================================
-- Migration 0002: Seed data (categories, brands, sample products, settings)
-- Idempotent — safe to re-run.
-- ============================================================================

insert into public.categories (name, slug, description, sort_order) values
  ('Chocolates', 'chocolates', 'Premium chocolate bars, truffles and gift boxes', 1),
  ('Biscuits', 'biscuits', 'Crisp and buttery biscuits for every tea time', 2),
  ('Namkeen', 'namkeen', 'Crunchy traditional Indian savouries', 3),
  ('Cold Drinks', 'cold-drinks', 'Chilled sodas, juices and soft drinks', 4),
  ('Snacks', 'snacks', 'Chips, wafers and quick bites', 5),
  ('Toffees', 'toffees', 'Soft chewy toffees and candies', 6),
  ('Candies', 'candies', 'Fruit candies, lollipops and mints', 7),
  ('Grocery Items', 'grocery-items', 'Everyday grocery essentials', 8),
  ('Dairy Products', 'dairy-products', 'Fresh milk, paneer, butter and more', 9),
  ('Ice Cream', 'ice-cream', 'Creamy ice creams and frozen desserts', 10),
  ('Bakery Products', 'bakery-products', 'Freshly baked cakes, cookies and rusks', 11),
  ('Other Products', 'other-products', 'Everything else you need', 12)
on conflict (slug) do nothing;

insert into public.brands (name) values
  ('Cadbury'), ('Nestle'), ('Britannia'), ('Parle'), ('Haldiram''s'), ('Amul'), ('Kurkure'), ('Manoj Bakery'), ('Pepsi'), ('Lays')
on conflict (name) do nothing;

insert into public.products (name, slug, description, category_id, brand_id, mrp, selling_price, sku, weight, stock_quantity, low_stock_threshold, is_featured, is_active, rating_avg, rating_count)
select v.name, v.slug, v.description, c.id, b.id, v.mrp, v.price, v.sku, v.weight, v.stock, 5, v.featured, true, 0, 0
from (values
  ('Dairy Milk Silk 60g', 'dairy-milk-silk-60g', 'Smooth, creamy Cadbury Dairy Milk Silk chocolate bar.', 'chocolates', 'Cadbury', 95, 90, 'CH-001', '60 g', 40, true),
  ('5 Star 40g', '5-star-40g', 'Chewy caramel and nougat covered in milk chocolate.', 'chocolates', 'Cadbury', 20, 20, 'CH-002', '40 g', 60, false),
  ('KitKat 4 Finger', 'kitkat-4-finger', 'Crispy wafer fingers covered in milk chocolate.', 'chocolates', 'Nestle', 40, 38, 'CH-003', '37.3 g', 55, true),
  ('Parle-G Biscuits 800g', 'parle-g-biscuits-800g', 'India''s favourite glucose biscuit family pack.', 'biscuits', 'Parle', 95, 88, 'BI-001', '800 g', 30, false),
  ('Good Day Butter Cookies', 'good-day-butter-cookies', 'Buttery cookies loaded with crunchy cashew nuts.', 'biscuits', 'Britannia', 50, 45, 'BI-002', '100 g', 48, true),
  ('Aloo Bhujia 400g', 'aloo-bhujia-400g', 'Crispy and spicy potato bhujia.', 'namkeen', 'Haldiram''s', 110, 99, 'NM-001', '400 g', 25, false),
  ('Kurkure Masala Munch', 'kurkure-masala-munch', 'Crunchy masala-flavoured corn puffs.', 'snacks', 'Kurkure', 20, 20, 'SN-001', '75 g', 70, false),
  ('Lay''s Classic Salted', 'lays-classic-salted', 'Thin, crispy potato chips with a light sprinkle of salt.', 'snacks', 'Lays', 20, 20, 'SN-002', '52 g', 65, true),
  ('Amul Taaza Milk 1L', 'amul-taaza-milk-1l', 'Fresh toned milk, pasteurised for daily use.', 'dairy-products', 'Amul', 72, 68, 'DY-001', '1 L', 35, false),
  ('Amul Butter 500g', 'amul-butter-500g', 'Utterly butterly delicious pasteurised butter.', 'dairy-products', 'Amul', 285, 272, 'DY-002', '500 g', 22, true),
  ('Amul Vanilla Ice Cream 1L', 'amul-vanilla-ice-cream-1l', 'Rich and creamy vanilla ice cream tub.', 'ice-cream', 'Amul', 260, 240, 'IC-001', '1 L', 18, false),
  ('Pepsi 750ml', 'pepsi-750ml', 'Chilled carbonated cola beverage.', 'cold-drinks', 'Pepsi', 45, 42, 'CD-001', '750 ml', 40, false),
  ('Manoj Special Fruit Cake', 'manoj-special-fruit-cake', 'Soft, moist fruit cake baked fresh in our kitchen.', 'bakery-products', 'Manoj Bakery', 450, 399, 'BK-001', '500 g', 12, true),
  ('Mango Candy Jar 250g', 'mango-candy-jar-250g', 'Tangy and sweet mango flavoured fruit candies.', 'candies', null, 120, 99, 'CA-001', '250 g', 30, false),
  ('Caramel Toffee Pack', 'caramel-toffee-pack', 'Chewy caramel toffees — pack of 20.', 'toffees', null, 100, 90, 'TF-001', '20 pcs', 50, false),
  ('Basmati Rice 1kg', 'basmati-rice-1kg', 'Long-grain aged basmati rice.', 'grocery-items', null, 150, 135, 'GR-001', '1 kg', 25, false)
) as v(name, slug, description, category, brand, mrp, price, sku, weight, stock, featured)
left join public.categories c on c.slug = v.category
left join public.brands b on b.name::text = v.brand
on conflict (slug) do nothing;

-- NOTE: Store address, mobile and email are intentionally NOT seeded.
-- Fill them in via Admin > Store Settings with the store's real details.
-- Sample products above are placeholders; replace names, prices, stock and images from Admin.

-- Default welcome announcement (only inserted if the table is empty)
insert into public.announcements (title, message, type, is_active)
select 'Welcome to Manoj Confectionery Store', 'Order online, pay securely and collect from the store.', 'general', true
where not exists (select 1 from public.announcements);
