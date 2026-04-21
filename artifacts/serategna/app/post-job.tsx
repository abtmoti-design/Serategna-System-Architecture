import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import { useJobs, type JobCategory } from "@/context/JobContext";
import { useLang } from "@/context/LanguageContext";

const CATEGORIES: { key: JobCategory; icon: string; label: string }[] = [
  { key: "plumbing", icon: "droplet", label: "Plumbing" },
  { key: "electrical", icon: "zap", label: "Electrical" },
  { key: "cleaning", icon: "wind", label: "Cleaning" },
  { key: "construction", icon: "tool", label: "Construction" },
  { key: "driving", icon: "truck", label: "Driving" },
  { key: "cooking", icon: "coffee", label: "Cooking" },
  { key: "gardening", icon: "feather", label: "Gardening" },
  { key: "moving", icon: "package", label: "Moving" },
  { key: "security", icon: "shield", label: "Security" },
  { key: "other", icon: "briefcase", label: "Other" },
];

export default function PostJobScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { createJob } = useJobs();
  const { t } = useLang();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<JobCategory>("plumbing");
  const [price, setPrice] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (!title || !description || !price || !address) {
      setError("Please fill in all fields");
      return;
    }
    setLoading(true);
    setError("");
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const job = await createJob({
        title,
        description,
        category,
        price: parseInt(price),
        location: { lat: 9.0245, lng: 38.7468, address },
      });
      router.push({ pathname: "/job-detail", params: { id: job.id } });
    } catch {
      setError("Failed to post job");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16),
            backgroundColor: colors.background,
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>{t("job.request")}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 40) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.form}>
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.foreground }]}>{t("job.title")}</Text>
            <View style={[styles.inputRow, { borderColor: colors.border, backgroundColor: colors.card }]}>
              <Feather name="edit-2" size={16} color={colors.mutedForeground} />
              <TextInput
                style={[styles.input, { color: colors.foreground }]}
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Fix kitchen sink leak"
                placeholderTextColor={colors.mutedForeground}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.foreground }]}>{t("job.category")}</Text>
            <View style={styles.catGrid}>
              {CATEGORIES.map((cat) => (
                <Pressable
                  key={cat.key}
                  style={[
                    styles.catBtn,
                    {
                      borderColor: category === cat.key ? colors.primary : colors.border,
                      backgroundColor: category === cat.key ? `${colors.primary}12` : colors.card,
                    },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setCategory(cat.key);
                  }}
                >
                  <Feather name={cat.icon as any} size={18} color={category === cat.key ? colors.primary : colors.mutedForeground} />
                  <Text style={[styles.catLabel, { color: category === cat.key ? colors.primary : colors.mutedForeground }]}>
                    {cat.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.foreground }]}>{t("job.description")}</Text>
            <View style={[styles.textAreaContainer, { borderColor: colors.border, backgroundColor: colors.card }]}>
              <TextInput
                style={[styles.textArea, { color: colors.foreground }]}
                value={description}
                onChangeText={setDescription}
                placeholder="Describe the job in detail..."
                placeholderTextColor={colors.mutedForeground}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={[styles.label, { color: colors.foreground }]}>{t("job.budget")}</Text>
              <View style={[styles.inputRow, { borderColor: colors.border, backgroundColor: colors.card }]}>
                <Text style={[styles.currency, { color: colors.primary }]}>ETB</Text>
                <TextInput
                  style={[styles.input, { color: colors.foreground }]}
                  value={price}
                  onChangeText={(v) => setPrice(v.replace(/[^0-9]/g, ""))}
                  placeholder="500"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="number-pad"
                />
              </View>
            </View>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.foreground }]}>{t("job.location")}</Text>
            <View style={[styles.inputRow, { borderColor: colors.border, backgroundColor: colors.card }]}>
              <Feather name="map-pin" size={16} color={colors.mutedForeground} />
              <TextInput
                style={[styles.input, { color: colors.foreground }]}
                value={address}
                onChangeText={setAddress}
                placeholder="Enter address or neighborhood"
                placeholderTextColor={colors.mutedForeground}
              />
            </View>
          </View>

          {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}

          {/* Price Breakdown Preview */}
          {price ? (
            <View style={[styles.preview, { backgroundColor: colors.muted, borderRadius: 14 }]}>
              <Text style={[styles.previewTitle, { color: colors.mutedForeground }]}>Payment Breakdown</Text>
              {[
                { label: "Worker receives (87%)", amount: Math.round(parseInt(price || "0") * 0.87) },
                { label: "Platform fee (8%)", amount: Math.round(parseInt(price || "0") * 0.08) },
                { label: "Agent commission (2%)", amount: Math.round(parseInt(price || "0") * 0.02) },
                { label: "Tax (3%)", amount: Math.round(parseInt(price || "0") * 0.03) },
              ].map((item) => (
                <View key={item.label} style={styles.previewRow}>
                  <Text style={[styles.previewLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
                  <Text style={[styles.previewAmount, { color: colors.foreground }]}>
                    {item.amount.toLocaleString()} ETB
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          <Pressable
            style={[styles.submitBtn, { backgroundColor: colors.primary, opacity: loading ? 0.7 : 1 }]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Feather name="check" size={18} color="#fff" />
                <Text style={styles.submitBtnText}>{t("general.submit")}</Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontFamily: "Inter_700Bold", fontSize: 20, flex: 1, textAlign: "center" },
  content: { paddingHorizontal: 20, paddingTop: 20 },
  form: { gap: 20 },
  field: { gap: 8 },
  label: { fontFamily: "Inter_600SemiBold", fontSize: 14 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 52,
  },
  input: { flex: 1, fontFamily: "Inter_400Regular", fontSize: 16 },
  currency: { fontFamily: "Inter_700Bold", fontSize: 15 },
  textAreaContainer: {
    borderWidth: 1.5,
    borderRadius: 12,
    padding: 14,
    minHeight: 100,
  },
  textArea: { fontFamily: "Inter_400Regular", fontSize: 15, lineHeight: 22 },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  catBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  catLabel: { fontFamily: "Inter_500Medium", fontSize: 13 },
  row: { flexDirection: "row", gap: 12 },
  error: { fontFamily: "Inter_500Medium", fontSize: 14, textAlign: "center" },
  preview: { padding: 14, gap: 8 },
  previewTitle: { fontFamily: "Inter_600SemiBold", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 },
  previewRow: { flexDirection: "row", justifyContent: "space-between" },
  previewLabel: { fontFamily: "Inter_400Regular", fontSize: 13 },
  previewAmount: { fontFamily: "Inter_600SemiBold", fontSize: 13 },
  submitBtn: {
    height: 56,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 20,
  },
  submitBtnText: { fontFamily: "Inter_700Bold", fontSize: 17, color: "#fff" },
});
