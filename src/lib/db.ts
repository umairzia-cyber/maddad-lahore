import { Pool, PoolClient, QueryResultRow } from "pg";

const g = globalThis as unknown as {
  __kaamPool?: Pool;
  __pgChecked?: boolean;
  __pgAvailable?: boolean;
  __pgLastChecked?: number;
  __referenceDataDone?: boolean;
};

function createPool(): Pool {
  const url = process.env.DATABASE_URL || "postgres://kaam:kaam_local_dev_only@127.0.0.1:5432/kaam";
  const isSupabase =
    url.includes("supabase.co") ||
    url.includes("supabase.com") ||
    process.env.DATABASE_SSL === "true";

  return new Pool({
    connectionString: url,
    // Serverless-friendly pool size: prevents connection exhaustion on Supabase
    max: 3,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 5000,
    ssl: isSupabase ? { rejectUnauthorized: false } : undefined,
  });
}

export function pool(): Pool {
  return (g.__kaamPool ??= createPool());
}

export type Db = Pool | PoolClient;

let availabilityPromise: Promise<boolean> | null = null;

/**
 * Checks whether PostgreSQL is reachable.
 * Caches positive results; re-tries failed connections after 5 seconds
 * so transient network blips do not permanently lock out an instance.
 */
export async function isPostgresAvailable(): Promise<boolean> {
  const now = Date.now();
  if (g.__pgAvailable) return true;
  if (g.__pgChecked && g.__pgLastChecked && now - g.__pgLastChecked < 5000) {
    return false;
  }
  if (availabilityPromise) return availabilityPromise;

  availabilityPromise = (async () => {
    try {
      const client = await pool().connect();
      await client.query("SELECT 1");
      client.release();
      g.__pgAvailable = true;
      g.__pgChecked = true;
      g.__pgLastChecked = Date.now();
      await ensureReferenceData();
      return true;
    } catch {
      g.__pgAvailable = false;
      g.__pgChecked = true;
      g.__pgLastChecked = Date.now();
      if (process.env.NODE_ENV === "production" && process.env.REQUIRE_POSTGRES === "true") {
        throw new Error("Database temporarily unavailable (REQUIRE_POSTGRES=true).");
      }
      return false;
    } finally {
      availabilityPromise = null;
    }
  })();

  return availabilityPromise;
}

const LAHORE_AREAS: [string, string, number, number][] = [
  ["Gulberg", "گلبرگ", 31.512, 74.344], ["DHA Phase 5", "ڈی ایچ اے فیز 5", 31.477, 74.4],
  ["DHA Phase 6", "ڈی ایچ اے فیز 6", 31.465, 74.43], ["Johar Town", "جوہر ٹاؤن", 31.4697, 74.2728],
  ["Model Town", "ماڈل ٹاؤن", 31.4826, 74.3239], ["Bahria Town", "بحریہ ٹاؤن", 31.3653, 74.186],
  ["Wapda Town", "واپڈا ٹاؤن", 31.4417, 74.2658], ["Faisal Town", "فیصل ٹاؤن", 31.485, 74.3],
  ["Garden Town", "گارڈن ٹاؤن", 31.498, 74.33], ["Lahore Cantt", "لاہور کینٹ", 31.529, 74.39],
  ["Allama Iqbal Town", "علامہ اقبال ٹاؤن", 31.505, 74.29], ["Samanabad", "سمن آباد", 31.54, 74.3],
  ["Shadman", "شادمان", 31.538, 74.332], ["Township", "ٹاؤن شپ", 31.435, 74.3],
  ["Valencia Town", "ویلنشیا ٹاؤن", 31.432, 74.256], ["Askari 10", "عسکری 10", 31.493, 74.402],
  ["Muslim Town", "مسلم ٹاؤن", 31.524, 74.328], ["Sabzazar", "سبزہ زار", 31.5, 74.268],
  ["Walled City", "اندرون شہر", 31.5826, 74.3294], ["Cavalry Ground", "کیولری گراؤنڈ", 31.51, 74.38],
];

export async function ensureReferenceData(): Promise<void> {
  if (g.__referenceDataDone) return;
  try {
    // Fast-path: if migrations & seed already ran (16 categories + 20 areas), skip all 45 bootstrap DDL queries!
    const existing = await one<{ c: number; a: number }>(
      `SELECT (SELECT count(*)::int FROM service_categories) AS c, (SELECT count(*)::int FROM service_areas) AS a`,
    ).catch(() => null);
    if (existing && existing.c >= 16 && existing.a >= 20) {
      g.__referenceDataDone = true;
      return;
    }

    const cityRow = await one<{ id: number }>(
      `INSERT INTO cities (slug, name, active) VALUES ('lahore','Lahore',true)
       ON CONFLICT (slug) DO UPDATE SET active=true RETURNING id`
    );
    if (!cityRow) return;

    await q(`UPDATE service_categories sc
      SET slug = sc.slug || '-legacy-' || sc.id::text
      FROM (VALUES
        (1, 'plumbing'),(2, 'electrical'),(3, 'home-repairs'),(4, 'appliances'),(5, 'carpentry'),
        (6, 'painting'),(7, 'education'),(8, 'jobs-work'),(9, 'beauty-salon'),(10, 'home-care'),
        (11, 'tailoring'),(12, 'moving-delivery'),(13, 'events-catering'),(14, 'auto-mechanics'),
        (15, 'digital-tech'),(16, 'other-services')
      ) AS canon(id, slug)
      WHERE sc.slug = canon.slug AND sc.id <> canon.id`);

    await q(`INSERT INTO service_categories (id, slug, name, name_ur, sort_order, active, typical_min_pkr, typical_max_pkr) VALUES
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
        slug=EXCLUDED.slug,
        name=EXCLUDED.name,
        name_ur=EXCLUDED.name_ur,
        sort_order=EXCLUDED.sort_order,
        active=true,
        typical_min_pkr=EXCLUDED.typical_min_pkr,
        typical_max_pkr=EXCLUDED.typical_max_pkr`);

    await q(`SELECT setval(pg_get_serial_sequence('service_categories', 'id'), COALESCE((SELECT MAX(id) FROM service_categories), 1), true)`);

    let areaId = 1;
    for (const [name, ur, lat, lng] of LAHORE_AREAS) {
      await q(
        `INSERT INTO service_areas (id, city_id, name, name_ur, centroid) VALUES ($1,$2,$3,$4, ST_SetSRID(ST_MakePoint($6,$5),4326)::geography)
         ON CONFLICT (city_id, name) DO NOTHING`,
        [areaId++, cityRow.id, name, ur, lat, lng]
      );
    }

    await q(`SELECT setval(pg_get_serial_sequence('service_areas', 'id'), COALESCE((SELECT MAX(id) FROM service_areas), 1), true)`);

    // Ensure generalized marketplace columns & inquiries table exist
    await q(`DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'listing_type') THEN
        CREATE TYPE listing_type AS ENUM ('item_sale', 'service_request', 'service_offer', 'job_opportunity');
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'pricing_model') THEN
        CREATE TYPE pricing_model AS ENUM ('fixed', 'negotiable', 'budget_range', 'quote_requested', 'contact_for_price');
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'inquiry_type') THEN
        CREATE TYPE inquiry_type AS ENUM ('question', 'offer', 'quote');
      END IF;
    END $$;`);

    await q(`ALTER TABLE jobs 
      ADD COLUMN IF NOT EXISTS listing_type listing_type NOT NULL DEFAULT 'service_request',
      ADD COLUMN IF NOT EXISTS pricing_model pricing_model NOT NULL DEFAULT 'budget_range',
      ADD COLUMN IF NOT EXISTS price integer,
      ADD COLUMN IF NOT EXISTS item_condition text`);

    await q(`CREATE TABLE IF NOT EXISTS listing_inquiries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      listing_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      sender_id UUID REFERENCES users(id),
      sender_phone TEXT,
      inquiry_type inquiry_type NOT NULL DEFAULT 'question',
      offer_amount INTEGER,
      message TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);

    // Ensure backwards compatibility for sender_phone, nullable sender_id, and 1:1 thread_worker_id
    await q(`ALTER TABLE listing_inquiries ADD COLUMN IF NOT EXISTS sender_phone TEXT`);
    await q(`ALTER TABLE listing_inquiries ALTER COLUMN sender_id DROP NOT NULL`);
    await q(`ALTER TABLE listing_inquiries ADD COLUMN IF NOT EXISTS thread_worker_id UUID REFERENCES users(id)`);
    await q(`ALTER TABLE listing_inquiries ADD COLUMN IF NOT EXISTS read_at TIMESTAMPTZ`);
    await q(`CREATE INDEX IF NOT EXISTS idx_listing_inquiries_thread ON listing_inquiries (listing_id, thread_worker_id, created_at ASC)`);

    // 0004 scale & UX upgrades (idempotent)
    await q(`CREATE INDEX IF NOT EXISTS worker_categories_category_idx ON worker_categories (category_id, user_id)`);
    await q(`CREATE INDEX IF NOT EXISTS notifications_user_unread_idx ON notifications (user_id, created_at DESC) WHERE read_at IS NULL`);
    await q(`CREATE INDEX IF NOT EXISTS bookings_status_selected_idx ON bookings (status, selected_at DESC)`);
    await q(`CREATE INDEX IF NOT EXISTS jobs_search_gin_idx ON jobs USING GIN (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(description,'')))`);
    await q(`ALTER TABLE service_categories ADD COLUMN IF NOT EXISTS typical_min_pkr INTEGER, ADD COLUMN IF NOT EXISTS typical_max_pkr INTEGER`);
    await q(`UPDATE service_categories sc SET typical_min_pkr = v.min_pkr, typical_max_pkr = v.max_pkr
      FROM (VALUES
        (1,1200,4500),(2,1000,4000),(3,1500,5000),(4,1500,6000),(5,1800,6500),
        (6,3000,18000),(7,5000,20000),(8,2000,10000),(9,1500,6000),(10,1500,5000)
      ) AS v(id, min_pkr, max_pkr)
      WHERE sc.id = v.id AND (sc.typical_min_pkr IS NULL OR sc.typical_max_pkr IS NULL)`);
    await q(`ALTER TABLE cities ADD COLUMN IF NOT EXISTS min_lat DOUBLE PRECISION, ADD COLUMN IF NOT EXISTS max_lat DOUBLE PRECISION, ADD COLUMN IF NOT EXISTS min_lng DOUBLE PRECISION, ADD COLUMN IF NOT EXISTS max_lng DOUBLE PRECISION`);
    await q(`UPDATE cities SET min_lat = 31.2, max_lat = 31.75, min_lng = 74.1, max_lng = 74.65 WHERE slug='lahore' AND min_lat IS NULL`);

    // 0006 Marketplace v2 upgrades (idempotent)
    await q(`ALTER TABLE worker_profiles
      ADD COLUMN IF NOT EXISTS paused_until TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS avatar_storage_key TEXT,
      ADD COLUMN IF NOT EXISTS avatar_mime_type TEXT,
      ADD COLUMN IF NOT EXISTS hide_avatar_publicly BOOLEAN NOT NULL DEFAULT false`);
    await q(`ALTER TABLE worker_profiles ALTER COLUMN accepting_bids SET DEFAULT true`);
    await q(`ALTER TABLE jobs ALTER COLUMN match_radius_km SET DEFAULT 6`);
    await q(`INSERT INTO app_settings (key, value) VALUES
      ('commission_rate_bps', '0'),
      ('expand_urgent_minutes', '20')
      ON CONFLICT (key) DO NOTHING`);
    await q(`CREATE TABLE IF NOT EXISTS provider_wallets (
      user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      balance_pkr INTEGER NOT NULL DEFAULT 0 CHECK (balance_pkr >= 0),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    await q(`CREATE TABLE IF NOT EXISTS wallet_transactions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount_pkr INTEGER NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('topup','hire_fee','hire_refund','promo_credit','admin_adjustment')),
      booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
      note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    await q(`CREATE INDEX IF NOT EXISTS wallet_transactions_user_idx ON wallet_transactions (user_id, created_at DESC)`);

    // 0007 Mobile push notification tokens (idempotent)
    await q(`CREATE TABLE IF NOT EXISTS device_push_tokens (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expo_push_token TEXT NOT NULL UNIQUE,
      platform TEXT NOT NULL CHECK (platform IN ('android', 'ios')),
      device_name TEXT,
      active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`);
    await q(`CREATE INDEX IF NOT EXISTS device_push_tokens_user_active_idx ON device_push_tokens (user_id, last_seen_at DESC) WHERE active = true`);

    g.__referenceDataDone = true;
  } catch (err) {
    console.error("ensureReferenceData notice:", err);
  }
}

/** Parameterised queries only. Never interpolate user input into SQL text. */
export async function q<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
  db: Db = pool(),
): Promise<T[]> {
  const r = await db.query<T>(text, params);
  return r.rows;
}

export async function one<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
  db: Db = pool(),
): Promise<T | null> {
  return (await q<T>(text, params, db))[0] ?? null;
}

export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("BEGIN");
    const out = await fn(c);
    await c.query("COMMIT");
    return out;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    c.release();
  }
}
