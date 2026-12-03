import React, { useEffect, useState } from "react";
import { ScrollView, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { api } from "@/api/client";
import { useApp } from "@/context/AppContext";
import {
  BottomSheetModal,
  Button,
  Card,
  FieldInput,
  MenuRow,
  Notice,
  SegmentedControl,
} from "@/components/ui";

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const {
    colors,
    locale,
    setLocale,
    themeMode,
    setThemeMode,
    user,
    signOut,
    refreshBootstrap,
    showToast,
  } = useApp();

  const [displayName, setDisplayName] = useState(user?.display_name || "");
  const [prefs, setPrefs] = useState({ in_app: true, push: true, whatsapp: false });
  const [editNameOpen, setEditNameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDisplayName(user?.display_name || "");
    if (!user) return;
    void api
      .getAccount()
      .then((res) => setPrefs(res.prefs))
      .catch(() => undefined);
  }, [user]);

  const handleSaveName = async () => {
    const trimmed = displayName.trim();
    if (trimmed.length < 2) {
      showToast("Name must be at least 2 characters.", "error");
      return;
    }
    setBusy(true);
    try {
      await api.updateAccount({ displayName: trimmed });
      await refreshBootstrap();
      setEditNameOpen(false);
      showToast("Name updated.");
    } catch (e: any) {
      showToast(e?.message || "Could not save name.", "error");
    } finally {
      setBusy(false);
    }
  };

  const togglePref = async (key: "in_app" | "push" | "whatsapp", value: boolean) => {
    const prev = prefs;
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    try {
      await api.updateAccount({ prefs: next });
      showToast("Notification preference saved.");
    } catch {
      setPrefs(prev);
      showToast("Could not update preference.", "error");
    }
  };

  const handleDeleteAccount = async () => {
    setBusy(true);
    try {
      const res = await api.deleteAccount(deleteConfirm);
      setDeleteOpen(false);
      await signOut();
      showToast(res.message);
    } catch (e: any) {
      showToast(e?.message || "Could not delete account.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 15, gap: 14, paddingBottom: Math.max(insets.bottom, 20) + 28 }}
    >
      {/* Profile Identity (Signed-In Only) */}
      {user && (
        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: "800", letterSpacing: 0.8, paddingHorizontal: 4 }}>
            PROFILE DETAILS
          </Text>
          <Card style={{ padding: 0, overflow: "hidden" }}>
            <MenuRow
              icon="create-outline"
              title="Display Name"
              rightText={user.display_name || "Set name"}
              onPress={() => {
                setDisplayName(user.display_name || "");
                setEditNameOpen(true);
              }}
              showBorder={false}
            />
          </Card>
        </View>
      )}

      {/* Language & Appearance */}
      <View style={{ gap: 8 }}>
        <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: "800", letterSpacing: 0.8, paddingHorizontal: 4 }}>
          LANGUAGE & APPEARANCE
        </Text>
        <Card>
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name="language-outline" size={16} color={colors.primary} />
              <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: "800" }}>Language (زبان)</Text>
            </View>
            <SegmentedControl
              value={locale}
              onChange={(next) => {
                void setLocale(next);
              }}
              options={[
                { value: "en", label: "English" },
                { value: "ur", label: "اردو (RTL)" },
              ]}
            />
          </View>

          <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 2 }} />

          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Ionicons name="contrast-outline" size={16} color={colors.primary} />
              <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: "800" }}>Theme</Text>
            </View>
            <SegmentedControl
              value={themeMode}
              onChange={(next) => {
                void setThemeMode(next);
              }}
              options={[
                { value: "dark", label: "Obsidian Dark" },
                { value: "light", label: "Daylight" },
                { value: "system", label: "System" },
              ]}
            />
          </View>
        </Card>
      </View>

      {/* Notification Alerts (Signed-In Only) */}
      {user && (
        <View style={{ gap: 8 }}>
          <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: "800", letterSpacing: 0.8, paddingHorizontal: 4 }}>
            NOTIFICATIONS
          </Text>
          <Card>
            <View style={{ gap: 14 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>Mobile Push Alerts</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>Instant alerts for quotes, messages & nearby work</Text>
                </View>
                <Switch
                  value={prefs.push}
                  onValueChange={(v) => togglePref("push", v)}
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                />
              </View>
              <View style={{ height: 1, backgroundColor: colors.border }} />
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>In-App Alerts</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>Badges & activity feed updates</Text>
                </View>
                <Switch
                  value={prefs.in_app}
                  onValueChange={(v) => togglePref("in_app", v)}
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                />
              </View>
              <View style={{ height: 1, backgroundColor: colors.border }} />
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: "700" }}>WhatsApp Opt-In</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>Optional WhatsApp updates</Text>
                </View>
                <Switch
                  value={prefs.whatsapp}
                  onValueChange={(v) => togglePref("whatsapp", v)}
                  trackColor={{ true: colors.primary, false: colors.borderStrong }}
                />
              </View>
            </View>
          </Card>
        </View>
      )}

      {/* Account Data / Danger Zone */}
      {user && (
        <View style={{ gap: 8, marginTop: 4 }}>
          <Text style={{ color: colors.textMuted, fontSize: 11.5, fontWeight: "800", letterSpacing: 0.8, paddingHorizontal: 4 }}>
            DATA & PRIVACY
          </Text>
          <Card style={{ padding: 0, overflow: "hidden" }}>
            <MenuRow
              icon="trash-outline"
              title="Delete & Anonymize Account"
              subtitle="Permanently remove phone, photos & identity documents"
              danger
              showBorder={false}
              onPress={() => setDeleteOpen(true)}
            />
          </Card>
        </View>
      )}

      {/* Edit Display Name Sheet */}
      <BottomSheetModal visible={editNameOpen} title="Update Display Name" onClose={() => setEditNameOpen(false)}>
        <FieldInput label="Full Name" value={displayName} onChangeText={setDisplayName} maxLength={60} />
        <Button label="Save Name" loading={busy} onPress={handleSaveName} />
      </BottomSheetModal>

      {/* Delete Account Sheet */}
      <BottomSheetModal visible={deleteOpen} title="Delete & Anonymize Account" onClose={() => setDeleteOpen(false)}>
        <Notice
          tone="bad"
          body="This permanently removes your phone number, name, photos, identity documents, and addresses. Blocked if you have an active booking."
        />
        <FieldInput
          label='Type "DELETE" to confirm'
          value={deleteConfirm}
          onChangeText={setDeleteConfirm}
          placeholder="DELETE"
        />
        <Button label="Permanently Delete Account" variant="danger" loading={busy} onPress={handleDeleteAccount} />
      </BottomSheetModal>
    </ScrollView>
  );
}
