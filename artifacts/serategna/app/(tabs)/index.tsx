import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { JobCard } from "@/components/JobCard";
import { TrustScoreBadge } from "@/components/TrustScoreBadge";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { useJobs } from "@/context/JobContext";
import { useLang } from "@/context/LanguageContext";

const CATEGORIES = ["All", "Plumbing", "Electrical", "Cleaning", "Construction", "Driving", "Moving"];

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { jobs, refreshJobs } = useJobs();
  const { t } = useLang();
  const [selectedCat, setSelectedCat] = useState("All");
  const [refreshing, setRefreshing] = useState(false);

  const filtered = jobs.filter(
    (j) =>
      selectedCat === "All" ||
      j.category.toLowerCase() === selectedCat.toLowerCase()
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refreshJobs();
    setRefreshing(false);
  };

  if (!user) return null;

  const isWorker = user.role === "worker";
  const isEmployer = user.role === "employer";
  const isAgent = user.role === "agent";

  const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening";

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.container,
        {
          paddingTop: insets.top + (Platform.OS === "web" ? 67 : 16),
          paddingBottom: insets.bottom + (Platform.OS === "web" ? 34 : 100),
        },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.greetingGroup}>
          <Text style={[styles.greeting, { color: colors.mutedForeground }]}>{greeting},</Text>
          <Text style={[styles.name, { color: colors.foreground }]}>{user.name.split(" ")[0]}</Text>
        </View>
        <Pressable
          onPress={() => router.push("/profile")}
          style={({ pressed }) => [
            styles.avatarBtn,
            { backgroundColor: `${colors.primary}20`, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[styles.avatarText, { color: colors.primary }]}>
            {user.name.charAt(0)}
          </Text>
        </Pressable>
      </View>

      {/* Trust / Wallet Card */}
      <View style={[styles.statsCard, { backgroundColor: colors.primary }]}>
        <View style={styles.statsLeft}>
          <Text style={styles.statsLabel}>
            {isWorker ? "Trust Score" : isEmployer ? "Wallet Balance" : "Commission Earned"}
          </Text>
          <Text style={styles.statsValue}>
            {isWorker
              ? user.trustScore
              : `${user.walletBalance.toLocaleString()} ETB`}
          </Text>
          {isWorker && (
            <View style={styles.statsSubRow}>
              <Feather name="star" size={13} color="rgba(255,255,255,0.8)" />
              <Text style={styles.statsSub}>{user.rating} rating · {user.completedJobs} jobs</Text>
            </View>
          )}
        </View>
        {isWorker && <TrustScoreBadge score={user.trustScore} size="lg" showLabel={false} />}
        {!isWorker && (
          <View style={[styles.walletIcon, { backgroundColor: "rgba(255,255,255,0.2)" }]}>
            <Feather name={isEmployer ? "credit-card" : "award"} size={28} color="#fff" />
          </View>
        )}
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        {isWorker && (
          <Pressable
            style={[styles.quickBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => router.push("/job-feed")}
          >
            <View style={[styles.quickIcon, { backgroundColor: `${colors.primary}15` }]}>
              <Feather name="search" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.quickLabel, { color: colors.foreground }]}>Find Jobs</Text>
          </Pressable>
        )}
        {isEmployer && (
          <Pressable
            style={[styles.quickBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => router.push("/post-job")}
          >
            <View style={[styles.quickIcon, { backgroundColor: `${colors.accent}20` }]}>
              <Feather name="plus-circle" size={20} color={colors.accent} />
            </View>
            <Text style={[styles.quickLabel, { color: colors.foreground }]}>{t("job.request")}</Text>
          </Pressable>
        )}
        {isAgent && (
          <Pressable
            style={[styles.quickBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => router.push("/register-worker")}
          >
            <View style={[styles.quickIcon, { backgroundColor: "#7C3AED20" }]}>
              <Feather name="user-plus" size={20} color="#7C3AED" />
            </View>
            <Text style={[styles.quickLabel, { color: colors.foreground }]}>{t("agent.register_worker")}</Text>
          </Pressable>
        )}
        <Pressable
          style={[styles.quickBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => router.push("/(tabs)/chat")}
        >
          <View style={[styles.quickIcon, { backgroundColor: `${colors.info}20` }]}>
            <Feather name="message-circle" size={20} color={colors.info} />
          </View>
          <Text style={[styles.quickLabel, { color: colors.foreground }]}>Chat</Text>
        </Pressable>
        <Pressable
          style={[styles.quickBtn, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => router.push("/(tabs)/wallet")}
        >
          <View style={[styles.quickIcon, { backgroundColor: `${colors.success}20` }]}>
            <Feather name="credit-card" size={20} color={colors.success} />
          </View>
          <Text style={[styles.quickLabel, { color: colors.foreground }]}>Wallet</Text>
        </Pressable>
      </View>

      {/* Category Filter */}
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
        {isWorker ? t("job.nearby") : isEmployer ? "Recent Jobs" : "Worker Activity"}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll} contentContainerStyle={styles.catContent}>
        {CATEGORIES.map((cat) => (
          <Pressable
            key={cat}
            style={[
              styles.catChip,
              {
                backgroundColor: selectedCat === cat ? colors.primary : colors.card,
                borderColor: selectedCat === cat ? colors.primary : colors.border,
              },
            ]}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setSelectedCat(cat);
            }}
          >
            <Text
              style={[
                styles.catText,
                { color: selectedCat === cat ? "#fff" : colors.mutedForeground },
              ]}
            >
              {cat}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Jobs List */}
      <View style={styles.jobsList}>
        {filtered.length === 0 ? (
          <View style={styles.emptyState}>
            <Feather name="briefcase" size={40} color={colors.border} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>{t("job.no_jobs")}</Text>
          </View>
        ) : (
          filtered.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              onPress={() => router.push({ pathname: "/job-detail", params: { id: job.id } })}
            />
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { paddingHorizontal: 20, gap: 20 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  greetingGroup: { gap: 2 },
  greeting: { fontFamily: "Inter_400Regular", fontSize: 14 },
  name: { fontFamily: "Inter_700Bold", fontSize: 24, letterSpacing: -0.5 },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontFamily: "Inter_700Bold", fontSize: 18 },
  statsCard: {
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 110,
  },
  statsLeft: { gap: 6 },
  statsLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    color: "rgba(255,255,255,0.75)",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  statsValue: {
    fontFamily: "Inter_700Bold",
    fontSize: 32,
    color: "#fff",
    letterSpacing: -1,
  },
  statsSubRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  statsSub: { fontFamily: "Inter_400Regular", fontSize: 12, color: "rgba(255,255,255,0.75)" },
  walletIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  quickActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  quickBtn: {
    flex: 1,
    minWidth: "45%",
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
    alignItems: "flex-start",
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  quickLabel: {
    fontFamily: "Inter_600SemiBold",
    fontSize: 13,
  },
  sectionTitle: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
    letterSpacing: -0.3,
    marginBottom: -8,
  },
  catScroll: { marginHorizontal: -20 },
  catContent: { paddingHorizontal: 20, gap: 8 },
  catChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  catText: { fontFamily: "Inter_500Medium", fontSize: 13 },
  jobsList: { gap: 12, paddingBottom: 20 },
  emptyState: {
    alignItems: "center",
    gap: 12,
    paddingVertical: 48,
  },
  emptyText: { fontFamily: "Inter_500Medium", fontSize: 15 },
});
