import React, { useMemo, useState } from "react";
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import {
  formatBudget,
  formatDistanceLabel,
  formatKarachiDate,
  formatPkr,
  statusLabelText,
  type ApiBidCard,
} from "@shared";
import { api, fileAuthHeaders, fileUrl } from "@/api/client";
import { useApp } from "@/context/AppContext";
import {
  Avatar,
  Badge,
  BookingStepper,
  BottomSheetModal,
  Button,
  Card,
  Chip,
  EmptyState,
  FieldInput,
  IdentityBadge,
  Notice,
  SegmentedControl,
  SkeletonCard,
  tapHaptic,
} from "@/components/ui";
import { openGoogleMaps, openPhoneCall, openWhatsApp } from "@/utils/media";
import { getCategoryVisual, getShadow, RADII } from "@/theme/tokens";

export default function JobRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, isDark, locale, user, showToast } = useApp();

  const [manualRefreshing, setManualRefreshing] = useState(false);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["job-detail", id],
    queryFn: () => api.getJob(String(id)),
    enabled: Boolean(id),
    refetchInterval: 10_000,
  });

  const [bidSort, setBidSort] = useState<"lowest" | "rating" | "newest">("lowest");
  const [hireBid, setHireBid] = useState<ApiBidCard | null>(null);
  const [exactAddress, setExactAddress] = useState("");
  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const [bidAmount, setBidAmount] = useState("");
  const [bidTiming, setBidTiming] = useState("Within 1 hour");
  const [bidMsg, setBidMsg] = useState("");

  const [completionCodeInput, setCompletionCodeInput] = useState("");
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeDetails, setDisputeDetails] = useState("");
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportCat, setReportCat] = useState("spam");
  const [reportDetails, setReportDetails] = useState("");

  const [inqMsg, setInqMsg] = useState("");
  const [inqOffer, setInqOffer] = useState("");
  const [inqPhone, setInqPhone] = useState(user?.phone || "");

  const [busy, setBusy] = useState(false);

  const bids = useMemo(() => data?.bids ?? [], [data?.bids]);
  const sortedBids = useMemo(() => {
    const copy = [...bids];
    if (bidSort === "lowest") return copy.sort((a, b) => a.amount - b.amount);
    if (bidSort === "rating") return copy.sort((a, b) => (b.rep?.rating_avg ?? 0) - (a.rep?.rating_avg ?? 0));
    return copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [bids, bidSort]);

  const priceRadar = useMemo(() => {
    if (bids.length < 2) return null;
    const amts = bids.map((b) => b.amount);
    const min = Math.min(...amts);
    const max = Math.max(...amts);
    const avg = Math.round(amts.reduce((s, a) => s + a, 0) / amts.length);
    return { min, avg, max };
  }, [bids]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 15, gap: 14 }}>
        <SkeletonCard />
        <SkeletonCard />
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, padding: 16, justifyContent: "center", gap: 12 }}>
        <EmptyState
          icon="alert-circle-outline"
          title="Could not load request"
          body={
            error instanceof Error && error.message
              ? error.message
              : "This listing may have been removed or your connection dropped."
          }
          actionLabel="Try Again"
          onAction={() => void refetch()}
        />
        <Button
          label="Go Back"
          variant="secondary"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
        />
      </View>
    );
  }

  const { job, photoIds, role, booking, completionCode, privateDetails, workerExistingBid, reviewState, unreadChatCounts } =
    data;
  const isCustomer = role === "customer";
  const isSelectedWorker = role === "selected_worker";
  const isEligibleWorker = role === "eligible_worker";
  const isServiceOffer = job.listing_type === "service_offer";
  const distText = formatDistanceLabel(job.approx_distance_km, locale);
  const visual = getCategoryVisual(job.category);

  const runAction = async (fn: () => Promise<void>, successMsg: string) => {
    setBusy(true);
    try {
      await fn();
      showToast(successMsg);
      await refetch();
    } catch (e: any) {
      showToast(e?.message || "Action failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{ padding: 15, gap: 14, paddingBottom: 42 }}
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
        {/* Top Photo Strip (if photos exist) */}
        {photoIds.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {photoIds.map((pid) => (
              <Image
                key={pid}
                source={{ uri: fileUrl(`/files/job-photo/${pid}`), headers: fileAuthHeaders() }}
                style={{ width: 230, height: 168, borderRadius: RADII.md, borderWidth: 1, borderColor: colors.border }}
                contentFit="cover"
              />
            ))}
          </ScrollView>
        )}

        {/* Header & Description Card */}
        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center", flex: 1 }}>
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  backgroundColor: isDark ? visual.bgDark : visual.bgLight,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name={visual.icon as keyof typeof Ionicons.glyphMap} size={16} color={visual.color} />
              </View>
              <Badge
                label={statusLabelText(job.status, locale)}
                tone={job.status === "open" ? "ok" : job.status === "cancelled" ? "bad" : "violet"}
              />
              {distText ? <Badge label={distText} tone="violet" icon="navigate" /> : null}
              {job.asap ? <Badge label="Urgent" tone="warn" icon="flash" /> : null}
              {job.is_demo ? <Badge label="DEMO" tone="warn" /> : null}
            </View>
          </View>

          <Text style={{ color: colors.text, fontWeight: "900", fontSize: 20, lineHeight: 26, letterSpacing: -0.35 }}>
            {job.title}
          </Text>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Ionicons name="pricetag-outline" size={14} color={colors.primary} />
              <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: "600" }}>{job.category}</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Ionicons name="location-outline" size={14} color={colors.primary} />
              <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: "600" }}>{job.area}, Lahore</Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <Ionicons name="time-outline" size={14} color={colors.textMuted} />
              <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>
                {job.asap ? "Urgent / ASAP" : formatKarachiDate(job.preferred_at)}
              </Text>
            </View>
          </View>

          <Text style={{ color: colors.textSecondary, fontSize: 14.5, lineHeight: 21 }}>{job.description}</Text>

          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              paddingTop: 12,
              borderTopWidth: 1,
              borderTopColor: colors.border,
            }}
          >
            <View
              style={{
                backgroundColor: colors.primarySoft,
                borderColor: colors.primaryBorder,
                borderWidth: 1,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: RADII.sm,
              }}
            >
              <Text style={{ color: colors.primary, fontWeight: "900", fontSize: 16 }}>
                {job.price && job.price > 0 ? formatPkr(job.price) : formatBudget(job.budget_min, job.budget_max)}
              </Text>
            </View>
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>Posted {formatKarachiDate(job.created_at)}</Text>
          </View>

          {isCustomer && ["draft", "open"].includes(job.status) && (
            <View style={{ flexDirection: "row", gap: 8, paddingTop: 4 }}>
              <Button
                label="Edit Request"
                icon="create-outline"
                variant="secondary"
                size="sm"
                onPress={() => {
                  setEditTitle(job.title);
                  setEditDesc(job.description);
                  setEditOpen(true);
                }}
                style={{ flex: 1 }}
              />
              <Button
                label="Cancel"
                variant="ghost"
                size="sm"
                onPress={() =>
                  Alert.alert("Cancel Request?", "All active quotes will be declined.", [
                    { text: "Keep Open", style: "cancel" },
                    {
                      text: "Cancel Request",
                      style: "destructive",
                      onPress: () => runAction(() => api.cancelJob(job.id).then(() => undefined), "Request cancelled."),
                    },
                  ])
                }
              />
            </View>
          )}
        </Card>

        {/* Payment Notice */}
        <Notice
          tone="warn"
          title="Direct Settlement (Cash / JazzCash / EasyPaisa / Raast)"
          body="Madadgaar does not hold escrow or process payments. Agree terms clearly and pay directly after inspecting the work."
        />

        {/* ACTIVE BOOKING LIFECYCLE & PRIVATE CONTACT UNLOCK */}
        {booking && (
          <Card style={{ borderColor: colors.primaryBorder }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <View>
                <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: "700" }}>AGREED BOOKING RATE</Text>
                <Text style={{ color: colors.primary, fontWeight: "900", fontSize: 21 }}>{formatPkr(booking.amount)}</Text>
              </View>
              <Button
                label="Chat"
                icon="chatbubble-ellipses-outline"
                variant="soft"
                size="sm"
                onPress={() =>
                  router.push({
                    pathname: `/chat/${job.id}`,
                    params: {
                      workerId: booking.worker_id,
                      name: isCustomer ? booking.worker_name || "Provider" : booking.customer_name || "Customer",
                    },
                  })
                }
              />
            </View>

            <BookingStepper status={booking.status} />

            {/* 4-Digit Completion Code (Customer Only) */}
            {completionCode && (
              <View
                style={{
                  padding: 16,
                  borderRadius: RADII.md,
                  backgroundColor: colors.primarySoft,
                  borderWidth: 1.5,
                  borderStyle: "dashed",
                  borderColor: colors.primary,
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 11.5, letterSpacing: 0.8 }}>
                  YOUR 4-DIGIT COMPLETION CODE
                </Text>
                <Text style={{ color: colors.primaryDark, fontWeight: "900", fontSize: 32, letterSpacing: 10 }}>
                  {completionCode}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 11.5, textAlign: "center" }}>
                  Share this code with the provider ONLY after inspecting finished work.
                </Text>
              </View>
            )}

            {/* Unlocked Private Address & Native Call / WhatsApp / Maps */}
            {privateDetails && (
              <View
                style={{
                  gap: 10,
                  padding: 14,
                  borderRadius: RADII.md,
                  backgroundColor: colors.okSoft,
                  borderWidth: 1,
                  borderColor: colors.okBorder,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Ionicons name="lock-open" size={16} color={colors.ok} />
                  <Text style={{ color: colors.ok, fontWeight: "800", fontSize: 14 }}>Unlocked Booking Contact</Text>
                </View>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 6 }}>
                  <Ionicons name="location" size={16} color={colors.text} style={{ marginTop: 2 }} />
                  <Text style={{ color: colors.text, fontSize: 14, flex: 1, lineHeight: 20 }}>{privateDetails.address_text}</Text>
                </View>
                {privateDetails.contact_note ? (
                  <Text style={{ color: colors.textMuted, fontSize: 12.5 }}>Note: {privateDetails.contact_note}</Text>
                ) : null}
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14 }}>
                  {isCustomer
                    ? `${privateDetails.worker_name || "Provider"} · ${privateDetails.worker_phone}`
                    : `${privateDetails.customer_name || "Customer"} · ${privateDetails.customer_phone}`}
                </Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <Button
                    label="Call"
                    icon="call"
                    size="sm"
                    onPress={() => openPhoneCall(isCustomer ? privateDetails.worker_phone : privateDetails.customer_phone)}
                    style={{ flex: 1 }}
                  />
                  <Pressable
                    onPress={() => {
                      tapHaptic("light");
                      openWhatsApp(
                        isCustomer ? privateDetails.worker_phone : privateDetails.customer_phone,
                        isCustomer
                          ? `Assalam-o-Alaikum, I hired you on Madadgaar for "${job.title}". Address: ${privateDetails.address_text}`
                          : `Assalam-o-Alaikum, I am your Madadgaar provider for "${job.title}".`,
                      );
                    }}
                    style={{
                      flex: 1.2,
                      backgroundColor: colors.whatsapp,
                      borderRadius: RADII.sm + 2,
                      paddingVertical: 9,
                      paddingHorizontal: 12,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                    }}
                  >
                    <Ionicons name="logo-whatsapp" size={16} color="#ffffff" />
                    <Text style={{ color: "#ffffff", fontWeight: "800", fontSize: 13 }}>WhatsApp</Text>
                  </Pressable>
                  <Button
                    label="Maps"
                    icon="map-outline"
                    variant="secondary"
                    size="sm"
                    onPress={() => openGoogleMaps(privateDetails.address_text, privateDetails.lat, privateDetails.lng)}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            )}

            {/* Worker Progress Actions */}
            {isSelectedWorker && booking.status === "awarded" && (
              <Button
                label="Mark Arrival / Start Work"
                icon="play-circle-outline"
                loading={busy}
                onPress={() => runAction(() => api.progressBooking(booking.id, "start").then(() => undefined), "Work started!")}
              />
            )}

            {isSelectedWorker && booking.status === "in_progress" && (
              <View style={{ gap: 10 }}>
                <FieldInput
                  label="Optional: Customer's 4-Digit Completion Code"
                  value={completionCodeInput}
                  onChangeText={(t) => setCompletionCodeInput(t.replace(/\D/g, "").slice(0, 4))}
                  keyboardType="number-pad"
                  maxLength={4}
                  placeholder="1234"
                />
                <Button
                  label="Request Completion"
                  icon="checkmark-done-outline"
                  loading={busy}
                  onPress={() =>
                    runAction(
                      () => api.progressBooking(booking.id, "request_completion", completionCodeInput || undefined).then(() => undefined),
                      "Completion updated!",
                    )
                  }
                />
              </View>
            )}

            {/* Customer Progress Actions */}
            {isCustomer && booking.status === "completion_requested" && (
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Button
                  label="Confirm Completed"
                  icon="checkmark-circle"
                  loading={busy}
                  onPress={() => runAction(() => api.progressBooking(booking.id, "confirm").then(() => undefined), "Job confirmed complete!")}
                  style={{ flex: 2 }}
                />
                <Button
                  label="Not Done"
                  variant="secondary"
                  loading={busy}
                  onPress={() => runAction(() => api.progressBooking(booking.id, "not_finished").then(() => undefined), "Marked still in progress.")}
                  style={{ flex: 1 }}
                />
              </View>
            )}

            {booking.status === "awarded" && (
              <Button
                label="Cancel Booking (Pre-Start)"
                variant="ghost"
                size="sm"
                onPress={() =>
                  Alert.alert("Cancel Booking?", "Booking will be cancelled before work starts.", [
                    { text: "Keep", style: "cancel" },
                    {
                      text: "Cancel Booking",
                      style: "destructive",
                      onPress: () => runAction(() => api.progressBooking(booking.id, "cancel").then(() => undefined), "Booking cancelled."),
                    },
                  ])
                }
              />
            )}

            {["awarded", "in_progress", "completion_requested"].includes(booking.status) && (
              <Button label="Report a Problem / Dispute" variant="ghost" size="sm" onPress={() => setDisputeOpen(true)} />
            )}

            {/* Double-Blind Review Form */}
            {booking.status === "completed" && (
              <View style={{ gap: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 }}>Rate & Review</Text>
                {reviewState?.mine ? (
                  <Notice tone="ok" body="Review submitted! Reviews become visible once both sides review, or after 7 days." />
                ) : (
                  <>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Chip key={s} label={`${s} ★`} active={reviewStars === s} onPress={() => setReviewStars(s)} />
                      ))}
                    </View>
                    <FieldInput
                      label="Written Review (Optional)"
                      value={reviewComment}
                      onChangeText={setReviewComment}
                      multiline
                      placeholder="Share honest, helpful feedback…"
                    />
                    <Button
                      label="Submit Review"
                      loading={busy}
                      onPress={() =>
                        runAction(
                          () => api.submitReview(booking.id, reviewStars, reviewComment).then(() => undefined),
                          "Review submitted!",
                        )
                      }
                    />
                  </>
                )}
              </View>
            )}
          </Card>
        )}

        {/* CUSTOMER QUOTE COMPARISON STREAM */}
        {isCustomer && job.status === "open" && !isServiceOffer && (
          <View style={{ gap: 12 }}>
            <Text style={{ color: colors.text, fontWeight: "900", fontSize: 17.5, letterSpacing: -0.3 }}>
              Received Quotes ({bids.length})
            </Text>

            {priceRadar && (
              <Card variant="tinted">
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Ionicons name="stats-chart" size={16} color={colors.primary} />
                  <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 13 }}>
                    PRICE RADAR ({bids.length} QUOTES)
                  </Text>
                </View>
                <View style={{ flexDirection: "row", justifyContent: "space-between", paddingTop: 2 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: "700" }}>LOWEST</Text>
                    <Text style={{ color: colors.ok, fontWeight: "900", fontSize: 16 }}>{formatPkr(priceRadar.min)}</Text>
                  </View>
                  <View style={{ flex: 1, alignItems: "center" }}>
                    <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: "700" }}>AVERAGE</Text>
                    <Text style={{ color: colors.text, fontWeight: "900", fontSize: 16 }}>{formatPkr(priceRadar.avg)}</Text>
                  </View>
                  <View style={{ flex: 1, alignItems: "flex-end" }}>
                    <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: "700" }}>HIGHEST</Text>
                    <Text style={{ color: colors.textSecondary, fontWeight: "900", fontSize: 16 }}>{formatPkr(priceRadar.max)}</Text>
                  </View>
                </View>
              </Card>
            )}

            {bids.length > 1 && (
              <SegmentedControl
                value={bidSort}
                onChange={setBidSort}
                options={[
                  { value: "lowest", label: "Lowest Price" },
                  { value: "rating", label: "Top Rated" },
                  { value: "newest", label: "Newest" },
                ]}
              />
            )}

            {sortedBids.length === 0 ? (
              <Card style={{ alignItems: "center", paddingVertical: 24 }}>
                <Ionicons name="radio-outline" size={28} color={colors.primary} />
                <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 }}>Waiting for nearby quotes…</Text>
                <Text style={{ color: colors.textMuted, textAlign: "center", lineHeight: 20, fontSize: 13 }}>
                  Matching nearby providers around {job.area} have been notified.
                </Text>
              </Card>
            ) : (
              sortedBids.map((b) => {
                const unread = unreadChatCounts[b.worker_id] || 0;
                return (
                  <Card key={b.id}>
                    <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
                      <Pressable onPress={() => router.push(`/provider/${b.worker_id}`)}>
                        <Avatar
                          userId={b.worker_id}
                          name={b.worker_name}
                          hasAvatar={b.has_avatar}
                          size={48}
                          verified={b.identity_status === "verified"}
                        />
                      </Pressable>
                      <View style={{ flex: 1, gap: 3 }}>
                        <Pressable onPress={() => router.push(`/provider/${b.worker_id}`)}>
                          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15.5 }}>
                            {b.worker_name || "Local Provider"}
                          </Text>
                        </Pressable>
                        <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                          {b.rep?.rating_avg ? `★ ${b.rep.rating_avg.toFixed(1)} (${b.rep.rating_count}) · ` : "New · "}
                          {b.rep?.completed_as_worker ?? 0} done
                          {b.experience_years ? ` · ${b.experience_years}y` : ""}
                        </Text>
                        <IdentityBadge status={b.identity_status} />
                      </View>
                      <View style={{ alignItems: "flex-end", gap: 2 }}>
                        <Text style={{ color: colors.primary, fontWeight: "900", fontSize: 19 }}>{formatPkr(b.amount)}</Text>
                        <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>{b.timing_text}</Text>
                      </View>
                    </View>

                    {b.message ? (
                      <Text style={{ color: colors.textSecondary, fontSize: 13.5, lineHeight: 19 }}>{b.message}</Text>
                    ) : null}

                    <View style={{ flexDirection: "row", gap: 8, paddingTop: 2 }}>
                      <Button
                        label={unread > 0 ? `Chat (${unread})` : "Chat"}
                        icon="chatbubble-ellipses-outline"
                        variant="secondary"
                        size="sm"
                        onPress={() =>
                          router.push({
                            pathname: `/chat/${job.id}`,
                            params: { workerId: b.worker_id, name: b.worker_name || "Provider" },
                          })
                        }
                        style={{ flex: 1 }}
                      />
                      <Button
                        label="Accept & Hire"
                        icon="checkmark-circle"
                        size="sm"
                        onPress={() => {
                          setHireBid(b);
                          setExactAddress("");
                        }}
                        style={{ flex: 1.3 }}
                      />
                    </View>
                  </Card>
                );
              })
            )}
          </View>
        )}

        {/* ELIGIBLE PROVIDER: 15-SECOND QUOTE SHEET + ANONYMOUS MARKET SIGNAL */}
        {!isCustomer && !isServiceOffer && (isEligibleWorker || workerExistingBid) && job.status === "open" && (
          <Card style={{ borderColor: colors.primaryBorder }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16 }}>
                {workerExistingBid ? "Your Active Quote" : "15-Second Quote Sheet"}
              </Text>
              <Button
                label="Ask Customer"
                icon="chatbubble-outline"
                variant="soft"
                size="sm"
                onPress={() =>
                  router.push({
                    pathname: `/chat/${job.id}`,
                    params: { workerId: user?.id || "", name: `Customer (${job.area})` },
                  })
                }
              />
            </View>

            {job.bid_count >= 2 && job.market_lowest_bid != null && (
              <Notice
                tone="violet"
                title="Anonymous Market Signal"
                body={`${job.bid_count} quotes sent · Lowest so far: ${formatPkr(job.market_lowest_bid)} (identities private)`}
              />
            )}

            {workerExistingBid && (
              <View
                style={{
                  padding: 13,
                  borderRadius: RADII.sm,
                  backgroundColor: colors.primarySoft,
                  borderWidth: 1,
                  borderColor: colors.primaryBorder,
                  gap: 6,
                }}
              >
                <Text style={{ color: colors.primary, fontWeight: "900", fontSize: 18 }}>
                  {formatPkr(workerExistingBid.amount)} · {workerExistingBid.timing_text}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{workerExistingBid.message}</Text>
                <Button
                  label="Withdraw Quote"
                  variant="ghost"
                  size="sm"
                  onPress={() => runAction(() => api.withdrawBid(workerExistingBid.id).then(() => undefined), "Quote withdrawn.")}
                />
              </View>
            )}

            <FieldInput
              label="Your Quote (Whole PKR)"
              prefix="Rs"
              value={bidAmount}
              onChangeText={(t) => setBidAmount(t.replace(/\D/g, ""))}
              keyboardType="number-pad"
              placeholder={workerExistingBid ? String(workerExistingBid.amount) : "e.g. 2500"}
            />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {[1000, 1500, 2000, 3000, 5000].map((amt) => (
                <Chip key={amt} label={`Rs ${amt}`} active={bidAmount === String(amt)} onPress={() => setBidAmount(String(amt))} />
              ))}
            </View>

            <FieldInput
              label="Arrival / Availability Window"
              leadingIcon="time-outline"
              value={bidTiming}
              onChangeText={setBidTiming}
              placeholder="e.g. Within 1 hour / Today evening"
            />
            <FieldInput
              label="Short Note to Customer"
              value={bidMsg}
              onChangeText={setBidMsg}
              multiline
              placeholder="Mention relevant experience or what is included."
            />

            <Button
              label={workerExistingBid ? "Update Quote" : "Send Private Quote"}
              icon="send"
              loading={busy}
              onPress={() =>
                runAction(
                  () =>
                    api
                      .submitBid(job.id, {
                        amount: Number(bidAmount || workerExistingBid?.amount || 0),
                        timingText: bidTiming.trim(),
                        message: bidMsg.trim() || "Available in your Lahore area — happy to help!",
                      })
                      .then(() => undefined),
                  "Quote sent to customer!",
                )
              }
            />
          </Card>
        )}

        {/* DIRECT INQUIRY FORM (Service Offers or Non-Worker Viewers) */}
        {!isCustomer && job.status === "open" && (isServiceOffer || !user?.is_worker) && (
          <Card>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16 }}>
              {isServiceOffer ? "Message Provider Directly" : "Send a Private Inquiry"}
            </Text>
            <FieldInput
              label="Message"
              value={inqMsg}
              onChangeText={setInqMsg}
              multiline
              placeholder="Ask about availability, rates, or share details..."
            />
            <FieldInput
              label="Offer Price (Optional, PKR)"
              prefix="Rs"
              value={inqOffer}
              onChangeText={(t) => setInqOffer(t.replace(/\D/g, ""))}
              keyboardType="number-pad"
              placeholder="e.g. 2000"
            />
            {!user && (
              <FieldInput
                label="Your Pakistani Mobile Number"
                prefix="+92"
                value={inqPhone}
                onChangeText={setInqPhone}
                keyboardType="phone-pad"
                placeholder="0300 1234567"
              />
            )}
            <Button
              label="Send Private Inquiry"
              icon="send"
              loading={busy}
              onPress={() =>
                runAction(async () => {
                  await api.sendInquiry(job.id, {
                    message: inqMsg.trim(),
                    offerPrice: inqOffer ? Number(inqOffer) : null,
                    phone: inqPhone.trim() || undefined,
                  });
                  setInqMsg("");
                  setInqOffer("");
                }, "Inquiry sent!")
              }
            />
          </Card>
        )}

        {/* Report Listing */}
        {user && (
          <Button
            label="Report Issue with this Listing"
            icon="flag-outline"
            variant="ghost"
            size="sm"
            onPress={() => setReportOpen(true)}
          />
        )}
      </ScrollView>

      {/* ACCEPT & HIRE MODAL */}
      <BottomSheetModal
        visible={Boolean(hireBid)}
        title={`Hire ${hireBid?.worker_name || "Provider"}`}
        onClose={() => setHireBid(null)}
      >
        {hireBid && (
          <>
            <Notice
              tone="ok"
              title={`Agreed Rate: ${formatPkr(hireBid.amount)} (${hireBid.timing_text})`}
              body="Enter your exact street/house address below. It unlocks ONLY for this provider; all other quotes are declined automatically."
            />
            <FieldInput
              label="Exact Street & House Address (Private)"
              leadingIcon="location-outline"
              value={exactAddress}
              onChangeText={setExactAddress}
              placeholder="e.g. House 42, Street 7, Block H, Gulberg III"
            />
            <Button
              label={`Confirm Hire (${formatPkr(hireBid.amount)})`}
              icon="checkmark-circle"
              loading={busy}
              onPress={() =>
                runAction(async () => {
                  await api.acceptBid(hireBid.id, exactAddress.trim());
                  setHireBid(null);
                }, "Provider hired! Contact details unlocked.")
              }
            />
          </>
        )}
      </BottomSheetModal>

      {/* EDIT OPEN REQUEST MODAL */}
      <BottomSheetModal visible={editOpen} title="Edit Request" onClose={() => setEditOpen(false)}>
        <FieldInput label="Title" value={editTitle} onChangeText={setEditTitle} maxLength={120} />
        <FieldInput label="Description" value={editDesc} onChangeText={setEditDesc} multiline maxLength={2000} />
        <Button
          label="Save Changes"
          loading={busy}
          onPress={() =>
            runAction(async () => {
              await api.updateJob(job.id, { title: editTitle, description: editDesc });
              setEditOpen(false);
            }, "Request updated.")
          }
        />
      </BottomSheetModal>

      {/* DISPUTE MODAL */}
      <BottomSheetModal visible={disputeOpen} title="Report Booking Problem" onClose={() => setDisputeOpen(false)}>
        <FieldInput
          label="Describe the problem"
          value={disputeDetails}
          onChangeText={setDisputeDetails}
          multiline
          placeholder="Explain what happened so a moderator can review..."
        />
        <Button
          label="Mark Disputed & Alert Moderators"
          variant="danger"
          loading={busy}
          onPress={() =>
            runAction(async () => {
              if (!booking) return;
              await api.disputeBooking(booking.id, disputeDetails);
              setDisputeOpen(false);
              setDisputeDetails("");
            }, "Booking marked disputed.")
          }
        />
      </BottomSheetModal>

      {/* REPORT LISTING MODAL */}
      <BottomSheetModal visible={reportOpen} title="Report Violation" onClose={() => setReportOpen(false)}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {["spam", "misleading_price", "harassment", "suspected_fraud", "unsafe_conduct", "other"].map((c) => (
            <Chip key={c} label={c.replace(/_/g, " ")} active={reportCat === c} onPress={() => setReportCat(c)} />
          ))}
        </View>
        <FieldInput
          label="Details (Optional)"
          value={reportDetails}
          onChangeText={setReportDetails}
          multiline
          placeholder="Share helpful details for our Lahore moderation team..."
        />
        <Button
          label="Submit Report"
          variant="danger"
          loading={busy}
          onPress={() =>
            runAction(async () => {
              await api.createReport({ targetType: "job", targetId: job.id, category: reportCat, details: reportDetails });
              setReportOpen(false);
              setReportDetails("");
            }, "Report sent to moderators.")
          }
        />
      </BottomSheetModal>
    </View>
  );
}
