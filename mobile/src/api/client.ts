import { Platform } from "react-native";

export const API_BASE_URL = "https://main.d1xsywd7n24syc.amplifyapp.com";

export interface LanguageItem {
  code: string;
  englishName: string;
  nativeName: string;
  rtl: boolean;
  voiceEnabled: boolean;
}

export async function fetchLanguages(): Promise<LanguageItem[]> {
  const res = await fetch(`${API_BASE_URL}/api/languages`);
  if (!res.ok) throw new Error("Failed to load languages");
  return res.json();
}

export async function extractReportFile(uri: string, name: string, mimeType: string) {
  const formData = new FormData();
  if (Platform.OS === "web") {
    const fileRes = await fetch(uri);
    const blob = await fileRes.blob();
    formData.append("file", blob, name || "report.jpg");
  } else {
    formData.append("file", {
      uri,
      name,
      type: mimeType || "image/jpeg",
    } as unknown as Blob);
  }

  const res = await fetch(`${API_BASE_URL}/api/extract`, {
    method: "POST",
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || data.error || "Extraction failed");
  return data;
}

export async function summarizeReport(payload: {
  report: unknown;
  guidance: unknown;
  languageCode: string;
  country?: string;
}) {
  const res = await fetch(`${API_BASE_URL}/api/summarize`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ country: "IN", ...payload }),
  });
  if (!res.ok) throw new Error("Summarization failed");
  return res.json();
}

export async function fetchDoctors(payload: {
  lat?: number;
  lng?: number;
  address?: string;
  specialty: string;
}) {
  const res = await fetch(`${API_BASE_URL}/api/doctors`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || "Doctor lookup failed");
  return data;
}

export async function fetchWellbeingPlan(payload: {
  report: unknown;
  guidance: unknown;
  allergies: string[];
  customAllergies: string[];
  languageCode: string;
}) {
  const res = await fetch(`${API_BASE_URL}/api/wellbeing`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Wellbeing plan failed");
  return res.json();
}
