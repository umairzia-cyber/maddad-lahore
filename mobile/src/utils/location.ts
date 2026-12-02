import * as Location from "expo-location";
import { LAHORE_BBOX, type ApiArea } from "@shared";

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Privacy-safe approximate distance matching backend roundApproxDistanceKm:
 * floors at 2 km ("Within 2 km") and rounds to whole km above 2 km.
 */
export function approxDistanceFromCoords(
  userLat: number | null | undefined,
  userLng: number | null | undefined,
  targetLat: number | null | undefined,
  targetLng: number | null | undefined,
): number | null {
  if (
    typeof userLat !== "number" ||
    typeof userLng !== "number" ||
    typeof targetLat !== "number" ||
    typeof targetLng !== "number"
  ) {
    return null;
  }
  const raw = haversineKm(userLat, userLng, targetLat, targetLng);
  if (!isFinite(raw)) return null;
  if (raw <= 2) return 2;
  return Math.round(raw);
}

export type DetectLocationResult =
  | {
      ok: true;
      area: ApiArea;
      lat: number;
      lng: number;
      distanceToAreaCenterKm: number;
      placeLabel: string | null;
    }
  | {
      ok: false;
      outsideLahore?: boolean;
      outsideCity?: string | null;
      lat?: number;
      lng?: number;
      error: string;
    };

export async function detectNearestLahoreArea(
  areas: ApiArea[],
  opts: { silent?: boolean } = {},
): Promise<DetectLocationResult> {
  try {
    const existing = await Location.getForegroundPermissionsAsync();
    let status = existing.status;
    if (status !== "granted") {
      if (opts.silent) {
        return { ok: false, error: "Location permission not granted yet." };
      }
      const req = await Location.requestForegroundPermissionsAsync();
      status = req.status;
    }
    if (status !== "granted") {
      return { ok: false, error: "Location permission declined — select your Lahore area manually." };
    }

    // Try cached position first for snappy UX, then refresh with a balanced GPS fix
    let pos = await Location.getLastKnownPositionAsync({ maxAge: 120_000 }).catch(() => null);
    if (!pos) {
      pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    }

    const la = pos.coords.latitude;
    const ln = pos.coords.longitude;

    let placeLabel: string | null = null;
    try {
      const geo = await Location.reverseGeocodeAsync({ latitude: la, longitude: ln });
      const first = geo?.[0];
      if (first) {
        placeLabel = first.district || first.subregion || first.city || first.name || null;
      }
    } catch {
      // Reverse geocoding is optional; area centroid matching works offline
    }

    if (
      la < LAHORE_BBOX.minLat ||
      la > LAHORE_BBOX.maxLat ||
      ln < LAHORE_BBOX.minLng ||
      ln > LAHORE_BBOX.maxLng
    ) {
      return {
        ok: false,
        outsideLahore: true,
        outsideCity: placeLabel,
        lat: la,
        lng: ln,
        error: placeLabel
          ? `Detected GPS in ${placeLabel} (outside Lahore pilot). Pick a Lahore area manually.`
          : "Your GPS pin appears outside Lahore. Please pick your Lahore area manually.",
      };
    }

    let best: ApiArea | null = null;
    let bestDist = Infinity;
    for (const a of areas) {
      if (typeof a.lat !== "number" || typeof a.lng !== "number") continue;
      const d = haversineKm(la, ln, a.lat, a.lng);
      if (d < bestDist) {
        bestDist = d;
        best = a;
      }
    }
    if (!best) return { ok: false, error: "Could not match a Lahore area." };
    return {
      ok: true,
      area: best,
      lat: la,
      lng: ln,
      distanceToAreaCenterKm: Math.round(bestDist * 10) / 10,
      placeLabel,
    };
  } catch {
    return { ok: false, error: "Could not read GPS location. Select your area from the list." };
  }
}

export async function detectNearestThreeAreaIds(areas: ApiArea[]): Promise<number[] | { error: string }> {
  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== "granted") {
    return { error: "Location permission declined — pick your Lahore areas below." };
  }
  try {
    const pos =
      (await Location.getLastKnownPositionAsync({ maxAge: 120_000 }).catch(() => null)) ||
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    const la = pos.coords.latitude;
    const ln = pos.coords.longitude;
    const sorted = [...areas]
      .filter((a) => typeof a.lat === "number" && typeof a.lng === "number")
      .sort((a, b) => haversineKm(la, ln, a.lat!, a.lng!) - haversineKm(la, ln, b.lat!, b.lng!))
      .slice(0, 3)
      .map((a) => a.id);
    if (sorted.length === 0) return { error: "No Lahore areas matched." };
    return sorted;
  } catch {
    return { error: "Could not read GPS location." };
  }
}
