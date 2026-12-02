-- 0003_align_service_categories.sql
-- Aligns PostgreSQL service_categories taxonomy (IDs 1..10) with the application store
-- and smart category detector without risking unique-slug collisions on existing rows,
-- synchronizes serial sequences, and adds per-bidder thread isolation to listing_inquiries.
-- Idempotent and non-destructive.

-- 1. Move any colliding canonical slugs residing at a non-canonical ID out of the way first
UPDATE service_categories sc
SET slug = sc.slug || '-legacy-' || sc.id::text
FROM (
  VALUES
    (1, 'plumbing'),
    (2, 'electrical'),
    (3, 'home-repairs'),
    (4, 'appliances'),
    (5, 'carpentry'),
    (6, 'painting'),
    (7, 'education'),
    (8, 'jobs-work'),
    (9, 'beauty-salon'),
    (10, 'home-care')
) AS canon(id, slug)
WHERE sc.slug = canon.slug AND sc.id <> canon.id;

-- 2. Upsert the 10 canonical categories cleanly
INSERT INTO service_categories (id, slug, name, name_ur, sort_order, active)
VALUES
  (1, 'plumbing', 'Plumbing', 'پلمبنگ', 1, true),
  (2, 'electrical', 'Electrical', 'الیکٹریکل', 2, true),
  (3, 'home-repairs', 'Home Repairs & Maintenance', 'گھریلو مرمت و سروسز', 3, true),
  (4, 'appliances', 'AC & Appliance Repair', 'اے سی اور گھریلو اپلائنسز مرمت', 4, true),
  (5, 'carpentry', 'Carpentry & Woodwork', 'کارپینٹری اور لکڑی کا کام', 5, true),
  (6, 'painting', 'Painting & Renovation', 'پینٹنگ اور تزئین و آرائش', 6, true),
  (7, 'education', 'Tutoring & Lessons', 'ٹیوشن اور تعلیم', 7, true),
  (8, 'jobs-work', 'Skilled Jobs & Gigs', 'مقامی ملازمتیں اور ہنر مند کام', 8, true),
  (9, 'beauty-salon', 'Home Salon & Beauty', 'بیوٹی پارلر و ہوم سیلون', 9, true),
  (10, 'home-care', 'Maids & Home Care', 'ملازمہ و گھریلو صفائی', 10, true)
ON CONFLICT (id) DO UPDATE
SET
  slug = EXCLUDED.slug,
  name = EXCLUDED.name,
  name_ur = EXCLUDED.name_ur,
  sort_order = EXCLUDED.sort_order,
  active = true;

-- 3. Keep sequences ahead of explicitly inserted IDs
SELECT setval(
  pg_get_serial_sequence('service_categories', 'id'),
  COALESCE((SELECT MAX(id) FROM service_categories), 1),
  true
);

SELECT setval(
  pg_get_serial_sequence('service_areas', 'id'),
  COALESCE((SELECT MAX(id) FROM service_areas), 1),
  true
);

-- 4. Ensure listing_inquiries supports optional guest phone inquiries AND per-bidder 1:1 thread isolation
ALTER TABLE listing_inquiries ADD COLUMN IF NOT EXISTS sender_phone TEXT;
ALTER TABLE listing_inquiries ALTER COLUMN sender_id DROP NOT NULL;
ALTER TABLE listing_inquiries ADD COLUMN IF NOT EXISTS thread_worker_id UUID REFERENCES users(id);
CREATE INDEX IF NOT EXISTS idx_listing_inquiries_thread
  ON listing_inquiries (listing_id, thread_worker_id, created_at ASC);
