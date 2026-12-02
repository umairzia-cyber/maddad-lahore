import { apiHandler, apiOk } from "@/lib/api";
import { requireApiUser } from "@/lib/auth";
import { myBookings } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export async function GET() {
  return apiHandler(async () => {
    const user = await requireApiUser();
    const items = await myBookings(user);
    return apiOk({ items });
  });
}
