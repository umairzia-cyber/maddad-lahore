-- 0008_unify_category_names.sql
-- Unifies all 16 Lahore marketplace categories to concise, flagship canonical names
-- and balanced everyday sort_order (1-16) shared 1:1 across Postgres, Web, and Mobile.
-- Preserves all existing category IDs 1-16. Idempotent and non-destructive.

INSERT INTO service_categories (id, slug, name, name_ur, sort_order, active, typical_min_pkr, typical_max_pkr) VALUES
  (9,  'beauty-salon',    'Salon & Mehndi',    'سیلون و مہندی',        1,  true, 1500,  8000),
  (10, 'home-care',       'Maids & Cleaning',  'ملازمہ و صفائی',       2,  true, 1500,  6000),
  (11, 'tailoring',       'Darzi & Stitching', 'درزی و سلائی',         3,  true, 1200,  6000),
  (7,  'education',       'Home Tuition',      'ہوم و قرآن ٹیوشن',     4,  true, 5000, 20000),
  (12, 'moving-delivery', 'Shifting & Loader', 'شفٹنگ و لوڈر',         5,  true, 2500, 15000),
  (13, 'events-catering', 'Events & Catering', 'ایونٹس و کیٹرنگ',      6,  true, 5000, 35000),
  (4,  'appliances',      'AC & Appliances',   'اے سی و اپلائنسز',      7,  true, 1500,  6000),
  (1,  'plumbing',        'Plumbing',          'پلمبنگ و سینیٹری',     8,  true, 1200,  4500),
  (2,  'electrical',      'Electrical',        'الیکٹریکل و یو پی ایس', 9,  true, 1000,  4000),
  (5,  'carpentry',       'Carpentry',         'کارپینٹری و فرنیچر',    10, true, 1800,  6500),
  (6,  'painting',        'Painting & Decor',  'پینٹنگ و تزئین',        11, true, 3000, 18000),
  (3,  'home-repairs',    'Home Repairs',      'گھریلو مرمت',          12, true, 1500,  5000),
  (14, 'auto-mechanics',  'Car & Bike',        'کار و بائیک سروس',     13, true, 1000,  5000),
  (15, 'digital-tech',    'IT & Digital',      'آئی ٹی و ڈیزائن',      14, true, 1500, 15000),
  (8,  'jobs-work',       'Local Gigs',        'مقامی گگز و سٹاف',     15, true, 2000, 15000),
  (16, 'other-services',  'General Help',      'دیگر مقامی مدد',       16, true, 1000,  5000)
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  name = EXCLUDED.name,
  name_ur = EXCLUDED.name_ur,
  sort_order = EXCLUDED.sort_order,
  active = true,
  typical_min_pkr = EXCLUDED.typical_min_pkr,
  typical_max_pkr = EXCLUDED.typical_max_pkr;

SELECT setval(
  pg_get_serial_sequence('service_categories', 'id'),
  COALESCE((SELECT MAX(id) FROM service_categories), 1),
  true
);
