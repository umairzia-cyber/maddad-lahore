import React from "react";
import { ScrollView, Text } from "react-native";
import { useApp } from "@/context/AppContext";
import { Card, Notice } from "@/components/ui";

export default function InfoScreen() {
  const { colors, settings } = useApp();
  const isFreeLaunch = (settings?.commissionRateBps ?? 0) === 0;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ padding: 14, gap: 14, paddingBottom: 40 }}>
      <Card>
        <Text style={{ color: colors.text, fontWeight: "800", fontSize: 17 }}>Direct Settlement & Payments</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 }}>
          Madadgaar is Lahore&apos;s open local services marketplace. Posting requests is always free for customers. Customers and independent providers agree on prices directly and settle in Cash, JazzCash, EasyPaisa, or Raast upon inspecting the completed work. Madadgaar does not hold escrow funds{isFreeLaunch ? " and currently offers a 0% launch fee for providers." : `, and charges providers a small ${(settings.commissionRateBps / 100).toFixed(1)}% hire fee via their prepaid credit wallet.`}
        </Text>
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontWeight: "800", fontSize: 17 }}>Privacy & Safety Guidelines</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 }}>
          • Only your Lahore neighbourhood (e.g. Gulberg, DHA Phase 5, Johar Town) is public.{"\n"}
          • Exact street address & mobile number unlock ONLY for the single provider you accept.{"\n"}
          • In-app chat automatically masks phone numbers before hiring.{"\n"}
          • Female providers can hide their face photo publicly while keeping their Verified badge and reviews visible.{"\n"}
          • Manual ID review is an internal document check only — we do not connect to NADRA.
        </Text>
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontWeight: "800", fontSize: 17 }}>How Radius Matching Works</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 }}>
          When you post a request, nearby providers in matching categories within 6 km are notified immediately. If fewer quotes arrive, the search automatically widens (6 km → 10 km → 15 km → All Lahore). Providers only see a privacy-safe rounded distance (e.g. Within 2 km or ~4 km away).
        </Text>
      </Card>

      <Notice
        tone="info"
        title="Terms & Privacy"
        body="Providers are independent individuals, not employees of Madadgaar. You can anonymize and delete your account anytime from the Profile tab once active bookings are finished."
      />
    </ScrollView>
  );
}
