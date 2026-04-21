import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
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
import { useAuth, type UserRole } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { LANGUAGES } from "@/constants/i18n";

type Step = "language" | "role" | "phone" | "otp" | "fayda";

export default function OnboardingScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { t, language, setLanguage } = useLang();
  const { login, verifyFayda } = useAuth();

  const [step, setStep] = useState<Step>("language");
  const [role, setRole] = useState<UserRole>("worker");
  const [phone, setPhone] = useState("+251");
  const [otp, setOtp] = useState("");
  const [faydaId, setFaydaId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const slideAnim = useRef(new Animated.Value(0)).current;

  const animateIn = () => {
    slideAnim.setValue(30);
    Animated.spring(slideAnim, { toValue: 0, useNativeDriver: true }).start();
  };

  const goTo = (s: Step) => {
    animateIn();
    setStep(s);
    setError("");
  };

  const handleLogin = async () => {
    setLoading(true);
    setError("");
    try {
      await login(phone, otp, role);
      goTo("fayda");
    } catch {
      setError("Invalid OTP. Try 123456");
    } finally {
      setLoading(false);
    }
  };

  const handleFayda = async () => {
    setLoading(true);
    setError("");
    try {
      const ok = await verifyFayda(faydaId);
      if (ok) {
        router.replace("/(tabs)");
      } else {
        setError("Invalid Fayda ID");
      }
    } catch {
      setError("Verification failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSkipFayda = () => {
    router.replace("/(tabs)");
  };

  const roleOptions: { role: UserRole; icon: string; color: string }[] = [
    { role: "worker", icon: "briefcase", color: colors.primary },
    { role: "employer", icon: "users", color: colors.accent },
    { role: "agent", icon: "award", color: "#7C3AED" },
  ];

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + (Platform.OS === "web" ? 67 : 20), paddingBottom: insets.bottom + 40 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ transform: [{ translateY: slideAnim }] }}>
          {step === "language" && (
            <View style={styles.step}>
              <View style={[styles.logoMark, { backgroundColor: `${colors.primary}20` }]}>
                <Feather name="briefcase" size={32} color={colors.primary} />
              </View>
              <Text style={[styles.appName, { color: colors.foreground }]}>ሰራተኛ</Text>
              <Text style={[styles.appNameLatin, { color: colors.primary }]}>Serategna</Text>
              <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
                {t("auth.tagline")}
              </Text>

              <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
                Choose Language / ቋንቋ ምረጥ
              </Text>

              <View style={styles.langGrid}>
                {LANGUAGES.map((lang) => (
                  <Pressable
                    key={lang.code}
                    style={[
                      styles.langBtn,
                      {
                        borderColor: language === lang.code ? colors.primary : colors.border,
                        backgroundColor: language === lang.code ? `${colors.primary}12` : colors.card,
                      },
                    ]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setLanguage(lang.code);
                    }}
                  >
                    <Text style={styles.langFlag}>{lang.flag}</Text>
                    <Text style={[styles.langNative, { color: language === lang.code ? colors.primary : colors.foreground }]}>
                      {lang.nativeLabel}
                    </Text>
                    <Text style={[styles.langEnglish, { color: colors.mutedForeground }]}>
                      {lang.label}
                    </Text>
                    {language === lang.code && (
                      <View style={[styles.langCheck, { backgroundColor: colors.primary }]}>
                        <Feather name="check" size={10} color="#fff" />
                      </View>
                    )}
                  </Pressable>
                ))}
              </View>

              <Pressable style={[styles.primaryBtn, { backgroundColor: colors.primary }]} onPress={() => goTo("role")}>
                <Text style={styles.primaryBtnText}>{t("auth.continue")}</Text>
                <Feather name="arrow-right" size={18} color="#fff" />
              </Pressable>
            </View>
          )}

          {step === "role" && (
            <View style={styles.step}>
              <Pressable onPress={() => goTo("language")} style={styles.backBtn}>
                <Feather name="arrow-left" size={20} color={colors.mutedForeground} />
              </Pressable>

              <Text style={[styles.heading, { color: colors.foreground }]}>{t("auth.role.select")}</Text>

              <View style={styles.roleGrid}>
                {roleOptions.map((opt) => (
                  <Pressable
                    key={opt.role}
                    style={[
                      styles.roleCard,
                      {
                        borderColor: role === opt.role ? opt.color : colors.border,
                        backgroundColor: role === opt.role ? `${opt.color}10` : colors.card,
                        borderWidth: role === opt.role ? 2 : 1,
                      },
                    ]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setRole(opt.role);
                    }}
                  >
                    <View style={[styles.roleIcon, { backgroundColor: `${opt.color}20` }]}>
                      <Feather name={opt.icon as any} size={28} color={opt.color} />
                    </View>
                    <Text style={[styles.roleLabel, { color: colors.foreground }]}>{t(`auth.role.${opt.role}`)}</Text>
                    <Text style={[styles.roleDesc, { color: colors.mutedForeground }]}>
                      {t(`auth.role.${opt.role}.desc`)}
                    </Text>
                    {role === opt.role && (
                      <View style={[styles.checkMark, { backgroundColor: opt.color }]}>
                        <Feather name="check" size={12} color="#fff" />
                      </View>
                    )}
                  </Pressable>
                ))}
              </View>

              <Pressable style={[styles.primaryBtn, { backgroundColor: colors.primary }]} onPress={() => goTo("phone")}>
                <Text style={styles.primaryBtnText}>{t("auth.continue")}</Text>
                <Feather name="arrow-right" size={18} color="#fff" />
              </Pressable>
            </View>
          )}

          {step === "phone" && (
            <View style={styles.step}>
              <Pressable onPress={() => goTo("role")} style={styles.backBtn}>
                <Feather name="arrow-left" size={20} color={colors.mutedForeground} />
              </Pressable>

              <Text style={[styles.heading, { color: colors.foreground }]}>{t("auth.phone")}</Text>
              <Text style={[styles.subheading, { color: colors.mutedForeground }]}>
                We'll send a verification code
              </Text>

              <View style={[styles.inputContainer, { borderColor: colors.border, backgroundColor: colors.card }]}>
                <Feather name="phone" size={18} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.input, { color: colors.foreground }]}
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  placeholder={t("auth.phone.placeholder")}
                  placeholderTextColor={colors.mutedForeground}
                  autoFocus
                />
              </View>

              {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}

              <Pressable
                style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  goTo("otp");
                }}
              >
                <Text style={styles.primaryBtnText}>Send OTP</Text>
                <Feather name="arrow-right" size={18} color="#fff" />
              </Pressable>
            </View>
          )}

          {step === "otp" && (
            <View style={styles.step}>
              <Pressable onPress={() => goTo("phone")} style={styles.backBtn}>
                <Feather name="arrow-left" size={20} color={colors.mutedForeground} />
              </Pressable>

              <Text style={[styles.heading, { color: colors.foreground }]}>{t("auth.otp")}</Text>
              <Text style={[styles.subheading, { color: colors.mutedForeground }]}>
                {t("auth.otp.sent")} {phone}
              </Text>

              <View style={[styles.inputContainer, { borderColor: colors.border, backgroundColor: colors.card }]}>
                <Feather name="key" size={18} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.input, { color: colors.foreground }]}
                  value={otp}
                  onChangeText={setOtp}
                  keyboardType="number-pad"
                  placeholder="6-digit code (use 123456)"
                  placeholderTextColor={colors.mutedForeground}
                  maxLength={6}
                  autoFocus
                />
              </View>

              {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}

              <Pressable
                style={[styles.primaryBtn, { backgroundColor: colors.primary, opacity: loading ? 0.7 : 1 }]}
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Text style={styles.primaryBtnText}>{t("auth.verify")}</Text>
                    <Feather name="arrow-right" size={18} color="#fff" />
                  </>
                )}
              </Pressable>
            </View>
          )}

          {step === "fayda" && (
            <View style={styles.step}>
              <View style={[styles.faydaIcon, { backgroundColor: `${colors.success}20` }]}>
                <Feather name="shield" size={36} color={colors.success} />
              </View>
              <Text style={[styles.heading, { color: colors.foreground }]}>{t("auth.fayda.verify")}</Text>
              <Text style={[styles.subheading, { color: colors.mutedForeground }]}>
                Verify your identity with your national Fayda ID for full trust access
              </Text>

              <View style={[styles.inputContainer, { borderColor: colors.border, backgroundColor: colors.card }]}>
                <Feather name="credit-card" size={18} color={colors.mutedForeground} />
                <TextInput
                  style={[styles.input, { color: colors.foreground }]}
                  value={faydaId}
                  onChangeText={setFaydaId}
                  placeholder={t("auth.fayda.id")}
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="characters"
                />
              </View>

              {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}

              <Pressable
                style={[styles.primaryBtn, { backgroundColor: colors.success, opacity: loading ? 0.7 : 1 }]}
                onPress={handleFayda}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Feather name="shield" size={18} color="#fff" />
                    <Text style={styles.primaryBtnText}>{t("auth.fayda.verify")}</Text>
                  </>
                )}
              </Pressable>

              <Pressable style={styles.skipBtn} onPress={handleSkipFayda}>
                <Text style={[styles.skipText, { color: colors.mutedForeground }]}>
                  Skip for now
                </Text>
              </Pressable>
            </View>
          )}
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: {
    paddingHorizontal: 24,
  },
  step: {
    gap: 20,
  },
  logoMark: {
    width: 72,
    height: 72,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 4,
  },
  appName: {
    fontFamily: "Inter_700Bold",
    fontSize: 36,
    textAlign: "center",
    letterSpacing: -1,
  },
  appNameLatin: {
    fontFamily: "Inter_400Regular",
    fontSize: 18,
    textAlign: "center",
    letterSpacing: 2,
    marginTop: -8,
  },
  tagline: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    textAlign: "center",
    marginBottom: 8,
  },
  sectionLabel: {
    fontFamily: "Inter_500Medium",
    fontSize: 13,
    textAlign: "center",
    marginBottom: -8,
  },
  langGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  langBtn: {
    width: "30.5%",
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    gap: 4,
    alignItems: "center",
    position: "relative",
  },
  langFlag: {
    fontSize: 22,
  },
  langNative: {
    fontFamily: "Inter_700Bold",
    fontSize: 14,
    textAlign: "center",
  },
  langEnglish: {
    fontFamily: "Inter_400Regular",
    fontSize: 11,
    textAlign: "center",
  },
  langCheck: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: {
    fontFamily: "Inter_700Bold",
    fontSize: 28,
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  subheading: {
    fontFamily: "Inter_400Regular",
    fontSize: 15,
    lineHeight: 22,
    marginTop: -8,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: -8,
  },
  roleGrid: {
    gap: 12,
  },
  roleCard: {
    borderRadius: 16,
    padding: 18,
    gap: 6,
    position: "relative",
  },
  roleIcon: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  roleLabel: {
    fontFamily: "Inter_700Bold",
    fontSize: 18,
  },
  roleDesc: {
    fontFamily: "Inter_400Regular",
    fontSize: 14,
  },
  checkMark: {
    position: "absolute",
    top: 16,
    right: 16,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 16,
    height: 56,
  },
  input: {
    flex: 1,
    fontFamily: "Inter_400Regular",
    fontSize: 16,
  },
  primaryBtn: {
    height: 56,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: {
    fontFamily: "Inter_700Bold",
    fontSize: 17,
    color: "#fff",
  },
  error: {
    fontFamily: "Inter_500Medium",
    fontSize: 14,
    textAlign: "center",
  },
  faydaIcon: {
    width: 80,
    height: 80,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  skipBtn: {
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  skipText: {
    fontFamily: "Inter_500Medium",
    fontSize: 15,
  },
});
