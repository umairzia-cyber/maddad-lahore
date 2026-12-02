-- 0005_pakistan_general_categories.sql
-- Expands Madadgaar Lahore into a general Pakistan-centric local services & gigs marketplace
-- (adding Tailoring/Darzi, Moving & Shifting, Events & Catering, Car & Bike Services,
-- IT/Design/Digital Help, and General Help/Other) and rebalances sort_order so everyday
-- services appear alongside home maintenance instead of plumbing/electrical dominating.
-- Preserves all existing category IDs 1-10. Idempotent and non-destructive.

UPDATE service_categories sc
SET slug = sc.slug || '-legacy-' || sc.id::text
FROM (
  VALUES
    (1, 'plumbing'), (2, 'electrical'), (3, 'home-repairs'), (4, 'appliances'),
    (5, 'carpentry'), (6, 'painting'), (7, 'education'), (8, 'jobs-work'),
    (9, 'beauty-salon'), (10, 'home-care'), (11, 'tailoring'), (12, 'moving-delivery'),
    (13, 'events-catering'), (14, 'auto-mechanics'), (15, 'digital-tech'), (16, 'other-services')
) AS canon(id, slug)
WHERE sc.slug = canon.slug AND sc.id <> canon.id;

INSERT INTO service_categories (id, slug, name, name_ur, sort_order, active, typical_min_pkr, typical_max_pkr) VALUES
  (9,  'beauty-salon',    'Home Salon, Mehndi & Makeup',    'ہوم سیلون، مہندی و میک اپ',     1,  true, 1500,  8000),
  (10, 'home-care',       'Maids, Cleaning & Home Help',    'ملازمہ، صفائی و گھریلو مدد',    2,  true, 1500,  6000),
  (11, 'tailoring',       'Tailoring & Stitching (Darzi)',  'درزی و سلائی کڑھائی',           3,  true, 1200,  6000),
  (7,  'education',       'Tutoring & Home Tuition',        'ٹیوشن، قرآن و تعلیم',           4,  true, 5000, 20000),
  (12, 'moving-delivery', 'Moving, Shifting & Delivery',    'شفٹنگ، لوڈر و ڈلیوری',          5,  true, 2500, 15000),
  (13, 'events-catering', 'Events, Catering & Photography', 'ایونٹس، کیٹرنگ و فوٹوگرافی',    6,  true, 5000, 35000),
  (4,  'appliances',      'AC, Fridge & Appliances',        'اے سی، فریج و اپلائنسز',        7,  true, 1500,  6000),
  (1,  'plumbing',        'Plumbing',                       'پلمبنگ و سینیٹری',             8,  true, 1200,  4500),
  (2,  'electrical',      'Electrical',                     'الیکٹریکل و یو پی ایس',         9,  true, 1000,  4000),
  (5,  'carpentry',       'Carpentry & Furniture',          'کارپینٹری و فرنیچر',            10, true, 1800,  6500),
  (6,  'painting',        'Painting & Renovation',          'پینٹنگ و تزئین',                11, true, 3000, 18000),
  (3,  'home-repairs',    'Home Repairs & Handyman',        'گھریلو مرمت و ہینڈی مین',       12, true, 1500,  5000),
  (14, 'auto-mechanics',  'Car & Bike Services',            'کار واش و مکینک سروس',          13, true, 1000,  5000),
  (15, 'digital-tech',    'IT, Design & Digital Help',      'کمپیوٹر، ڈیزائن و آئی ٹی',      14, true, 1500, 15000),
  (8,  'jobs-work',       'Local Jobs, Staff & Gigs',       'مقامی ملازمتیں، ڈرائیور و گگز', 15, true, 2000, 15000),
  (16, 'other-services',  'General Help & Other',           'دیگر مقامی سروسز و مدد',        16, true, 1000,  5000)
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
