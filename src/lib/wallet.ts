import { q, one, tx, Db, isPostgresAvailable } from "./db";
import { AppError } from "./state";
import { getSettings } from "./settings";
import { audit } from "./audit";
import { store } from "./store";

export type WalletTxKind = "topup" | "hire_fee" | "hire_refund" | "promo_credit" | "admin_adjustment";

export type WalletTx = {
  id: string;
  user_id: string;
  amount_pkr: number;
  kind: WalletTxKind;
  booking_id: string | null;
  note: string | null;
  created_at: Date;
};

export type WalletSummary = {
  balance_pkr: number;
  commission_rate_bps: number;
  transactions: WalletTx[];
};

/** Computes integer PKR platform fee from whole-rupee booking amount & basis-point rate (0 bps = Rs 0). */
export function calculateHireFeePkr(bookingAmountPkr: number, commissionRateBps: number): number {
  if (!commissionRateBps || commissionRateBps <= 0 || bookingAmountPkr <= 0) return 0;
  return Math.round((bookingAmountPkr * commissionRateBps) / 10_000);
}

/** Returns a provider's current credit balance and recent transactions. */
export async function getProviderWallet(userId: string): Promise<WalletSummary> {
  const s = await getSettings();
  if (!(await isPostgresAvailable())) {
    return {
      ...store.getProviderWallet(userId),
      commission_rate_bps: s.commissionRateBps,
    };
  }
  const w = await one<{ balance_pkr: number }>(
    "SELECT balance_pkr FROM provider_wallets WHERE user_id=$1",
    [userId],
  );
  const txs = await q<WalletTx>(
    `SELECT id, user_id, amount_pkr, kind, booking_id, note, created_at
     FROM wallet_transactions WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30`,
    [userId],
  );
  return {
    balance_pkr: w?.balance_pkr ?? 0,
    commission_rate_bps: s.commissionRateBps,
    transactions: txs,
  };
}

/** Credits a provider's prepaid balance (e.g. JazzCash/EasyPaisa top-up verified or promo credit). */
export async function creditProviderWallet(
  actorId: string | null,
  userId: string,
  amountPkr: number,
  kind: "topup" | "promo_credit" | "admin_adjustment" = "topup",
  note = "Wallet top-up credit",
): Promise<number> {
  if (!Number.isInteger(amountPkr) || amountPkr <= 0 || amountPkr > 500_000) {
    throw new AppError("Credit amount must be a whole rupee amount between Rs 1 and Rs 500,000.");
  }
  if (!(await isPostgresAvailable())) {
    return store.creditProviderWallet(actorId, userId, amountPkr, kind, note);
  }
  return tx(async (c) => {
    const row = await one<{ balance_pkr: number }>(
      `INSERT INTO provider_wallets (user_id, balance_pkr, updated_at)
       VALUES ($1, $2, now())
       ON CONFLICT (user_id) DO UPDATE SET balance_pkr = provider_wallets.balance_pkr + EXCLUDED.balance_pkr, updated_at = now()
       RETURNING balance_pkr`,
      [userId, amountPkr],
      c,
    );
    await q(
      `INSERT INTO wallet_transactions (user_id, amount_pkr, kind, note) VALUES ($1, $2, $3, $4)`,
      [userId, amountPkr, kind, note.slice(0, 240)],
      c,
    );
    await audit(actorId, `wallet.${kind}`, "user", userId, { amountPkr, note }, c);
    return row!.balance_pkr;
  });
}

/**
 * Deducts platform hire fee when a provider is awarded a booking (ONLY when commission_rate_bps > 0).
 * During Phase 1 (0% commission), returns 0 immediately without requiring any balance.
 */
export async function chargeHireFee(
  workerId: string,
  bookingId: string,
  bookingAmountPkr: number,
  db?: Db,
): Promise<number> {
  const s = await getSettings();
  const fee = calculateHireFeePkr(bookingAmountPkr, s.commissionRateBps);
  if (fee <= 0) return 0;

  if (!(await isPostgresAvailable())) {
    return store.chargeHireFee(workerId, bookingId, fee);
  }

  const row = await one<{ balance_pkr: number }>(
    "SELECT balance_pkr FROM provider_wallets WHERE user_id=$1 FOR UPDATE",
    [workerId],
    db,
  );
  const current = row?.balance_pkr ?? 0;
  if (current < fee) {
    throw new AppError(
      `This provider does not have enough platform credits (Rs ${fee} needed) to accept this booking right now.`,
      "bad_request",
    );
  }
  await q(
    "UPDATE provider_wallets SET balance_pkr = balance_pkr - $2, updated_at = now() WHERE user_id = $1",
    [workerId, fee],
    db,
  );
  await q(
    `INSERT INTO wallet_transactions (user_id, amount_pkr, kind, booking_id, note)
     VALUES ($1, $2, 'hire_fee', $3, $4)`,
    [workerId, -fee, bookingId, `Platform hire fee (${(s.commissionRateBps / 100).toFixed(1)}% of Rs ${bookingAmountPkr})`],
    db,
  );
  return fee;
}

/** Automatically refunds a previously charged hire fee if a booking is cancelled before work starts. */
export async function refundHireFeeIfCharged(
  workerId: string,
  bookingId: string,
  reason = "Booking cancelled before work started",
  db?: Db,
): Promise<number> {
  if (!(await isPostgresAvailable())) {
    return store.refundHireFeeIfCharged(workerId, bookingId, reason);
  }

  const charged = await one<{ amount_pkr: number }>(
    `SELECT amount_pkr FROM wallet_transactions WHERE user_id=$1 AND booking_id=$2 AND kind='hire_fee' LIMIT 1`,
    [workerId, bookingId],
    db,
  );
  if (!charged || charged.amount_pkr >= 0) return 0;

  const alreadyRefunded = await one(
    `SELECT 1 FROM wallet_transactions WHERE user_id=$1 AND booking_id=$2 AND kind='hire_refund' LIMIT 1`,
    [workerId, bookingId],
    db,
  );
  if (alreadyRefunded) return 0;

  const refundAmt = Math.abs(charged.amount_pkr);
  await q(
    `INSERT INTO provider_wallets (user_id, balance_pkr, updated_at)
     VALUES ($1, $2, now())
     ON CONFLICT (user_id) DO UPDATE SET balance_pkr = provider_wallets.balance_pkr + EXCLUDED.balance_pkr, updated_at = now()`,
    [workerId, refundAmt],
    db,
  );
  await q(
    `INSERT INTO wallet_transactions (user_id, amount_pkr, kind, booking_id, note)
     VALUES ($1, $2, 'hire_refund', $3, $4)`,
    [workerId, refundAmt, bookingId, reason.slice(0, 240)],
    db,
  );
  return refundAmt;
}
