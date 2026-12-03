import React, { useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { formatKarachiDate, type ApiChatMessage } from "@shared";
import { api } from "@/api/client";
import { useApp } from "@/context/AppContext";
import { Notice, tapHaptic } from "@/components/ui";
import { RADII } from "@/theme/tokens";

export default function PrivateChatScreen() {
  const { jobId, workerId, name } = useLocalSearchParams<{
    jobId: string;
    workerId?: string;
    name?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { colors, user, showToast } = useApp();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<ApiChatMessage>>(null);

  const { data, refetch } = useQuery({
    queryKey: ["job-chat", jobId, workerId],
    queryFn: () => api.getMessages(String(jobId), workerId || null),
    enabled: Boolean(jobId && user),
    refetchInterval: 4000,
  });

  const messages = data?.messages ?? [];

  const handleSend = async () => {
    const text = draft.trim();
    if (text.length < 2) return;
    tapHaptic("light");
    setSending(true);
    try {
      await api.sendMessage(String(jobId), text, workerId || null);
      setDraft("");
      await refetch();
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
    } catch (e: any) {
      showToast(e?.message || "Could not send message.", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={90}
    >
      <Stack.Screen options={{ title: name ? `Chat · ${name}` : "Private Chat" }} />

      <View style={{ padding: 12, paddingBottom: 4 }}>
        <Notice
          tone="violet"
          body="1:1 Private Thread — Phone numbers stay automatically masked until a quote is accepted."
        />
      </View>

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        renderItem={({ item }) => {
          const isMine = item.sender_id === user?.id;
          return (
            <View
              style={{
                alignSelf: isMine ? "flex-end" : "flex-start",
                maxWidth: "82%",
                backgroundColor: isMine ? colors.primary : colors.surface,
                borderColor: isMine ? colors.primary : colors.border,
                borderWidth: 1,
                borderRadius: 18,
                borderBottomRightRadius: isMine ? 5 : 18,
                borderBottomLeftRadius: isMine ? 18 : 5,
                paddingVertical: 10,
                paddingHorizontal: 14,
                gap: 4,
              }}
            >
              <Text style={{ color: isMine ? "rgba(255,255,255,0.78)" : colors.textMuted, fontSize: 11, fontWeight: "700" }}>
                {item.sender_name} · {formatKarachiDate(item.created_at)}
              </Text>
              <Text style={{ color: isMine ? "#ffffff" : colors.text, fontSize: 14.5, lineHeight: 20 }}>
                {item.message}
              </Text>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={{ alignItems: "center", marginTop: 40, gap: 8, paddingHorizontal: 24 }}>
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 18,
                backgroundColor: colors.primarySoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="chatbubbles-outline" size={24} color={colors.primary} />
            </View>
            <Text style={{ color: colors.textMuted, textAlign: "center", fontSize: 13.5, lineHeight: 20 }}>
              Start a private 1:1 conversation to discuss scope, materials, or timing.
            </Text>
          </View>
        }
      />

      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 9,
          padding: 12,
          paddingBottom: Math.max(insets.bottom, 12),
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
        }}
      >
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Write a message..."
          placeholderTextColor={colors.placeholder}
          multiline
          style={{
            flex: 1,
            maxHeight: 100,
            backgroundColor: colors.surfaceSubtle,
            borderColor: colors.border,
            borderWidth: 1,
            borderRadius: 22,
            paddingHorizontal: 16,
            paddingVertical: 11,
            color: colors.text,
            fontSize: 15,
          }}
        />
        <Pressable
          onPress={handleSend}
          disabled={sending || draft.trim().length < 2}
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            overflow: "hidden",
            opacity: sending || draft.trim().length < 2 ? 0.5 : 1,
          }}
        >
          <LinearGradient
            colors={colors.gradientPrimary}
            style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
          >
            <Ionicons name="send" size={18} color="#ffffff" />
          </LinearGradient>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
