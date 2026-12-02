import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { requestOtp } from "@/lib/auth";
import { AppError } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const body = await req.json().catch(() => ({}));
    const phone = String(body?.phone ?? "").trim();
    const channel = body?.channel === "sms" ? "sms" : "whatsapp";
    if (!phone) throw new AppError("Enter a valid Pakistani mobile number.");
    const res = await requestOtp(phone, channel);
    return apiOk({
      phone: res.phone,
      channel: res.channel,
      devCode: res.devCode ?? null,
      message:
        res.channel === "whatsapp"
          ? "Verification code sent to your WhatsApp."
          : "Verification code sent via SMS.",
    });
  });
}
