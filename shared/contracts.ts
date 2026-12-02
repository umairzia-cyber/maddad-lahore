export type AccountStatus = "active" | "suspended" | "banned";
export type ListingType = "service_request" | "service_offer" | "job_opportunity" | "item_sale";
export type PricingModel = "fixed" | "negotiable" | "budget_range" | "quote_requested" | "contact_for_price";
export type PauseMode = "active" | "24h" | "72h" | "indefinite";

export interface ApiUser {
  id: string;
  phone: string;
  display_name: string | null;
  is_customer: boolean;
  is_worker: boolean;
  is_admin: boolean;
  account_status: AccountStatus;
  status_reason: string | null;
  suspended_until: string | null;
}

export interface ApiCategory {
  id: number;
  slug: string;
  name: string;
  name_ur?: string;
  typical_min_pkr?: number | null;
  typical_max_pkr?: number | null;
}

export interface ApiArea {
  id: number;
  name: string;
  name_ur?: string;
  lat?: number;
  lng?: number;
}

export interface ApiDemoAccount {
  phone: string;
  name: string;
  role: string;
  blurb: string;
}

export interface BootstrapResponse {
  user: ApiUser | null;
  unreadNotifications: number;
  categories: ApiCategory[];
  areas: ApiArea[];
  features: {
    photoUploadsEnabled: boolean;
    identityUploadsEnabled: boolean;
    demoAccountsEnabled: boolean;
  };
  settings: {
    matchRadiusKm: number;
    commissionRateBps: number;
    identityPolicy: string;
  };
  demoAccounts: ApiDemoAccount[];
}

export interface ApiJob {
  id: string;
  title: string;
  description: string;
  category: string;
  area: string;
  status: string;
  budget_min: number | null;
  budget_max: number | null;
  asap: boolean;
  preferred_at: string | null;
  created_at: string;
  expires_at: string;
  bid_count: number;
  min_bid?: number | null;
  max_bid?: number | null;
  market_lowest_bid?: number | null;
  approx_distance_km?: number | null;
  my_bid_status?: string | null;
  is_demo?: boolean;
  listing_type?: ListingType | string | null;
  pricing_model?: PricingModel | string | null;
  price?: number | null;
}

export interface ApiBidCard {
  id: string;
  worker_id: string;
  amount: number;
  timing_text: string;
  message: string;
  inclusions: string;
  exclusions: string;
  status: string;
  created_at: string;
  updated_at: string;
  worker_name: string | null;
  bio: string;
  experience_years: number | null;
  identity_status: string;
  has_avatar?: boolean;
  hide_avatar_publicly?: boolean;
  categories: string[];
  rep?: {
    rating_count: number;
    rating_avg: number | null;
    completed_as_worker: number;
  };
}

export interface ApiBooking {
  id: string;
  job_id: string;
  customer_id: string;
  worker_id: string;
  status: string;
  amount: number;
  selected_at: string;
  started_at: string | null;
  completion_requested_at: string | null;
  completed_at: string | null;
  title: string;
  customer_name: string | null;
  worker_name: string | null;
  customer_phone?: string | null;
  worker_phone?: string | null;
  completion_code_attempts: number;
}

export interface ApiPrivateDetails {
  address_text: string;
  contact_note: string | null;
  customer_phone: string;
  customer_name: string | null;
  worker_phone: string;
  worker_name: string | null;
  lat: number | null;
  lng: number | null;
}

export interface JobDetailResponse {
  job: ApiJob;
  photoIds: string[];
  role: "customer" | "selected_worker" | "eligible_worker" | "viewer";
  booking: ApiBooking | null;
  completionCode: string | null;
  privateDetails: ApiPrivateDetails | null;
  bids: ApiBidCard[];
  workerExistingBid: {
    id: string;
    amount: number;
    timing_text: string;
    message: string;
    inclusions: string;
    exclusions: string;
    status: string;
  } | null;
  reviewState: { mine: boolean; theirs: boolean } | null;
  unreadChatCounts: Record<string, number>;
}

export interface ApiChatMessage {
  id: string;
  job_id: string;
  sender_id: string;
  sender_role: "customer" | "worker";
  sender_name: string;
  message: string;
  created_at: string;
}

export interface ApiWorkerProfile {
  bio: string;
  experience_years: number;
  accepting_bids: boolean;
  paused_until: string | null;
  hide_avatar_publicly: boolean;
  has_avatar: boolean;
  identity_status: string;
  categories: number[];
  areas: number[];
}

export interface ApiPublicProviderProfile {
  user_id: string;
  display_name: string;
  bio: string;
  experience_years: number | null;
  identity_status: string;
  categories: string[];
  areas: string[];
  has_public_avatar: boolean;
  hide_avatar_publicly: boolean;
  photo_ids: string[];
  rep: {
    rating_count: number;
    rating_avg: number | null;
    completed_as_worker: number;
  };
  reviews: Array<{
    id: string;
    stars: number;
    comment: string | null;
    created_at: string;
    reviewer_name: string | null;
  }>;
  member_since: string;
}

export interface ApiWalletSummary {
  balance_pkr: number;
  commission_rate_bps: number;
  transactions: Array<{
    id: string;
    user_id: string;
    amount_pkr: number;
    kind: string;
    booking_id: string | null;
    note: string | null;
    created_at: string;
  }>;
}

export interface ApiNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  ref_type: string | null;
  ref_id: string | null;
  read_at: string | null;
  created_at: string;
}

export interface ApiWorkerBid {
  id: string;
  job_id: string;
  title: string;
  amount: number;
  status: string;
  job_status: string;
  updated_at: string;
}
