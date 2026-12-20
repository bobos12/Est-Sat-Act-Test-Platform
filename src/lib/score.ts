export const SCORE_MIN = 200;
export const SCORE_MAX = 800;

/** Official raw -> scaled range for this many correct, when the paper carries a table (SAT). */
export function scoreRange(correct: number | null, scale: [number, number][] | null | undefined): [number, number] | null {
  return scale?.length && correct != null ? scale[Math.min(Math.max(0, correct), scale.length - 1)] : null;
}

/**
 * The score students see, from 200 to 800. SAT papers carry their official raw -> scaled table (a range);
 * other exams (EST) scale linearly with the share of points earned: 0% = 200, 100% = 800.
 */
export function scaledScore(percent: number, correct: number | null, scale: [number, number][] | null | undefined) {
  const range = scoreRange(correct, scale);
  if (range) return Math.round((range[0] + range[1]) / 20) * 10;
  const p = Math.min(100, Math.max(0, Number(percent) || 0));
  return Math.round((SCORE_MIN + ((SCORE_MAX - SCORE_MIN) * p) / 100) / 10) * 10;
}

export const scoreText = (s: number) => (s >= 700 ? "text-success-600" : s >= 550 ? "text-mark-500" : "text-warning-700");
export const scoreBg = (s: number) => (s >= 700 ? "bg-success-600" : s >= 550 ? "bg-mark-500" : "bg-warning-500");
