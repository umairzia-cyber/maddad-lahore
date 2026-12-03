import React from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { API_BASE_URL } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { Button, Card, MenuRow, Notice } from "@/components/ui";

export default function InfoScreen() {
  const insets = useSafeAreaInsets();
  const { colors, settings } = useApp();
  const isFreeLaunch = (settings?.commissionRateBps ?? 0) === 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 14, gap: 14, paddingBottom: Math.max(insets.bottom, 20) + 32 }}
    >
      <Card>
        <Text style={{ color: colors.text, fontWeight: "800", fontSize: 17 }}>Direct Settlement &amp; Payments</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 }}>
          Madadgaar is Lahore&apos;s open local services marketplace. Posting requests is always free for customers. Customers and independent providers agree on prices directly and settle in Cash, JazzCash, EasyPaisa, or Raast upon inspecting the completed work. Madadgaar does not hold escrow funds{isFreeLaunch ? " and currently offers a 0% launch fee for providers." : `, and charges providers a small ${(settings.commissionRateBps / 100).toFixed(1)}% hire fee via their prepaid credit wallet.`}
        </Text>
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontWeight: "800", fontSize: 17 }}>Privacy &amp; Safety Guidelines</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 20 }}>
          • Only your Lahore neighbourhood (e.g. Gulberg, DHA Phase 5, Johar Town) is public.{"\n"}
          • Exact street address &amp; mobile number unlock ONLY for the single provider you accept.{"\n"}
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

      <Card style={{ padding: 0, overflow: "hidden" }}>
        <MenuRow
          icon="help-circle-outline"
          title="Help Center & FAQ"
          subtitle="Common questions about booking, quotes & Lahore coverage"
          onPress={() => void Linking.openURL(`${API_BASE_URL}/help`)}
        />
        <MenuRow
          icon="document-text-outline"
          title="Terms of Service"
          subtitle="Platform rules, independent provider terms & direct payment"
          onPress={() => void Linking.openURL(`${API_BASE_URL}/terms`)}
        />
        <MenuRow
          icon="lock-closed-outline"
          title="Privacy Policy"
          subtitle="How your mobile number, address & CNIC documents are protected"
          onPress={() => void Linking.openURL(`${API_BASE_URL}/privacy`)}
        />
        <MenuRow
          icon="mail-outline"
          title="Contact Support"
          subtitle="support@madadgaar.pk · Mon–Sat, 9 AM – 8 PM PKT"
          showBorder={false}
          onPress={() => void Linking.openURL("mailto:support@madadgaar.pk?subject=Madadgaar%20Lahore%20Support")}
        />
      </Card>

      <Notice
        tone="info"
        title="Account & Data Control"
        body="Providers are independent individuals, not employees of Madadgaar. You can anonymize and delete your account anytime from Profile → App Settings once active bookings are finished."
      />
    </ScrollView>
  );
}
