/** Premium-gated features. The switches live in app_settings.access_features (edited on /admin/exams). */
export type Feature = "review" | "explanations" | "topics" | "retake" | "bank";
export type FeatureAccess = Record<Feature, boolean> & { premium: boolean };
export type FeatureSettings = Record<Feature, "free" | "premium">;

export const FEATURES: { key: Feature; label: string; hint: string }[] = [
  { key: "review", label: "Question review", hint: "Question-by-question review after an exam" },
  { key: "explanations", label: "Explanations", hint: "Worked explanations inside the review" },
  { key: "topics", label: "Topic breakdown", hint: "Performance by topic and “Topics to work on”" },
  { key: "retake", label: "Retakes", hint: "A second attempt at an exam already finished" },
  { key: "bank", label: "Question bank", hint: "Practice sessions and search in the bank" },
];

/** Pricing link that records where the upgrade came from. */
export function upgradeHref(from: string, exam?: string) {
  const qs = new URLSearchParams({ from });
  if (exam) qs.set("exam", exam);
  return `/pricing?${qs}`;
}
