import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requireApiAdmin } from "@/lib/auth";
import {
  addReportNote,
  adminExpandJob,
  closeAppeal,
  decideIdentity,
  identityQueue,
  lowBidJobs,
  moderate,
  moderationHistory,
  openAppeals,
  reportQueue,
  updateSettings,
} from "@/lib/admin";
import { getSettings } from "@/lib/settings";
import { creditProviderWallet } from "@/lib/wallet";
import { AppError } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    await requireApiAdmin();
    const [reports, appeals, identity, lowBids, settings, history] = await Promise.all([
      reportQueue("open"),
      openAppeals(),
      identityQueue(),
      lowBidJobs(),
      getSettings(),
      moderationHistory(),
    ]);
    return apiOk({ reports, appeals, identity, lowBids, settings, history });
  });
}

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const admin = await requireApiAdmin();
    const body = await req.json().catch(() => ({}));
    const op = String(body?.op ?? "");

    switch (op) {
      case "moderate": {
        const fd = new FormData();
        for (const k of ["action", "targetType", "targetId", "reportId", "reason", "days"]) {
          if (body?.[k] != null) fd.set(k, String(body[k]));
        }
        await moderate(admin, fd);
        return apiOk({ ok: true, message: "Moderation action recorded." });
      }
      case "report_note": {
        await addReportNote(admin, String(body?.reportId ?? ""), String(body?.note ?? ""));
        return apiOk({ ok: true, message: "Note added." });
      }
      case "close_appeal": {
        await closeAppeal(admin, String(body?.id ?? ""));
        return apiOk({ ok: true, message: "Appeal closed." });
      }
      case "reinstate_appeal": {
        const fd = new FormData();
        fd.set("action", "reinstate");
        fd.set("targetType", "user");
        fd.set("targetId", String(body?.userId ?? ""));
        fd.set("reason", String(body?.reason ?? "Reinstated following appeal review."));
        await moderate(admin, fd);
        await closeAppeal(admin, String(body?.id ?? ""));
        return apiOk({ ok: true, message: "User reinstated and appeal closed." });
      }
      case "identity_decision": {
        const decision = String(body?.decision ?? "");
        if (!["verified", "rejected", "needs_resubmission"].includes(decision)) {
          throw new AppError("Invalid identity decision.");
        }
        await decideIdentity(admin, String(body?.userId ?? ""), decision as "verified", String(body?.reason ?? ""));
        return apiOk({ ok: true, message: "Identity decision recorded." });
      }
      case "update_settings": {
        const fd = new FormData();
        for (const k of [
          "identity_policy",
          "match_radius_km",
          "job_expiry_days",
          "min_bids_target",
          "expand_after_hours",
          "expand_urgent_minutes",
          "commission_rate_bps",
        ]) {
          if (body?.[k] != null) fd.set(k, String(body[k]));
        }
        await updateSettings(admin, fd);
        return apiOk({ ok: true, message: "Settings updated." });
      }
      case "expand_job": {
        await adminExpandJob(admin, String(body?.jobId ?? ""));
        return apiOk({ ok: true, message: "Radius widened and nearby providers alerted." });
      }
      case "credit_wallet": {
        const kind = ["topup", "promo_credit", "admin_adjustment"].includes(String(body?.kind))
          ? (body.kind as "topup" | "promo_credit" | "admin_adjustment")
          : "promo_credit";
        const newBal = await creditProviderWallet(
          admin.id,
          String(body?.userId ?? ""),
          Number(body?.amountPkr),
          kind,
          String(body?.note ?? "Admin credit"),
        );
        return apiOk({ ok: true, balance_pkr: newBal, message: `Wallet credited! New balance: Rs ${newBal}` });
      }
      default:
        throw new AppError("Unknown admin operation.");
    }
  });
}
