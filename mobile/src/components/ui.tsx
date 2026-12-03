import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useApp } from "@/context/AppContext";
import { fileAuthHeaders, fileUrl } from "@/api/client";
import { getShadow, RADII, SPACING } from "@/theme/tokens";

export function tapHaptic(kind: "light" | "medium" | "selection" = "light") {
  if (Platform.OS === "web") return;
  try {
    if (kind === "selection") void Haptics.selectionAsync();
    else if (kind === "medium") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    else void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // Ignore on simulators without haptics
  }
}

export function Card({
  children,
  style,
  variant = "elevated",
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  variant?: "elevated" | "flat" | "tinted" | "outline";
}) {
  const { colors, isDark } = useApp();
  const bg =
    variant === "tinted"
      ? colors.primarySoft
      : variant === "flat"
      ? colors.surfaceSubtle
      : colors.surface;
  const borderColor =
    variant === "tinted"
      ? colors.primaryBorder
      : variant === "flat"
      ? "transparent"
      : colors.border;

  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === "flat" ? 0 : 1,
          borderRadius: RADII.md,
          padding: SPACING.lg,
          gap: 10,
        },
        variant === "elevated" ? getShadow("sm", isDark) : undefined,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  icon,
  disabled,
  loading,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "soft" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const { colors, isDark } = useApp();
  const pv = size === "sm" ? 9 : size === "lg" ? 15 : 13;
  const ph = size === "sm" ? 13 : size === "lg" ? 20 : 18;
  const fs = size === "sm" ? 13 : size === "lg" ? 16 : 15;
  const iconSize = size === "sm" ? 15 : 18;

  const handlePress = () => {
    tapHaptic(variant === "primary" ? "medium" : "light");
    onPress();
  };

  if (variant === "primary") {
    return (
      <Pressable
        onPress={handlePress}
        disabled={disabled || loading}
        style={({ pressed }) => [
          {
            borderRadius: RADII.sm + 2,
            overflow: "hidden",
            opacity: disabled || loading ? 0.55 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
          !disabled && !loading ? getShadow("glow", isDark) : undefined,
          style,
        ]}
      >
        <LinearGradient
          colors={colors.gradientPrimary}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            paddingVertical: pv,
            paddingHorizontal: ph,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            gap: 8,
          }}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : icon ? (
            <Ionicons name={icon} size={iconSize} color="#ffffff" />
          ) : null}
          <Text style={{ color: "#ffffff", fontWeight: "700", fontSize: fs, letterSpacing: -0.2 }}>
            {label}
          </Text>
        </LinearGradient>
      </Pressable>
    );
  }

  const bg =
    variant === "danger"
      ? colors.bad
      : variant === "soft"
      ? colors.primarySoft
      : variant === "secondary"
      ? colors.surface
      : "transparent";
  const fg =
    variant === "danger"
      ? "#ffffff"
      : variant === "soft" || variant === "ghost"
      ? colors.primary
      : colors.text;
  const borderColor =
    variant === "secondary"
      ? colors.border
      : variant === "soft"
      ? colors.primaryBorder
      : variant === "ghost"
      ? "transparent"
      : bg;

  return (
    <Pressable
      onPress={handlePress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: variant === "ghost" ? 0 : 1,
          borderRadius: RADII.sm + 2,
          paddingVertical: pv,
          paddingHorizontal: ph,
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "row",
          gap: 7,
          opacity: disabled || loading ? 0.55 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : icon ? (
        <Ionicons name={icon} size={iconSize} color={fg} />
      ) : null}
      <Text style={{ color: fg, fontWeight: "700", fontSize: fs, letterSpacing: -0.15 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; badge?: number }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const { colors, isDark } = useApp();
  return (
    <View
      style={{
        flexDirection: "row",
        backgroundColor: colors.bgSubtle,
        borderRadius: RADII.sm + 2,
        padding: 4,
        gap: 4,
      }}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => {
              if (!active) {
                tapHaptic("selection");
                onChange(opt.value);
              }
            }}
            style={[
              {
                flex: 1,
                paddingVertical: 9,
                paddingHorizontal: 8,
                borderRadius: RADII.sm - 1,
                alignItems: "center",
                justifyContent: "center",
                flexDirection: "row",
                gap: 5,
                backgroundColor: active ? colors.surface : "transparent",
              },
              active ? getShadow("sm", isDark) : undefined,
            ]}
          >
            <Text
              numberOfLines={1}
              style={{
                color: active ? colors.primary : colors.textMuted,
                fontWeight: active ? "800" : "600",
                fontSize: 12.5,
              }}
            >
              {opt.label}
            </Text>
            {opt.badge != null && opt.badge > 0 ? (
              <View
                style={{
                  minWidth: 18,
                  height: 18,
                  borderRadius: 9,
                  paddingHorizontal: 5,
                  backgroundColor: active ? colors.primary : colors.borderStrong,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ color: "#ffffff", fontSize: 10, fontWeight: "800" }}>
                  {opt.badge > 99 ? "99+" : opt.badge}
                </Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function Chip({
  label,
  active,
  onPress,
  emoji,
  icon,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  emoji?: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { colors } = useApp();
  return (
    <Pressable
      onPress={() => {
        tapHaptic("selection");
        onPress?.();
      }}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingVertical: 8,
        paddingHorizontal: 13,
        borderRadius: RADII.pill,
        backgroundColor: active ? colors.primary : colors.surface,
        borderWidth: 1,
        borderColor: active ? colors.primary : colors.border,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      {icon ? (
        <Ionicons name={icon} size={14} color={active ? "#ffffff" : colors.primary} />
      ) : emoji ? (
        <Text style={{ fontSize: 13.5 }}>{emoji}</Text>
      ) : null}
      <Text
        style={{
          color: active ? "#ffffff" : colors.textSecondary,
          fontWeight: active ? "700" : "600",
          fontSize: 13,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function CategoryTile({
  label,
  icon,
  tintColor,
  tintBg,
  active,
  onPress,
}: {
  label: string;
  icon: string;
  tintColor: string;
  tintBg: string;
  active?: boolean;
  onPress: () => void;
}) {
  const { colors, isDark } = useApp();
  return (
    <Pressable
      onPress={() => {
        tapHaptic("selection");
        onPress();
      }}
      style={({ pressed }) => [
        {
          flex: 1,
          alignItems: "center",
          paddingVertical: 11,
          paddingHorizontal: 6,
          borderRadius: RADII.md - 2,
          backgroundColor: active ? colors.primarySoft : colors.surface,
          borderWidth: 1.5,
          borderColor: active ? colors.primary : colors.border,
          gap: 7,
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
        getShadow("sm", isDark),
      ]}
    >
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 14,
          backgroundColor: active ? colors.primary : tintBg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons
          name={icon as keyof typeof Ionicons.glyphMap}
          size={20}
          color={active ? "#ffffff" : tintColor}
        />
      </View>
      <Text
        numberOfLines={2}
        style={{
          color: active ? colors.primary : colors.text,
          fontSize: 11.5,
          fontWeight: active ? "800" : "600",
          textAlign: "center",
          lineHeight: 14.5,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function Badge({
  label,
  tone = "neutral",
  icon,
}: {
  label: string;
  tone?: "neutral" | "violet" | "ok" | "warn" | "bad" | "info";
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { colors } = useApp();
  const map = {
    neutral: { bg: colors.surfaceSubtle, border: colors.border, text: colors.textSecondary },
    violet: { bg: colors.primarySoft, border: colors.primaryBorder, text: colors.primary },
    ok: { bg: colors.okSoft, border: colors.okBorder, text: colors.ok },
    warn: { bg: colors.warnSoft, border: colors.warnBorder, text: colors.warn },
    bad: { bg: colors.badSoft, border: colors.badBorder, text: colors.bad },
    info: { bg: colors.infoSoft, border: colors.infoBorder, text: colors.info },
  }[tone];

  return (
    <View
      style={{
        backgroundColor: map.bg,
        borderColor: map.border,
        borderWidth: 1,
        borderRadius: RADII.pill,
        paddingVertical: 3.5,
        paddingHorizontal: 9,
        alignSelf: "flex-start",
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
      }}
    >
      {icon ? <Ionicons name={icon} size={11.5} color={map.text} /> : null}
      <Text style={{ color: map.text, fontSize: 11.5, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}

export function IdentityBadge({ status }: { status?: string | null }) {
  if (status === "verified") return <Badge label="ID Verified" tone="ok" icon="shield-checkmark" />;
  if (status === "pending_review") return <Badge label="ID Under Review" tone="warn" icon="time" />;
  return <Badge label="ID Not Reviewed" tone="neutral" icon="shield-outline" />;
}

export function Notice({
  title,
  body,
  tone = "info",
}: {
  title?: string;
  body: string;
  tone?: "info" | "violet" | "ok" | "warn" | "bad";
}) {
  const { colors } = useApp();
  const map = {
    info: { bg: colors.infoSoft, border: colors.infoBorder, text: colors.info, icon: "information-circle" as const },
    violet: { bg: colors.primarySoft, border: colors.primaryBorder, text: colors.primary, icon: "sparkles" as const },
    ok: { bg: colors.okSoft, border: colors.okBorder, text: colors.ok, icon: "checkmark-circle" as const },
    warn: { bg: colors.warnSoft, border: colors.warnBorder, text: colors.warn, icon: "alert-circle" as const },
    bad: { bg: colors.badSoft, border: colors.badBorder, text: colors.bad, icon: "close-circle" as const },
  }[tone];

  return (
    <View
      style={{
        backgroundColor: map.bg,
        borderColor: map.border,
        borderWidth: 1,
        borderLeftWidth: 3.5,
        borderLeftColor: map.text,
        borderRadius: RADII.sm,
        padding: 12,
        flexDirection: "row",
        gap: 10,
        alignItems: "flex-start",
      }}
    >
      <Ionicons name={map.icon} size={18} color={map.text} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, gap: 3 }}>
        {title ? <Text style={{ color: map.text, fontWeight: "800", fontSize: 13 }}>{title}</Text> : null}
        <Text style={{ color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 }}>{body}</Text>
      </View>
    </View>
  );
}

export function FieldInput({
  label,
  hint,
  error,
  leadingIcon,
  prefix,
  ...props
}: TextInputProps & {
  label?: string;
  hint?: string;
  error?: string;
  leadingIcon?: keyof typeof Ionicons.glyphMap;
  prefix?: string;
}) {
  const { colors } = useApp();
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <Text style={{ color: colors.text, fontWeight: "700", fontSize: 13.5, letterSpacing: -0.1 }}>{label}</Text>
      ) : null}
      <View
        style={{
          flexDirection: "row",
          alignItems: props.multiline ? "flex-start" : "center",
          backgroundColor: colors.inputBg,
          borderColor: error ? colors.bad : focused ? colors.primary : colors.border,
          borderWidth: focused ? 1.5 : 1,
          borderRadius: RADII.sm + 2,
          paddingHorizontal: 13,
          minHeight: props.multiline ? 104 : 48,
          gap: 8,
        }}
      >
        {leadingIcon ? (
          <Ionicons
            name={leadingIcon}
            size={18}
            color={focused ? colors.primary : colors.textMuted}
            style={{ marginTop: props.multiline ? 14 : 0 }}
          />
        ) : null}
        {prefix ? (
          <View
            style={{
              paddingRight: 8,
              borderRightWidth: 1,
              borderRightColor: colors.border,
              paddingVertical: 4,
            }}
          >
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 14.5 }}>{prefix}</Text>
          </View>
        ) : null}
        <TextInput
          placeholderTextColor={colors.placeholder}
          {...props}
          onFocus={(e) => {
            setFocused(true);
            props.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            props.onBlur?.(e);
          }}
          style={[
            {
              flex: 1,
              paddingVertical: 12,
              color: colors.text,
              fontSize: 15,
              textAlignVertical: props.multiline ? "top" : "center",
            },
            props.style,
          ]}
        />
      </View>
      {error ? (
        <Text style={{ color: colors.bad, fontSize: 12, fontWeight: "600" }}>{error}</Text>
      ) : hint ? (
        <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17 }}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function Avatar({
  userId,
  name,
  hasAvatar,
  size = 44,
  verified,
}: {
  userId: string;
  name?: string | null;
  hasAvatar?: boolean;
  size?: number;
  verified?: boolean;
}) {
  const { colors } = useApp();
  const initials =
    (name || "P")
      .replace(/^\[DEMO\]\s*/i, "")
      .split(/\s+/)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase() || "")
      .join("") || "P";

  return (
    <View style={{ width: size, height: size, position: "relative" }}>
      {hasAvatar ? (
        <Image
          source={{ uri: fileUrl(`/files/worker-avatar/${userId}`), headers: fileAuthHeaders() }}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            borderWidth: 2,
            borderColor: colors.primaryBorder,
          }}
          contentFit="cover"
        />
      ) : (
        <LinearGradient
          colors={colors.gradientPrimary}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: "#ffffff", fontWeight: "800", fontSize: size * 0.36 }}>{initials}</Text>
        </LinearGradient>
      )}
      {verified ? (
        <View
          style={{
            position: "absolute",
            right: -1,
            bottom: -1,
            width: Math.max(16, size * 0.32),
            height: Math.max(16, size * 0.32),
            borderRadius: 99,
            backgroundColor: colors.ok,
            borderWidth: 2,
            borderColor: colors.surface,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Ionicons name="checkmark" size={Math.max(10, size * 0.18)} color="#ffffff" />
        </View>
      ) : null}
    </View>
  );
}

export function BookingStepper({ status }: { status: string }) {
  const { colors } = useApp();
  const steps = [
    { key: "awarded", label: "Hired" },
    { key: "in_progress", label: "Started" },
    { key: "completion_requested", label: "Confirming" },
    { key: "completed", label: "Completed" },
  ];
  const activeIdx = Math.max(0, steps.findIndex((s) => s.key === status));

  return (
    <View style={{ paddingVertical: 4 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        {steps.map((s, i) => {
          const done = activeIdx >= i;
          const isCurrent = activeIdx === i;
          const isCompletedFinal = status === "completed";
          const fill = isCompletedFinal ? colors.ok : colors.primary;
          return (
            <React.Fragment key={s.key}>
              {i > 0 && (
                <View
                  style={{
                    flex: 1,
                    height: 3,
                    borderRadius: 2,
                    backgroundColor: activeIdx >= i ? fill : colors.border,
                    marginBottom: 20,
                  }}
                />
              )}
              <View style={{ alignItems: "center", gap: 6, width: 64 }}>
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: done ? fill : colors.surfaceSubtle,
                    borderWidth: isCurrent ? 3 : 1.5,
                    borderColor: done ? (isCurrent ? colors.primaryBorder : fill) : colors.border,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {done ? (
                    <Ionicons name="checkmark" size={14} color="#ffffff" />
                  ) : (
                    <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: "800" }}>{i + 1}</Text>
                  )}
                </View>
                <Text
                  numberOfLines={1}
                  style={{
                    color: done ? colors.text : colors.textMuted,
                    fontSize: 11,
                    fontWeight: isCurrent || done ? "800" : "500",
                  }}
                >
                  {s.label}
                </Text>
              </View>
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

export function SectionHeader({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useApp();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
      <Text style={{ color: colors.text, fontWeight: "800", fontSize: 16.5, letterSpacing: -0.3 }}>{title}</Text>
      {actionLabel && onAction ? (
        <Pressable onPress={() => { tapHaptic("selection"); onAction(); }}>
          <Text style={{ color: colors.primary, fontWeight: "700", fontSize: 13 }}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function MenuRow({
  icon,
  iconColor,
  iconBg,
  title,
  subtitle,
  rightText,
  onPress,
  showBorder = true,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  iconBg?: string;
  title: string;
  subtitle?: string;
  rightText?: string;
  onPress: () => void;
  showBorder?: boolean;
  danger?: boolean;
}) {
  const { colors } = useApp();
  const fg = danger ? colors.bad : iconColor || colors.primary;
  const bg = danger ? colors.badSoft : iconBg || colors.primarySoft;

  return (
    <Pressable
      onPress={() => {
        tapHaptic("light");
        onPress();
      }}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 13,
        paddingHorizontal: 14,
        borderBottomWidth: showBorder ? 1 : 0,
        borderBottomColor: colors.border,
        backgroundColor: pressed ? colors.surfaceSubtle : "transparent",
      })}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 11,
          backgroundColor: bg,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons name={icon} size={19} color={fg} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: danger ? colors.bad : colors.text, fontWeight: "700", fontSize: 14.5 }}>{title}</Text>
        {subtitle ? <Text style={{ color: colors.textMuted, fontSize: 12 }}>{subtitle}</Text> : null}
      </View>
      {rightText ? (
        <Text style={{ color: colors.textMuted, fontSize: 12.5, fontWeight: "600" }}>{rightText}</Text>
      ) : null}
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export function SkeletonCard() {
  const { colors } = useApp();
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 750, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.45, duration: 750, useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={{
        opacity: pulse,
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: RADII.md,
        padding: 16,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <View style={{ width: 96, height: 22, borderRadius: 99, backgroundColor: colors.bgSubtle }} />
        <View style={{ width: 76, height: 22, borderRadius: 8, backgroundColor: colors.bgSubtle }} />
      </View>
      <View style={{ width: "84%", height: 18, borderRadius: 6, backgroundColor: colors.bgSubtle }} />
      <View style={{ width: "62%", height: 14, borderRadius: 6, backgroundColor: colors.bgSubtle }} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ width: 88, height: 22, borderRadius: 99, backgroundColor: colors.bgSubtle }} />
        <View style={{ width: 110, height: 22, borderRadius: 99, backgroundColor: colors.bgSubtle }} />
      </View>
    </Animated.View>
  );
}

export function EmptyState({
  icon = "sparkles-outline",
  title,
  body,
  actionLabel,
  onAction,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useApp();
  return (
    <Card style={{ alignItems: "center", paddingVertical: 32, paddingHorizontal: 20 }}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 18,
          backgroundColor: colors.primarySoft,
          borderWidth: 1,
          borderColor: colors.primaryBorder,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 4,
        }}
      >
        <Ionicons name={icon} size={26} color={colors.primary} />
      </View>
      <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800", textAlign: "center", letterSpacing: -0.2 }}>
        {title}
      </Text>
      <Text style={{ color: colors.textMuted, fontSize: 13.5, textAlign: "center", lineHeight: 20 }}>{body}</Text>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} size="sm" style={{ marginTop: 8 }} />
      ) : null}
    </Card>
  );
}

export function BottomSheetModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useApp();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1, justifyContent: "flex-end" }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Pressable style={styles.sheetBackdrop} onPress={onClose} />
        <View style={[styles.sheetContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={{ alignItems: "center", paddingTop: 10, paddingBottom: 4 }}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong }} />
          </View>
          <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
            <Text style={{ color: colors.text, fontWeight: "800", fontSize: 17, flex: 1, letterSpacing: -0.2 }}>
              {title}
            </Text>
            <Pressable
              onPress={() => {
                tapHaptic("light");
                onClose();
              }}
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: colors.surfaceSubtle,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons name="close" size={18} color={colors.textMuted} />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: Math.max(insets.bottom, 16) + 20 }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(12, 10, 26, 0.55)",
  },
  sheetContainer: {
    maxHeight: "88%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
});
