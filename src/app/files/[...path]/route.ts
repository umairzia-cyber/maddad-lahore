import { NextRequest, NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { one, isPostgresAvailable } from "@/lib/db";
import { getPrivate } from "@/lib/storage";
import { readIdentityDocument } from "@/lib/admin";
import { log } from "@/lib/logger";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

/**
 * Access-controlled streaming endpoint for private files.
 * URL structures:
 *   /files/job-photo/:id
 *   /files/worker-photo/:id
 *   /files/identity/:id  (admin only, strictly audit-logged)
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { path?: string[] } },
) {
  const parts = params.path ?? [];
  if (parts.length !== 2) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const [kind, id] = parts;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return new NextResponse("Invalid ID", { status: 400 });
  }

  const user = await getUser();

  try {
    if (kind === "job-photo") {
      const photo = await one<{ storage_key: string; mime_type: string; status: string; customer_id: string; job_id: string }>(
        `SELECT p.storage_key, p.mime_type, j.status, j.customer_id, p.job_id
         FROM job_photos p
         JOIN jobs j ON j.id = p.job_id
         WHERE p.id = $1 AND j.hidden_at IS NULL`,
        [id],
      );

      if (!photo) {
        return new NextResponse("Photo not found", { status: 404 });
      }

      const isOpenJob = photo.status === "open";
      const isDraftJob = photo.status === "draft";
      const isOwner = Boolean(user && user.id === photo.customer_id);
      const isAdmin = Boolean(user && user.is_admin && user.account_status === "active");
      const isBookingParticipant =
        user && user.account_status === "active"
          ? (await one(
              `SELECT 1 FROM bookings WHERE job_id=$1 AND (customer_id=$2 OR worker_id=$2) LIMIT 1`,
              [photo.job_id, user.id],
            )) !== null
          : false;

      // Draft photos are strictly private to the owner and active admins.
      // Open jobs have EXIF-stripped photos viewable by visitors/workers to evaluate work.
      // Non-open jobs (awarded, in_progress, completed, cancelled, etc.) are restricted to owner, active booking party, and active admins.
      if (isDraftJob) {
        if (!isOwner && !isAdmin) {
          return new NextResponse(user ? "Forbidden" : "Unauthorized", { status: user ? 403 : 401 });
        }
      } else if (!isOpenJob && !isOwner && !isAdmin && !isBookingParticipant) {
        return new NextResponse(user ? "Forbidden" : "Unauthorized", { status: user ? 403 : 401 });
      }

      const data = await getPrivate(photo.storage_key);
      return new NextResponse(data as unknown as BodyInit, {
        headers: {
          "Content-Type": photo.mime_type,
          "Cache-Control": "private, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    if (kind === "worker-photo") {
      // Publicly viewable for active users
      const photo = await one<{ storage_key: string; mime_type: string }>(
        `SELECT wp.storage_key, wp.mime_type
         FROM worker_photos wp
         JOIN users u ON u.id = wp.user_id
         WHERE wp.id = $1 AND u.account_status = 'active' AND u.deleted_at IS NULL`,
        [id],
      );

      if (!photo) {
        return new NextResponse("Photo not found", { status: 404 });
      }

      const data = await getPrivate(photo.storage_key);
      return new NextResponse(data as unknown as BodyInit, {
        headers: {
          "Content-Type": photo.mime_type,
          "Cache-Control": "private, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    if (kind === "worker-avatar") {
      // Strictly respects female-safe hide_avatar_publicly toggle (only the provider themselves may preview when hidden)
      const isSelf = Boolean(user && user.id === id);
      let storageKey: string | null = null;
      let mimeType: string | null = null;

      if (!(await isPostgresAvailable())) {
        const u = store.users.get(id);
        const wp = store.workerProfiles.get(id);
        if (u && !u.deleted_at && u.account_status === "active" && wp?.avatar_storage_key) {
          if (!wp.hide_avatar_publicly || isSelf) {
            storageKey = wp.avatar_storage_key;
            mimeType = wp.avatar_mime_type || "image/jpeg";
          }
        }
      } else {
        const row = await one<{ avatar_storage_key: string | null; avatar_mime_type: string | null; hide_avatar_publicly: boolean }>(
          `SELECT wp.avatar_storage_key, wp.avatar_mime_type, wp.hide_avatar_publicly
           FROM worker_profiles wp
           JOIN users u ON u.id = wp.user_id
           WHERE wp.user_id = $1 AND u.account_status = 'active' AND u.deleted_at IS NULL`,
          [id],
        );
        if (row?.avatar_storage_key && (!row.hide_avatar_publicly || isSelf)) {
          storageKey = row.avatar_storage_key;
          mimeType = row.avatar_mime_type || "image/jpeg";
        }
      }

      if (!storageKey || !mimeType) {
        return new NextResponse("Not Found", { status: 404 });
      }
      const data = await getPrivate(storageKey);
      return new NextResponse(data as unknown as BodyInit, {
        headers: {
          "Content-Type": mimeType,
          "Cache-Control": "private, max-age=1800",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    if (kind === "identity") {
      // Strictly admin-only; readIdentityDocument performs verification and audit logging
      if (!user || !user.is_admin || user.account_status !== "active") {
        return new NextResponse("Not Found", { status: 404 });
      }

      const doc = await readIdentityDocument(user, id);
      return new NextResponse(doc.data as unknown as BodyInit, {
        headers: {
          "Content-Type": doc.mime,
          "Cache-Control": "no-store, must-revalidate",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    return new NextResponse("Not Found", { status: 404 });
  } catch (err) {
    log.error("file_serve_error", { kind, id, err });
    return new NextResponse("Not Found", { status: 404 });
  }
}
