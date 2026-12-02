import { NextRequest } from "next/server";
import { apiHandler, apiOk } from "@/lib/api";
import { verifyOtpWithToken, getUserFromToken } from "@/lib/auth";
import { updateDisplayName, saveWorkerProfile } from "@/lib/account";
import { categoriesAndAreas } from "@/lib/jobs";
import { collectSignup } from "@/lib/supabase";
import { log } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  return apiHandler(async () => {
    const body = await req.json().catch(() => ({}));
    const phone = String(body?.phone ?? "").trim();
    const code = String(body?.code ?? "").trim();
    const name = String(body?.name ?? "").trim();
    const roleRaw = String(body?.role ?? "").trim();
    const areaName = String(body?.area ?? "").trim();

    const { user: verifiedUser, token } = await verifyOtpWithToken(phone, code, { setCookie: false });

    if (name.length >= 2) {
      try {
        await updateDisplayName(verifiedUser, name);
        if (roleRaw === "worker") {
          const { categories, areas } = await categoriesAndAreas();
          const validCatIds = new Set(categories.map((c) => c.id));
          const validAreaIds = new Set(areas.map((a) => a.id));

          const profileFd = new FormData();
          profileFd.set("displayName", name);
          profileFd.set("bio", String(body?.bio ?? "").trim());
          profileFd.set("experienceYears", String(Number(body?.experienceYears ?? 0) || 0));
          profileFd.set("acceptingBids", "on");
          profileFd.set("pauseMode", "active");

          const catIds = Array.isArray(body?.categoryIds)
            ? body.categoryIds.map(Number).filter((n: number) => Number.isInteger(n) && validCatIds.has(n))
            : [];
          if (catIds.length > 0) {
            for (const cid of new Set<number>(catIds)) profileFd.append("categoryIds", String(cid));
          } else {
            profileFd.append("categoryIds", String(categories[0]?.id ?? 9));
          }

          const areaIds = Array.isArray(body?.areaIds)
            ? body.areaIds.map(Number).filter((n: number) => Number.isInteger(n) && validAreaIds.has(n))
            : [];
          if (areaIds.length > 0) {
            for (const aid of new Set<number>(areaIds)) profileFd.append("areaIds", String(aid));
          } else {
            const matchedArea = areas.find(
              (a) => a.name.toLowerCase() === areaName.toLowerCase() || a.name.toLowerCase().includes(areaName.toLowerCase()),
            );
            profileFd.append("areaIds", String(matchedArea?.id ?? areas[0]?.id ?? 1));
          }

          await saveWorkerProfile(verifiedUser, profileFd);
        }
      } catch (err) {
        log.warn("mobile_verify_otp_profile_init_failed", { err });
      }

      try {
        await collectSignup({
          name,
          phone: verifiedUser.phone,
          role: roleRaw === "worker" ? "technician" : "customer",
          trade: Array.isArray(body?.categoryIds) ? body.categoryIds.join(",") : "",
          area: areaName || "Lahore",
        });
      } catch {
        // Non-blocking
      }
    }

    const freshUser = (await getUserFromToken(token)) ?? verifiedUser;
    return apiOk({ token, user: freshUser });
  });
}
