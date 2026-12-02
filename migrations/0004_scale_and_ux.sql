-- 0004_scale_and_ux.sql
-- Adds performance indexes for worker matching, unread notifications, booking ops, and
-- full-text job search; adds Lahore labour benchmark ranges to service_categories;
-- adds city bounding-box metadata for multi-city readiness; and adds chat read receipts.
-- Idempotent and non-destructive.

-- 1. Performance indexes for high-frequency queries
CREATE INDEX IF NOT EXISTS worker_categories_category_idx
  ON worker_categories (category_id, user_id);

CREATE INDEX IF NOT EXISTS notifications_user_unread_idx
  ON notifications (user_id, created_at DESC)
  WHERE read_at IS NULL;

CREATE INDEX IF NOT EXISTS bookings_status_selected_idx
  ON bookings (status, selected_at DESC);

CREATE INDEX IF NOT EXISTS jobs_search_gin_idx
  ON jobs USING GIN (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(description, '')));

-- 2. Typical Lahore labour benchmark ranges (reference only — workers still quote freely)
ALTER TABLE service_categories
  ADD COLUMN IF NOT EXISTS typical_min_pkr INTEGER,
  ADD COLUMN IF NOT EXISTS typical_max_pkr INTEGER;

UPDATE service_categories sc
SET
  typical_min_pkr = v.min_pkr,
  typical_max_pkr = v.max_pkr
FROM (
  VALUES
    (1, 1200, 4500),  -- Plumbing
    (2, 1000, 4000),  -- Electrical
    (3, 1500, 5000),  -- Home Repairs & Maintenance
    (4, 1500, 6000),  -- AC & Appliance Repair
    (5, 1800, 6500),  -- Carpentry & Woodwork
    (6, 3000, 18000), -- Painting & Renovation
    (7, 5000, 20000), -- Tutoring & Lessons (monthly typical)
    (8, 2000, 10000), -- Skilled Jobs & Gigs
    (9, 1500, 6000),  -- Home Salon & Beauty
    (10, 1500, 5000)  -- Maids & Home Care
) AS v(id, min_pkr, max_pkr)
WHERE sc.id = v.id;

-- 3. Multi-city readiness: bounding box columns on cities
ALTER TABLE cities
  ADD COLUMN IF NOT EXISTS min_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS max_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS min_lng DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS max_lng DOUBLE PRECISION;

UPDATE cities
SET min_lat = 31.2, max_lat = 31.75, min_lng = 74.1, max_lng = 74.65
WHERE slug = 'lahore' AND min_lat IS NULL;

-- 4. Optional read timestamp on private inquiry / chat threads
ALTER TABLE listing_inquiries
  ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_listing_inquiries_unread
  ON listing_inquiries (listing_id, thread_worker_id)
  WHERE read_at IS NULL;
