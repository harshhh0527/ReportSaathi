import type { Level } from "./types";

export interface BannerTemplate {
  headline: string;
  doctorVisit: string;
  meaning: string;
  steps: string[];
  symptoms: string[];
  symptomsTitle: string;
  footer: string;
}

const RED_FLAG_SYMPTOMS = [
  "chest pain or pressure",
  "severe difficulty breathing",
  "fainting or confusion",
  "sudden weakness or trouble speaking",
  "severe bleeding",
  "any symptom that suddenly becomes severe",
];

export const bannerTemplates: Record<Level, BannerTemplate> = {
  0: {
    headline: "Your results are within the printed ranges",
    doctorVisit: "Not needed now",
    meaning:
      "All results checked are inside the ranges printed on your report.",
    steps: [
      "Keep this report for your records.",
      "Continue regular check-ups as your doctor advises.",
    ],
    symptoms: [],
    symptomsTitle: "",
    footer:
      "This guidance is based only on the values printed in your report. It is not a diagnosis.",
  },
  1: {
    headline: "A few values are slightly outside the range",
    doctorVisit: "At your next visit",
    meaning:
      "One or a few results are slightly outside the printed range. This is often not serious, but your doctor should know.",
    steps: [
      "Mention these results at your next doctor visit.",
      "Bring this report with you.",
      "See a doctor sooner if you start to feel unwell.",
    ],
    symptoms: RED_FLAG_SYMPTOMS,
    symptomsTitle: "Get emergency help right away if you have:",
    footer:
      "This guidance is based only on the values printed in your report. It is not a diagnosis.",
  },
  2: {
    headline: "Please see a doctor soon",
    doctorVisit: "Soon",
    meaning:
      "Some results are outside the printed range and should be reviewed.",
    steps: [
      "Book an appointment with a doctor {{level2_timeframe}}.",
      "Bring this report and your list of current medicines.",
      "Use the questions below to prepare.",
    ],
    symptoms: RED_FLAG_SYMPTOMS,
    symptomsTitle: "Get emergency help right away if you have:",
    footer:
      "This guidance is based only on the values printed in your report. It is not a diagnosis.",
  },
  3: {
    headline: "Please see a doctor promptly",
    doctorVisit: "Promptly",
    meaning:
      "One or more results are well outside the printed range.",
    steps: [
      "Contact a doctor {{level3_timeframe}}.",
      "Do not wait for your next routine check-up.",
      "Bring this report and your list of current medicines.",
      "If you feel worse, follow the emergency steps below.",
    ],
    symptoms: RED_FLAG_SYMPTOMS,
    symptomsTitle: "Get emergency help right away if you have:",
    footer:
      "This guidance is based only on the values printed in your report. It is not a diagnosis.",
  },
  4: {
    headline: "Please get medical care now",
    doctorVisit: "Now",
    meaning:
      "One or more results are marked critical or are far outside the safe range.",
    steps: [
      "Go to the nearest hospital or call {{emergency_number}} now.",
      "Do not wait for an appointment.",
      "Take this report with you.",
      "If possible, ask someone to go with you.",
    ],
    symptoms: RED_FLAG_SYMPTOMS,
    symptomsTitle: "Get emergency help right away if you have:",
    footer:
      "This guidance is based only on the values printed in your report. It is not a diagnosis.",
  },
};
