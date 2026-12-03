import React, { useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { api, fileAuthHeaders, fileUrl } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { Badge, Button, Card, FieldInput, Notice } from "@/components/ui";

export default function AdminScreen() {
  const { colors, user, showToast } = useApp();
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: api.adminOverview,
    enabled: Boolean(user?.is_admin),
  });

  const [walletUserId, setWalletUserId] = useState("");
  const [walletAmount, setWalletAmount] = useState("500");
  const [walletNote, setWalletNote] = useState("Lahore launch promo credit");
  const [busy, setBusy] = useState(false);

  if (!user?.is_admin) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16 }}>
        <Notice tone="bad" body="Moderator access required." />
      </View>
    );
  }

  const runOp = async (payload: Record<string, unknown>) => {
    setBusy(true);
    try {
      const res = await api.adminAction(payload);
      showToast(res.message || "Done.");
      await refetch();
    } catch (e: any) {
      showToast(e?.message || "Admin action failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 14, gap: 14, paddingBottom: 44 }}
      refreshControl={
        <RefreshControl
          refreshing={manualRefreshing}
          onRefresh={() => {
            setManualRefreshing(true);
            void refetch().finally(() => setManualRefreshing(false));
          }}
          tintColor={colors.primary}
        />
      }
    >
      {isLoading || !data ? (
        <Card>
          <Text style={{ color: colors.textMuted, textAlign: "center" }}>Loading moderation queues…</Text>
        </Card>
      ) : (
        <>
          {/* Open Reports */}
          <Card>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16 }}>
              Open Reports ({data.reports.length})
            </Text>
            {data.reports.length === 0 ? (
              <Text style={{ color: colors.textMuted }}>No open reports.</Text>
            ) : (
              data.reports.slice(0, 10).map((r: any) => (
                <View key={r.id} style={{ padding: 10, borderRadius: 10, backgroundColor: colors.surfaceSubtle, gap: 6 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Badge label={r.category} tone="warn" />
                    <Text style={{ color: colors.textMuted, fontSize: 12 }}>{r.target_type}</Text>
                  </View>
                  <Text style={{ color: colors.text, fontSize: 13 }}>{r.details || r.target_label}</Text>
                  <Button
                    label="Dismiss Report"
                    variant="secondary"
                    size="sm"
                    loading={busy}
                    onPress={() =>
                      runOp({
                        op: "moderate",
                        action: "dismiss_report",
                        targetType: r.target_type,
                        targetId: r.target_id,
                        reportId: r.id,
                        reason: "Reviewed by mobile moderator — no violation.",
                      })
                    }
                  />
                </View>
              ))
            )}
          </Card>

          {/* Identity Review Queue */}
          <Card>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16 }}>
              Identity Review Queue ({data.identity.length})
            </Text>
            {data.identity.length === 0 ? (
              <Text style={{ color: colors.textMuted }}>No providers pending ID review.</Text>
            ) : (
              data.identity.map((item: any) => (
                <View key={item.user_id} style={{ padding: 10, borderRadius: 10, backgroundColor: colors.surfaceSubtle, gap: 8 }}>
                  <Text style={{ color: colors.text, fontWeight: "700" }}>{item.display_name || item.user_id}</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {[
                      { key: "cnic_front", label: "CNIC Front" },
                      { key: "cnic_back", label: "CNIC Back" },
                      { key: "selfie_with_cnic", label: "Selfie" },
                    ].map((doc) => (
                      <View key={doc.key} style={{ alignItems: "center", gap: 4 }}>
                        <Image
                          source={{
                            uri: fileUrl(`/files/identity/${item.user_id}/${doc.key}`),
                            headers: fileAuthHeaders(),
                          }}
                          style={{
                            width: 120,
                            height: 82,
                            borderRadius: 8,
                            backgroundColor: colors.bgSubtle,
                            borderWidth: 1,
                            borderColor: colors.border,
                          }}
                          contentFit="cover"
                        />
                        <Text style={{ color: colors.textMuted, fontSize: 11 }}>{doc.label}</Text>
                      </View>
                    ))}
                  </ScrollView>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <Button
                      label="Approve ID"
                      size="sm"
                      loading={busy}
                      onPress={() =>
                        runOp({
                          op: "identity_decision",
                          userId: item.user_id,
                          decision: "verified",
                          reason: "Documents inspected manually.",
                        })
                      }
                      style={{ flex: 1 }}
                    />
                    <Button
                      label="Request Resubmit"
                      variant="secondary"
                      size="sm"
                      loading={busy}
                      onPress={() =>
                        runOp({
                          op: "identity_decision",
                          userId: item.user_id,
                          decision: "needs_resubmission",
                          reason: "Please upload clearer CNIC photos.",
                        })
                      }
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              ))
            )}
          </Card>

          {/* Low-Bid Radius Expansion */}
          <Card>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16 }}>
              Low-Bid Requests ({data.lowBids.length})
            </Text>
            {data.lowBids.length === 0 ? (
              <Text style={{ color: colors.textMuted }}>No low-bid requests needing radius expansion.</Text>
            ) : (
              data.lowBids.slice(0, 8).map((j: any) => (
                <View key={j.id} style={{ padding: 10, borderRadius: 10, backgroundColor: colors.surfaceSubtle, gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13.5 }}>{j.title}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    {j.area} · {j.match_radius_km} km · {j.bids} bids
                  </Text>
                  <Button
                    label="Widen Radius & Alert Providers"
                    variant="secondary"
                    size="sm"
                    loading={busy}
                    onPress={() => runOp({ op: "expand_job", jobId: j.id })}
                  />
                </View>
              ))
            )}
          </Card>

          {/* Credit Provider Wallet Tool */}
          <Card>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16 }}>Credit Provider Wallet</Text>
            <FieldInput label="Provider User ID" value={walletUserId} onChangeText={setWalletUserId} placeholder="UUID or user ID" />
            <FieldInput label="Amount (PKR)" value={walletAmount} onChangeText={(t) => setWalletAmount(t.replace(/\D/g, ""))} keyboardType="number-pad" />
            <FieldInput label="Reference / Note" value={walletNote} onChangeText={setWalletNote} />
            <Button
              label="Add Wallet Credits"
              loading={busy}
              onPress={() =>
                runOp({
                  op: "credit_wallet",
                  userId: walletUserId.trim(),
                  amountPkr: Number(walletAmount),
                  kind: "promo_credit",
                  note: walletNote.trim(),
                })
              }
            />
          </Card>
        </>
      )}
    </ScrollView>
  );
}
