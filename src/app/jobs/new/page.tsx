import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { getUser } from "@/lib/auth";
import { categoriesAndAreas } from "@/lib/jobs";
import { photoUploadEnabled } from "@/lib/config";
import { NewJobClient } from "./NewJobClient";

export const metadata: Metadata = {
  title: "Post a Request",
  description: "Post any local service request, gig, or offer in Lahore for free and compare private quotes from nearby providers.",
};

export default async function NewJobPage({
  searchParams,
}: {
  searchParams?: { category?: string };
}) {
  const cookieLocale = cookies().get("maddad_locale")?.value;
  const locale = cookieLocale === "ur" ? "ur" : "en";
  const user = await getUser();

  if (user && user.account_status !== "active") {
    return (
      <p className="msg msg-error">
        {locale === "ur" ? (
          <>آپ کا اکاؤنٹ محدود ہے اور آپ درخواست پوسٹ نہیں کر سکتے۔ دیکھیں <Link href="/account">اکاؤنٹ</Link>۔</>
        ) : (
          <>Your account is restricted and cannot post requests. See <Link href="/account">Account</Link>.</>
        )}
      </p>
    );
  }

  const { categories, areas } = await categoriesAndAreas();

  return (
    <NewJobClient
      user={user}
      categories={categories}
      areas={areas}
      initialCategory={searchParams?.category ?? null}
      photoUploadsEnabled={photoUploadEnabled()}
    />
  );
}
