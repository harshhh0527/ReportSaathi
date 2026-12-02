import React, { useState, useEffect, useRef } from "react";
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Modal,
  FlatList,
  Linking,
  useWindowDimensions,
  StyleSheet,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as Location from "expo-location";
import { Audio } from "expo-av";
import {
  API_BASE_URL,
  fetchLanguages,
  extractReportFile,
  summarizeReport,
  fetchDoctors,
  fetchWellbeingPlan,
  type LanguageItem,
} from "./src/api/client";

type TabKey = "triggers" | "doctor" | "table" | "doctors" | "wellbeing";

const QUICK_ALLERGIES = [
  { id: "peanut", label: "Peanut" },
  { id: "tree_nuts", label: "Tree Nuts" },
  { id: "milk", label: "Milk / Dairy" },
  { id: "egg", label: "Egg" },
  { id: "wheat", label: "Wheat" },
  { id: "soy", label: "Soy" },
  { id: "latex", label: "Latex" },
  { id: "none", label: "None" },
];

export default function App() {
  const { width } = useWindowDimensions();
  const isTablet = width >= 768;

  const [isDark, setIsDark] = useState(true);
  const [languages, setLanguages] = useState<LanguageItem[]>([]);
  const [languageCode, setLanguageCode] = useState("en-IN");
  const [showLangModal, setShowLangModal] = useState(false);

  const [stage, setStage] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<any>(null);
  const [guidance, setGuidance] = useState<any>(null);
  const [summaryData, setSummaryData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<TabKey>("triggers");

  // Audio state
  const [isPlaying, setIsPlaying] = useState(false);
  const [isAudioLoading, setIsAudioLoading] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);

  // Doctor Visit state
  const [address, setAddress] = useState("");
  const [places, setPlaces] = useState<any[]>([]);
  const [mapsUrl, setMapsUrl] = useState("");
  const [isDocLoading, setIsDocLoading] = useState(false);

  // Wellbeing state
  const [allergies, setAllergies] = useState<string[]>([]);
  const [wellbeingPlan, setWellbeingPlan] = useState<any>(null);

  useEffect(() => {
    fetchLanguages()
      .then(setLanguages)
      .catch(() => {});
    return () => {
      soundRef.current?.unloadAsync();
    };
  }, []);

  useEffect(() => {
    if (stage === "ready" && report && guidance) {
      fetchWellbeingPlan({
        report,
        guidance,
        allergies,
        customAllergies: [],
        languageCode,
      })
        .then(setWellbeingPlan)
        .catch(() => {});
    }
  }, [stage, report, guidance, allergies, languageCode]);

  const stopAudio = async () => {
    if (soundRef.current) {
      await soundRef.current.stopAsync().catch(() => {});
      await soundRef.current.unloadAsync().catch(() => {});
      soundRef.current = null;
    }
    setIsPlaying(false);
  };

  const processFile = async (uri: string, name: string, mimeType: string) => {
    await stopAudio();
    setStage("loading");
    setErrorMsg(null);
    try {
      const ext = await extractReportFile(uri, name, mimeType);
      setReport(ext.report);
      setGuidance(ext.guidance);
      const sum = await summarizeReport({
        report: ext.report,
        guidance: ext.guidance,
        languageCode,
      });
      setSummaryData(sum);
      setStage("ready");
    } catch (e: any) {
      setErrorMsg(e?.message || "Could not process report.");
      setStage("error");
    }
  };

  const pickCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg("Camera permission is required to scan reports.");
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.85 });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      processFile(a.uri, a.fileName || "report.jpg", a.mimeType || "image/jpeg");
    }
  };

  const pickDocument = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: ["image/*", "application/pdf"],
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      processFile(a.uri, a.name, a.mimeType || "application/pdf");
    }
  };

  const switchLanguage = async (code: string) => {
    setShowLangModal(false);
    await stopAudio();
    setLanguageCode(code);
    if (stage === "ready" && report && guidance) {
      try {
        const sum = await summarizeReport({ report, guidance, languageCode: code });
        setSummaryData(sum);
      } catch {}
    }
  };

  const togglePlay = async () => {
    if (isPlaying) {
      await stopAudio();
      return;
    }
    if (!summaryData?.summary) return;
    setIsAudioLoading(true);
    try {
      const text = `${summaryData.banner?.headline || ""}. ${summaryData.summary}`;
      const res = await fetch(`${API_BASE_URL}/api/speak`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, languageCode }),
      });
      const blob = await res.blob();
      const reader = new FileReader();
      reader.onloadend = async () => {
        const dataUri = reader.result as string;
        const { sound } = await Audio.Sound.createAsync({ uri: dataUri }, { shouldPlay: true });
        soundRef.current = sound;
        setIsPlaying(true);
        setIsAudioLoading(false);
        sound.setOnPlaybackStatusUpdate((st: any) => {
          if (st.didJustFinish) {
            setIsPlaying(false);
          }
        });
      };
      reader.readAsDataURL(blob);
    } catch {
      setIsAudioLoading(false);
    }
  };

  const searchDoctors = async (useGps: boolean) => {
    setIsDocLoading(true);
    try {
      let payload: any = { address, specialty: "General Physician" };
      if (useGps) {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.granted) {
          const loc = await Location.getCurrentPositionAsync({});
          payload = {
            lat: loc.coords.latitude,
            lng: loc.coords.longitude,
            specialty: "General Physician",
          };
          setAddress("Current GPS Location");
        }
      }
      const data = await fetchDoctors(payload);
      setPlaces(data.places || []);
      setMapsUrl(data.googleMapsSearchUrl || "");
    } catch {}
    setIsDocLoading(false);
  };

  const bg = isDark ? "#020617" : "#f8fafc";
  const cardBg = isDark ? "#0f172a" : "#ffffff";
  const border = isDark ? "#1e293b" : "#e2e8f0";
  const textPrimary = isDark ? "#f8fafc" : "#0f172a";
  const textMuted = isDark ? "#94a3b8" : "#64748b";
  const currentLang = languages.find((l) => l.code === languageCode);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bg }]}>
      <StatusBar style={isDark ? "light" : "dark"} />

      {/* Header */}
      <View style={[styles.header, { backgroundColor: cardBg, borderBottomColor: border }]}>
        <View style={styles.brandRow}>
          <View style={styles.logoBox}>
            <Text style={styles.logoText}>VS</Text>
          </View>
          <View>
            <Text style={[styles.brandTitle, { color: textPrimary }]}>VitalSpeak</Text>
            <Text style={[styles.brandSub, { color: textMuted }]}>AI Lab Report Explainer</Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          {stage !== "idle" && (
            <TouchableOpacity
              onPress={async () => {
                await stopAudio();
                setStage("idle");
                setReport(null);
                setGuidance(null);
                setSummaryData(null);
              }}
              style={[styles.btnOutline, { borderColor: border }]}
            >
              <Text style={{ color: textPrimary, fontSize: 12, fontWeight: "600" }}>← New</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => setShowLangModal(true)}
            style={[styles.btnOutline, { borderColor: border }]}
          >
            <Text style={{ color: textPrimary, fontSize: 12, fontWeight: "600" }}>
              {currentLang?.nativeName || "English"} ▾
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setIsDark(!isDark)}
            style={[styles.btnOutline, { borderColor: border }]}
          >
            <Text style={{ fontSize: 14 }}>{isDark ? "☀️" : "🌙"}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.container, isTablet && styles.tabletContainer]}>
        {stage === "idle" && (
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
            <Text style={styles.eyebrow}>40 LANGUAGES • VOICE • PRIVACY FIRST</Text>
            <Text style={[styles.h1, { color: textPrimary }]}>
              Understand your lab report in your own language.
            </Text>
            <Text style={[styles.body, { color: textMuted }]}>
              Scan a photo or upload a PDF. VitalSpeak explains results in plain language, speaks them aloud, finds nearby doctors within 3 km, and builds an allergy-safe diet plan.
            </Text>
            <View style={styles.uploadRow}>
              <TouchableOpacity onPress={pickCamera} style={styles.btnPrimary}>
                <Text style={styles.btnPrimaryText}>📷 Scan with Camera</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={pickDocument} style={[styles.btnOutline, { borderColor: border, paddingVertical: 14 }]}>
                <Text style={{ color: textPrimary, fontWeight: "700" }}>📄 Upload PDF / Photo</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {stage === "loading" && (
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: border, alignItems: "center", padding: 36 }]}>
            <ActivityIndicator size="large" color="#0284c7" />
            <Text style={[styles.body, { color: textPrimary, marginTop: 14, fontWeight: "600" }]}>
              Analyzing your lab report...
            </Text>
          </View>
        )}

        {stage === "error" && (
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: "#f43f5e" }]}>
            <Text style={{ color: "#f43f5e", fontWeight: "700", fontSize: 16 }}>Could Not Process Report</Text>
            <Text style={[styles.body, { color: textMuted, marginTop: 6 }]}>{errorMsg}</Text>
            <TouchableOpacity onPress={() => setStage("idle")} style={[styles.btnPrimary, { marginTop: 14 }]}>
              <Text style={styles.btnPrimaryText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        )}

        {stage === "ready" && summaryData && guidance && (
          <View style={{ gap: 14 }}>
            {/* Guidance Banner */}
            <View style={[styles.card, { backgroundColor: cardBg, borderColor: "#0284c7" }]}>
              <Text style={styles.eyebrow}>
                LEVEL {guidance.level} • Doctor visit:{" "}
                <Text style={{ fontWeight: "900" }}>{summaryData.banner?.doctorVisit}</Text>
              </Text>
              <Text style={[styles.h2, { color: textPrimary }]}>{summaryData.banner?.headline}</Text>
              <Text style={[styles.body, { color: textMuted }]}>{summaryData.banner?.meaning}</Text>
            </View>

            {/* Executive Summary + Voice */}
            <View style={[styles.card, { backgroundColor: cardBg, borderColor: border }]}>
              <Text style={styles.eyebrow}>{summaryData.ui_labels?.summaryTitle || "REPORT SUMMARY"}</Text>
              <Text style={[styles.body, { color: textPrimary, marginBottom: 14 }]}>{summaryData.summary}</Text>
              <TouchableOpacity onPress={togglePlay} style={styles.btnPrimary} disabled={isAudioLoading}>
                <Text style={styles.btnPrimaryText}>
                  {isAudioLoading ? "Loading Audio..." : isPlaying ? "⏹ Stop Voice" : "🔊 Listen to Explanation"}
                </Text>
              </TouchableOpacity>
            </View>

            {/* 5 Tabs */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {(
                [
                  { id: "triggers", label: `${summaryData.ui_labels?.tabTriggers || "Triggers"} (${guidance.triggers.length})` },
                  { id: "doctor", label: `${summaryData.ui_labels?.tabDoctor || "Questions"} (${summaryData.doctor_questions?.length || 0})` },
                  { id: "table", label: `${summaryData.ui_labels?.tabTable || "Lab Table"} (${report.tests.length})` },
                  { id: "doctors", label: summaryData.ui_labels?.tabDoctorVisit || "Doctor Visit" },
                  { id: "wellbeing", label: summaryData.ui_labels?.tabWellbeing || "Diet & Wellbeing" },
                ] as const
              ).map((t) => (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setActiveTab(t.id)}
                  style={[
                    styles.tabPill,
                    {
                      backgroundColor: activeTab === t.id ? "#0284c7" : cardBg,
                      borderColor: activeTab === t.id ? "#0284c7" : border,
                    },
                  ]}
                >
                  <Text style={{ color: activeTab === t.id ? "#fff" : textPrimary, fontSize: 12, fontWeight: "700" }}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Tab Content */}
            {activeTab === "triggers" && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: border, gap: 8 }]}>
                {(summaryData.banner?.steps || []).map((s: string, i: number) => (
                  <Text key={i} style={{ color: textPrimary, fontSize: 14 }}>
                    {i + 1}. {s}
                  </Text>
                ))}
              </View>
            )}

            {activeTab === "doctor" && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: border, gap: 8 }]}>
                {(summaryData.doctor_questions || []).map((q: string, i: number) => (
                  <Text key={i} style={{ color: textPrimary, fontSize: 14 }}>
                    • {q}
                  </Text>
                ))}
              </View>
            )}

            {activeTab === "table" && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: border, gap: 10 }]}>
                {report.tests.map((t: any, i: number) => (
                  <View key={i} style={{ borderBottomWidth: 1, borderBottomColor: border, paddingBottom: 8 }}>
                    <Text style={{ color: textPrimary, fontWeight: "700", fontSize: 14 }}>{t.name}</Text>
                    <Text style={{ color: textMuted, fontSize: 12 }}>
                      Result: {t.value ?? t.result_text ?? "—"} {t.unit || ""} • Status: {t.status}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {activeTab === "doctors" && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: border, gap: 10 }]}>
                <TextInput
                  value={address}
                  onChangeText={setAddress}
                  placeholder="Enter city, area, or postal code..."
                  placeholderTextColor={textMuted}
                  style={[styles.input, { color: textPrimary, borderColor: border }]}
                />
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TouchableOpacity onPress={() => searchDoctors(true)} style={[styles.btnOutline, { borderColor: border, flex: 1 }]}>
                    <Text style={{ color: textPrimary, textAlign: "center", fontWeight: "600" }}>📍 Use GPS</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => searchDoctors(false)} style={[styles.btnPrimary, { flex: 1 }]}>
                    <Text style={[styles.btnPrimaryText, { textAlign: "center" }]}>Find (3 km)</Text>
                  </TouchableOpacity>
                </View>
                {isDocLoading && <ActivityIndicator color="#0284c7" />}
                {mapsUrl ? (
                  <TouchableOpacity onPress={() => Linking.openURL(mapsUrl)} style={styles.btnGreen}>
                    <Text style={styles.btnPrimaryText}>Search Specialists on Google Maps ↗</Text>
                  </TouchableOpacity>
                ) : null}
                {places.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => Linking.openURL(p.mapsUrl)}
                    style={{ padding: 10, borderWidth: 1, borderColor: border, borderRadius: 10 }}
                  >
                    <Text style={{ color: textPrimary, fontWeight: "700" }}>{p.name} ({p.distanceKm} km)</Text>
                    <Text style={{ color: textMuted, fontSize: 12 }}>{p.address}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {activeTab === "wellbeing" && (
              <View style={[styles.card, { backgroundColor: cardBg, borderColor: border, gap: 10 }]}>
                <Text style={{ color: textPrimary, fontWeight: "700" }}>Allergies (Session Only):</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {QUICK_ALLERGIES.map((a) => {
                    const active = allergies.includes(a.id);
                    return (
                      <TouchableOpacity
                        key={a.id}
                        onPress={() =>
                          setAllergies((prev) =>
                            a.id === "none" ? ["none"] : prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev.filter((x) => x !== "none"), a.id]
                          )
                        }
                        style={[styles.tabPill, { backgroundColor: active ? "#0284c7" : "transparent", borderColor: border }]}
                      >
                        <Text style={{ color: active ? "#fff" : textPrimary, fontSize: 12 }}>{a.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {wellbeingPlan?.safetyGate === "LEVEL_4_EMERGENCY" && (
                  <View style={{ padding: 12, borderRadius: 10, backgroundColor: "rgba(244,63,94,0.12)", borderWidth: 1, borderColor: "#f43f5e" }}>
                    <Text style={{ color: "#f43f5e", fontWeight: "700", fontSize: 13 }}>
                      Please get medical care first
                    </Text>
                    <Text style={{ color: textMuted, fontSize: 12, marginTop: 2 }}>
                      Your report shows critical findings. No diet or exercise plan is shown—please seek immediate medical attention.
                    </Text>
                  </View>
                )}
                {wellbeingPlan?.sampleDay && (
                  <View style={{ gap: 4, marginTop: 6 }}>
                    <Text style={styles.eyebrow}>SAMPLE DAY</Text>
                    <Text style={{ color: textPrimary, fontSize: 13 }}>Breakfast: {wellbeingPlan.sampleDay.breakfast}</Text>
                    <Text style={{ color: textPrimary, fontSize: 13 }}>Lunch: {wellbeingPlan.sampleDay.lunch}</Text>
                    <Text style={{ color: textPrimary, fontSize: 13 }}>Dinner: {wellbeingPlan.sampleDay.dinner}</Text>
                  </View>
                )}
                <Text style={{ color: textMuted, fontSize: 11, marginTop: 6 }}>
                  AI-Generated Suggestion Disclaimer: These diet, allergy-filtered, and exercise suggestions are AI-generated for general informational purposes only. For more clarifications, you need to go to a doctor.
                </Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Language Picker Modal */}
      <Modal visible={showLangModal} animationType="slide">
        <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
          <View style={[styles.header, { borderBottomColor: border }]}>
            <Text style={[styles.brandTitle, { color: textPrimary }]}>Select Language (40)</Text>
            <TouchableOpacity onPress={() => setShowLangModal(false)}>
              <Text style={{ color: "#0284c7", fontWeight: "700" }}>Close</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={languages}
            keyExtractor={(item) => item.code}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => switchLanguage(item.code)}
                style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: border }}
              >
                <Text style={{ color: textPrimary, fontWeight: "700" }}>
                  {item.nativeName} ({item.englishName})
                </Text>
              </TouchableOpacity>
            )}
          />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14, borderBottomWidth: 1 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoBox: { width: 34, height: 34, borderRadius: 10, backgroundColor: "#0284c7", alignItems: "center", justifyContent: "center" },
  logoText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  brandTitle: { fontSize: 16, fontWeight: "800" },
  brandSub: { fontSize: 11 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  btnOutline: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 7 },
  btnPrimary: { backgroundColor: "#0284c7", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 13 },
  btnGreen: { backgroundColor: "#059669", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, alignItems: "center" },
  btnPrimaryText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  container: { padding: 16, gap: 16 },
  tabletContainer: { maxWidth: 860, alignSelf: "center", width: "100%" },
  card: { borderWidth: 1, borderRadius: 16, padding: 18 },
  eyebrow: { fontSize: 11, fontWeight: "800", color: "#38bdf8", letterSpacing: 0.8, marginBottom: 4 },
  h1: { fontSize: 24, fontWeight: "800", marginBottom: 8 },
  h2: { fontSize: 18, fontWeight: "800", marginBottom: 6 },
  body: { fontSize: 14, lineHeight: 20 },
  uploadRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 16 },
  tabPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
});
