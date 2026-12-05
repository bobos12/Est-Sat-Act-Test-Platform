/**
 * The score students see, out of 800. SAT papers carry their official raw -> scaled table (a range);
 * other exams use an estimate from 400 to 800. Matches the results page.
 */
export function scaledScore(percent: number, correct: number | null, scale: [number, number][] | null | undefined) {
  const range = scale?.length && correct != null ? scale[Math.min(correct, scale.length - 1)] : null;
  if (range) return Math.round((range[0] + range[1]) / 20) * 10;
  return Math.round((400 + (400 * Math.min(100, Math.max(0, percent))) / 100) / 10) * 10;
}

export const scoreText = (s: number) => (s >= 700 ? "text-success-600" : s >= 550 ? "text-mark-500" : "text-warning-700");
export const scoreBg = (s: number) => (s >= 700 ? "bg-success-600" : s >= 550 ? "bg-mark-500" : "bg-warning-500");
