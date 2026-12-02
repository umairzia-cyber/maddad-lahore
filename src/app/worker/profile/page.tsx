import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { categoriesAndAreas } from "@/lib/jobs";
import { q, one, isPostgresAvailable } from "@/lib/db";
import { store } from "@/lib/store";
import { getProviderWallet } from "@/lib/wallet";
import { identityUploadEnabled, photoUploadEnabled, MAX_WORKER_PHOTOS } from "@/lib/config";
import { ActionForm, Submit } from "@/components/ActionForm";
import { GeoHelper } from "@/components/GeoHelper";
import { IdentityBadge } from "@/components/ui";
import { dt, pkr } from "@/lib/format";
import {
  saveWorkerAction,
  workerPhotoAction,
  removeWorkerPhotoAction,
  workerAvatarAction,
  removeWorkerAvatarAction,
  identityAction,
} from "../../actions";

export const metadata: Metadata = { title: "Service provider profile" };

export default async function WorkerProfilePage() {
  const cookieLocale = cookies().get("maddad_locale")?.value;
  const locale = cookieLocale === "ur" ? "ur" : "en";

  const user = await requireUser();

  const [{ categories, areas }, wallet] = await Promise.all([
    categoriesAndAreas(),
    getProviderWallet(user.id),
  ]);

  let profile: {
    bio: string;
    experience_years: number;
    accepting_bids: boolean;
    paused_until: Date | null;
    hide_avatar_publicly: boolean;
    has_avatar: boolean;
    identity_status: string;
  } | null = null;
  let selectedCategoryIds = new Set<number>();
  let selectedAreaIds = new Set<number>();
  let photos: { id: string }[] = [];

  if (!(await isPostgresAvailable())) {
    const wp = store.getWorkerProfile(user.id);
    if (wp) {
      profile = {
        bio: wp.bio,
        experience_years: wp.experience_years ?? 0,
        accepting_bids: wp.accepting_bids,
        paused_until: wp.paused_until ? new Date(wp.paused_until) : null,
        hide_avatar_publicly: Boolean(wp.hide_avatar_publicly),
        has_avatar: Boolean(wp.has_avatar),
        identity_status: wp.identity_status,
      };
      selectedCategoryIds = new Set(wp.categories);
      selectedAreaIds = new Set(wp.areas);
    }
  } else {
    const row = await one<{
      bio: string;
      experience_years: number;
      accepting_bids: boolean;
      paused_until: Date | null;
      hide_avatar_publicly: boolean;
      has_avatar: boolean;
      identity_status: string;
    }>(
      `SELECT bio, experience_years, accepting_bids, paused_until,
              hide_avatar_publicly, (avatar_storage_key IS NOT NULL) AS has_avatar,
              identity_status::text
       FROM worker_profiles WHERE user_id = $1`,
      [user.id],
    );
    profile = row;

    selectedCategoryIds = new Set(
      (
        await q<{ category_id: number }>(
          `SELECT category_id FROM worker_categories WHERE user_id = $1`,
          [user.id],
        )
      ).map((r) => r.category_id),
    );

    selectedAreaIds = new Set(
      (
        await q<{ area_id: number }>(
          `SELECT area_id FROM worker_areas WHERE user_id = $1`,
          [user.id],
        )
      ).map((r) => r.area_id),
    );

    photos = await q<{ id: string }>(
      `SELECT id FROM worker_photos WHERE user_id = $1 ORDER BY created_at`,
      [user.id],
    );
  }

  const idStatus = profile?.identity_status || "not_submitted";
  const isSnoozed = Boolean(profile?.paused_until && new Date(profile.paused_until) > new Date());
  const defaultPauseMode = !profile
    ? "active"
    : !profile.accepting_bids
    ? "indefinite"
    : isSnoozed
    ? "24h"
    : "active";

  return (
    <div style={{ maxWidth: 740 }} className="stack">
      <div className="row-between" style={{ flexWrap: "wrap", gap: 10 }}>
        <div>
          <h1 style={{ marginBottom: 4 }}>
            {locale === "ur" ? "سروس فراہم کنندہ پروفائل" : "Service Provider Profile"}
          </h1>
          <p className="lead" style={{ margin: 0 }}>
            {locale === "ur"
              ? "لاہور میں اپنی خدمات، علاقوں اور دستیابی کا تعین کریں تاکہ آپ قریبی درخواستیں دیکھ کر ریٹ بھیج سکیں۔"
              : "Set the services you offer, your Lahore neighbourhoods, and your availability to receive nearby alerts."}
          </p>
        </div>
        {profile && (
          <Link href={`/providers/${user.id}`} className="btn btn-sm">
            {locale === "ur" ? "میری عوامی پروفائل دیکھیں" : "View Public Profile"}
          </Link>
        )}
      </div>

      {/* Main Profile Form */}
      <section className="card">
        <h2 style={{ marginTop: 0 }}>{locale === "ur" ? "پروفائل کی تفصیلات" : "Profile Details"}</h2>
        <ActionForm action={saveWorkerAction}>
          <div className="field">
            <label htmlFor="displayName">{locale === "ur" ? "آپ کا نام" : "Your display name"}</label>
            <input
              id="displayName"
              name="displayName"
              type="text"
              required
              minLength={2}
              maxLength={60}
              defaultValue={user.display_name ?? ""}
              placeholder={locale === "ur" ? "مثلاً: طارق محمود / عائشہ بیگم" : "e.g. Tariq Mehmood / Ayesha Begum"}
            />
            <p className="hint">
              {locale === "ur"
                ? "یہ گاہکوں کو ریٹ بھیجتے وقت دکھایا جاتا ہے۔ فون نمبر مت لکھیں۔"
                : "Shown to customers when you send quotes. Do not include phone numbers."}
            </p>
          </div>

          <div className="field">
            <label htmlFor="bio">
              {locale === "ur" ? "اپنے تجربے اور سروس کے بارے میں (اختیاری)" : "About your experience & services (optional)"}
            </label>
            <textarea
              id="bio"
              name="bio"
              maxLength={800}
              defaultValue={profile?.bio ?? ""}
              placeholder={
                locale === "ur"
                  ? "اپنی مہارت، پچھلے کام اور سروس کی تفصیلات لکھیں (مثلاً مہندی، سلائی، ٹیوشن، صفائی، شفٹنگ یا مرمت)..."
                  : "Briefly describe your skills, past work, or specialties (e.g. bridal mehndi, ladies darzi, O-Level tuition, shifting, AC)..."
              }
            />
          </div>

          <div className="field">
            <label htmlFor="experienceYears">{locale === "ur" ? "تجربے کی مدت (سال)" : "Years of experience"}</label>
            <input
              id="experienceYears"
              name="experienceYears"
              type="number"
              min={0}
              max={60}
              required
              defaultValue={profile?.experience_years ?? 0}
              style={{ maxWidth: 160 }}
            />
          </div>

          {/* Categories */}
          <fieldset>
            <legend>{locale === "ur" ? "پیش کردہ خدمات (تمام متعلقہ شعبے منتخب کریں)" : "Services offered (Select all that apply)"}</legend>
            <div className="checks">
              {categories.map((c) => (
                <label key={c.id} className="check">
                  <input
                    type="checkbox"
                    name="categoryIds"
                    value={c.id}
                    defaultChecked={selectedCategoryIds.has(c.id)}
                  />
                  {c.name}
                </label>
              ))}
            </div>
            <p className="hint">{locale === "ur" ? "کم از کم ایک کیٹیگری منتخب کریں۔" : "Select at least one category."}</p>
          </fieldset>

          {/* Lahore Service Areas */}
          <fieldset>
            <legend>{locale === "ur" ? "لاہور کے سروس ایریاز" : "Lahore service areas"}</legend>
            <p className="hint" style={{ marginTop: 0 }}>
              {locale === "ur"
                ? "وہ علاقے منتخب کریں جہاں آپ کام کے لیے جانے کو تیار ہیں۔ ہم 6 کلومیٹر کے اندر نئی درخواستوں کی اطلاع بھیجتے ہیں۔"
                : "Select neighbourhoods you cover. Nearby requests within 6 km alert you automatically."}
            </p>
            <GeoHelper areas={areas} mode="areas" />
            <div className="checks" style={{ marginTop: 12 }}>
              {areas.map((a) => (
                <label key={a.id} className="check">
                  <input
                    id={`area-${a.id}`}
                    type="checkbox"
                    name="areaIds"
                    value={a.id}
                    defaultChecked={selectedAreaIds.has(a.id)}
                  />
                  {a.name}
                </label>
              ))}
            </div>
          </fieldset>

          {/* Always-on Availability + Timed Snooze */}
          <fieldset>
            <legend>{locale === "ur" ? "دستیابی اور الرٹس" : "Availability & Pause Alerts"}</legend>
            <input type="hidden" name="acceptingBids" value="on" />
            <div className="field" style={{ marginBottom: 8 }}>
              <label htmlFor="pauseMode">
                {locale === "ur" ? "نئی درخواستوں کے الرٹس" : "Job request alerts"}
              </label>
              <select id="pauseMode" name="pauseMode" defaultValue={defaultPauseMode}>
                <option value="active">
                  {locale === "ur" ? "فعال — نئی قریبی درخواستیں موصول کریں (تجویز کردہ)" : "Active — Receive nearby request alerts (Default)"}
                </option>
                <option value="24h">
                  {locale === "ur" ? "24 گھنٹے کے لیے وقفہ (خودکار بحال)" : "Pause alerts for 24 hours (auto-resumes)"}
                </option>
                <option value="72h">
                  {locale === "ur" ? "3 دن کے لیے وقفہ (خودکار بحال)" : "Pause alerts for 3 days (auto-resumes)"}
                </option>
                <option value="indefinite">
                  {locale === "ur" ? "میری واپسی تک بند رکھیں" : "Pause until I turn alerts back on"}
                </option>
              </select>
            </div>
            {isSnoozed && profile?.paused_until && (
              <p className="hint">
                {locale === "ur"
                  ? `آپ کے الرٹس ${dt(profile.paused_until)} تک موقوف ہیں اور پھر خودکار بحال ہو جائیں گے۔`
                  : `Alerts are currently snoozed until ${dt(profile.paused_until)} and will resume automatically.`}
              </p>
            )}
          </fieldset>

          {/* Female-Safe Public Photo Privacy Setting */}
          <fieldset>
            <legend>{locale === "ur" ? "تصویر کی رازداری" : "Profile Photo Privacy"}</legend>
            <label className="check">
              <input
                type="checkbox"
                name="hideAvatarPublicly"
                defaultChecked={profile?.hide_avatar_publicly ?? false}
              />
              <span>
                <strong>
                  {locale === "ur"
                    ? "میری چہرے کی تصویر عوامی طور پر چھپائیں (صرف تصدیقی بیج دکھائیں)"
                    : "Hide my face photo publicly (show Verified badge & initials only)"}
                </strong>
                <span className="hint" style={{ display: "block" }}>
                  {locale === "ur"
                    ? "خواتین سروس فراہم کنندگان کے لیے محفوظ انتخاب — آپ کی شناختی تصدیق اور ریٹنگ پھر بھی مکمل نظر آئے گی۔"
                    : "Privacy-first option especially for female providers — your verification badge, portfolio, and reviews stay visible."}
                </span>
              </span>
            </label>
          </fieldset>

          <Submit>{locale === "ur" ? "پروفائل محفوظ کریں" : "Save provider profile"}</Submit>
        </ActionForm>
      </section>

      {/* Optional Public Profile Photo */}
      <section className="card">
        <h2 style={{ marginTop: 0 }}>{locale === "ur" ? "پروفائل فوٹو (اختیاری)" : "Profile Photo (Optional)"}</h2>
        <p className="hint" style={{ marginTop: 0 }}>
          {locale === "ur"
            ? "گاہکوں کا اعتماد بڑھانے کے لیے تصویر لگائیں، یا اوپر دیے گئے پرائیویسی آپشن سے اسے عوامی طور پر پوشیدہ رکھیں۔"
            : "Add an optional profile photo, or keep it hidden publicly using the privacy toggle above."}
        </p>

        {profile?.has_avatar && (
          <div className="row" style={{ gap: 12, marginBlock: 12, alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/files/worker-avatar/${user.id}`}
              alt="Your profile photo"
              style={{ width: 64, height: 64, borderRadius: "50%", objectFit: "cover", border: "2px solid var(--emerald-700)" }}
            />
            <div>
              <div className="meta">
                {profile.hide_avatar_publicly
                  ? locale === "ur" ? "فی الحال عوامی طور پر پوشیدہ ہے" : "Currently hidden from public profiles"
                  : locale === "ur" ? "آپ کے عوامی پروفائل پر نظر آ رہی ہے" : "Visible on your public profile & quote cards"}
              </div>
              <ActionForm action={removeWorkerAvatarAction} style={{ marginTop: 6 }}>
                <Submit className="btn btn-danger btn-sm">
                  {locale === "ur" ? "تصویر ہٹائیں" : "Remove photo"}
                </Submit>
              </ActionForm>
            </div>
          </div>
        )}

        {photoUploadEnabled() ? (
          <ActionForm action={workerAvatarAction} encType="multipart/form-data">
            <div className="field">
              <label htmlFor="avatar">{locale === "ur" ? "پروفائل تصویر اپ لوڈ کریں" : "Upload profile photo"}</label>
              <input id="avatar" name="avatar" type="file" accept="image/jpeg,image/png,image/webp" required />
            </div>
            <Submit className="btn btn-sm">{locale === "ur" ? "پروفائل تصویر محفوظ کریں" : "Save profile photo"}</Submit>
          </ActionForm>
        ) : (
          <p className="hint">
            {locale === "ur" ? "اس تعیناتی پر تصویر اپ لوڈ فعال نہیں ہے۔" : "Photo uploads are not enabled on this deployment."}
          </p>
        )}
      </section>

      {/* Provider Credit Wallet */}
      <section className="card" aria-labelledby="wallet-heading">
        <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
          <h2 id="wallet-heading" style={{ margin: 0 }}>
            {locale === "ur" ? "پرووائیڈر کریڈٹ والٹ" : "Provider Credit Wallet"}
          </h2>
          <span className="badge badge-ok">
            {wallet.commission_rate_bps === 0
              ? locale === "ur" ? "لانچ آفر: 0% کمیشن" : "Launch Offer: 0% Commission"
              : `${(wallet.commission_rate_bps / 100).toFixed(1)}% hire fee`}
          </span>
        </div>

        <div className="row" style={{ gap: 16, marginTop: 12, alignItems: "baseline" }}>
          <div style={{ fontSize: "1.6rem", fontWeight: 800, color: "var(--emerald-700)" }}>
            {pkr(wallet.balance_pkr)}
          </div>
          <span className="meta">
            {wallet.commission_rate_bps === 0
              ? locale === "ur"
                ? "ابھی مددگار پر تمام درخواستوں پر ریٹ بھیجنا اور کام حاصل کرنا بالکل مفت (0% کمیشن) ہے۔"
                : "Sending quotes and getting hired is currently 100% free (0% commission) during our Lahore launch."
              : locale === "ur"
              ? "جب کوئی کسٹمر آپ کا ریٹ قبول کرتا ہے تو معمولی سروس فیس والٹ سے کٹتی ہے۔ اگر کام شروع ہونے سے پہلے منسوخ ہو جائے تو خودکار واپس ہو جاتی ہے۔"
              : "A small platform fee is deducted only when a customer hires you, and automatically refunded if cancelled before work starts."}
          </span>
        </div>

        {wallet.transactions.length > 0 && (
          <div style={{ marginTop: 14, overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>{locale === "ur" ? "تاریخ" : "Date"}</th>
                  <th>{locale === "ur" ? "تفصیل" : "Activity"}</th>
                  <th>{locale === "ur" ? "رقم" : "Amount"}</th>
                </tr>
              </thead>
              <tbody>
                {wallet.transactions.slice(0, 10).map((t) => (
                  <tr key={t.id}>
                    <td className="meta">{dt(t.created_at)}</td>
                    <td>{t.note || t.kind}</td>
                    <td style={{ fontWeight: 700, color: t.amount_pkr >= 0 ? "var(--emerald-700)" : "var(--bad-text)" }}>
                      {t.amount_pkr >= 0 ? `+${pkr(t.amount_pkr)}` : `-${pkr(Math.abs(t.amount_pkr))}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Work Photos */}
      <section className="card">
        <h2 style={{ marginTop: 0 }}>
          {locale === "ur"
            ? `کام کی تصاویر / پورٹ فولیو (زیادہ سے زیادہ ${MAX_WORKER_PHOTOS})`
            : `Work Samples / Portfolio (Up to ${MAX_WORKER_PHOTOS})`}
        </h2>
        <p className="hint" style={{ marginTop: 0 }}>
          {locale === "ur"
            ? "گاہکوں کے اعتماد کے لیے اپنے پچھلے کام یا نمونوں کی تصاویر۔"
            : "Photos of your past work, portfolio samples, or setup to build trust with clients."}
        </p>

        {photos.length > 0 && (
          <div className="photos" style={{ marginBlock: 12 }}>
            {photos.map((p) => (
              <div key={p.id} style={{ position: "relative", display: "inline-block" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/files/worker-photo/${p.id}`} alt="Work sample" />
                <ActionForm
                  action={removeWorkerPhotoAction}
                  confirm={locale === "ur" ? "کیا یہ تصویر حذف کرنی ہے؟" : "Remove this photo?"}
                >
                  <input type="hidden" name="id" value={p.id} />
                  <Submit className="btn btn-danger btn-sm" style={{ marginTop: 4, width: "100%" }}>
                    {locale === "ur" ? "حذف کریں" : "Remove"}
                  </Submit>
                </ActionForm>
              </div>
            ))}
          </div>
        )}

        {photoUploadEnabled() ? (
          photos.length < MAX_WORKER_PHOTOS ? (
            <ActionForm action={workerPhotoAction} encType="multipart/form-data">
              <div className="field">
                <label htmlFor="photo">{locale === "ur" ? "تصویر شامل کریں" : "Add photo"}</label>
                <input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required />
              </div>
              <Submit className="btn btn-sm">{locale === "ur" ? "تصویر اپ لوڈ کریں" : "Upload photo"}</Submit>
            </ActionForm>
          ) : (
            <p className="hint">
              {locale === "ur"
                ? `زیادہ سے زیادہ ${MAX_WORKER_PHOTOS} تصاویر کی حد پوری ہو گئی ہے۔`
                : `Maximum of ${MAX_WORKER_PHOTOS} photos reached.`}
            </p>
          )
        ) : (
          <p className="hint">
            {locale === "ur" ? "اس تعیناتی پر تصویر اپ لوڈ فعال نہیں ہے۔" : "Photo upload is not enabled on this deployment."}
          </p>
        )}
      </section>

      {/* Identity Verification (CNIC Front + Back + Live Selfie) */}
      <section className="card" aria-labelledby="id-verification-heading">
        <div className="row">
          <h2 id="id-verification-heading" style={{ margin: 0, marginInlineEnd: "auto" }}>
            {locale === "ur" ? "شناخت کی تصدیق (CNIC + سیلفی)" : "Identity Verification (CNIC + Selfie)"}
          </h2>
          <IdentityBadge status={idStatus} />
        </div>

        <div className="notice" style={{ marginBlock: 12 }}>
          <strong>{locale === "ur" ? "اہم اطلاع: " : "Important notice: "}</strong>
          {locale === "ur" ? (
            <>
              شناخت کی تصدیق ہماری ٹیم کی جانب سے دستی دستاویزات کی جانچ ہے۔ ہم <strong>نادرا سے منسلک نہیں ہیں</strong> اور نہ ہی خودکار تصدیق کرتے ہیں۔ آپ کے شناختی کارڈ اور سیلفی کی تصاویر کبھی عوامی طور پر نہیں دکھائی جاتیں اور جائزے کے بعد حذف کر دی جاتی ہیں۔
            </>
          ) : (
            <>
              Identity review is a manual document check by our team. We do <strong>NOT</strong> connect to NADRA. Your CNIC and verification selfie are <strong>never shown publicly</strong> and are securely purged after review.
            </>
          )}
        </div>

        {idStatus === "verified" ? (
          <p className="msg msg-ok">
            {locale === "ur"
              ? "آپ کے شناختی دستاویزات کا ہماری ماڈریشن ٹیم نے دستی معائنہ کر کے تصدیق کر دی ہے۔"
              : "Your identity documents have been manually reviewed by our moderation team."}
          </p>
        ) : idStatus === "pending_review" ? (
          <p className="notice notice-dev">
            {locale === "ur"
              ? "آپ کے دستاویزات جمع ہو چکے ہیں اور ایڈمن کے دستی جائزے کے منتظر ہیں۔"
              : "Your documents have been submitted and are pending manual review by an admin."}
          </p>
        ) : (
          <div>
            {identityUploadEnabled() ? (
              <ActionForm action={identityAction} encType="multipart/form-data">
                <p className="hint">
                  {locale === "ur"
                    ? "شناختی کارڈ کا سامنے اور پچھلا رخ، اور شناختی کارڈ پکڑے ہوئے ایک واضح سیلفی اپ لوڈ کریں۔ صرف ماڈریٹرز نجی طور پر دیکھ سکتے ہیں۔"
                    : "Upload clear photos of CNIC Front, CNIC Back, and a selfie holding your CNIC so moderators can verify it belongs to you. Never shared publicly."}
                </p>
                <div className="field">
                  <label htmlFor="cnic_front">{locale === "ur" ? "شناختی کارڈ کا سامنے کا رخ" : "CNIC Front image"}</label>
                  <input id="cnic_front" name="cnic_front" type="file" accept="image/jpeg,image/png,image/webp" required />
                </div>
                <div className="field">
                  <label htmlFor="cnic_back">{locale === "ur" ? "شناختی کارڈ کا پچھلا رخ" : "CNIC Back image"}</label>
                  <input id="cnic_back" name="cnic_back" type="file" accept="image/jpeg,image/png,image/webp" required />
                </div>
                <div className="field">
                  <label htmlFor="selfie_with_cnic">
                    {locale === "ur" ? "شناختی کارڈ کے ساتھ سیلفی (تجویز کردہ — کبھی عوامی نہیں ہوگی)" : "Live Selfie holding your CNIC (recommended — kept strictly private)"}
                  </label>
                  <input id="selfie_with_cnic" name="selfie_with_cnic" type="file" accept="image/jpeg,image/png,image/webp" capture="user" />
                </div>
                <Submit>{locale === "ur" ? "دستی جائزے کے لیے جمع کرائیں" : "Submit for manual review"}</Submit>
              </ActionForm>
            ) : (
              <div className="msg msg-error">
                <div>
                  <strong>{locale === "ur" ? "شناختی دستاویزات اپ لوڈ فی الحال غیر فعال ہیں: " : "ID document upload is currently disabled: "}</strong>
                  {locale === "ur"
                    ? "اس ماحول پر تصدیق شدہ محفوظ پرائیویٹ اسٹوریج کنفیگر نہیں ہے۔"
                    : "Secure private object storage with access control is not configured on this environment."}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
