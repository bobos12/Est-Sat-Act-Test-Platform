import type { T } from "./translate";

const PATTERNS: [RegExp, string][] = [
  [/^A short diagnostic across every (.+) topic\. Free with an account/, "اختبار قصير على كل الـ topics في $1. مجاني بحسابك: تعرف درجتك المتوقعة من 800 وعدد إجاباتك الصحيحة."],
  [/^Official SAT Practice Test (\d+) \(College Board\), Math/, "Official SAT Practice Test $1 (من College Board)، قسم Math: 54 سؤال في جزئين، وفيه أسئلة تكتب إجابتها بنفسك. الآلة الحاسبة مسموحة، و43 دقيقة لكل جزء."],
  [/^Official SAT Practice Test (\d+) \(College Board\), Reading and Writing/, "Official SAT Practice Test $1 (من College Board)، قسم Reading and Writing: 66 سؤال في جزئين، بنفس وقت الامتحان الورقي (39 دقيقة لكل جزء)."],
  [/^Ten questions on linear equations/, "10 أسئلة على linear equations وexpressions وinequalities وlinear models: مراجعة سريعة للـ Algebra اللي يبدأ منها كل امتحان EST I Math."],
];

/** An exam's description from the database, in the reader's language. Unknown text stays as written. */
export function examText(text: string, t: T) {
  if (t.lang === "en") return text;
  for (const [re, ar] of PATTERNS) {
    const m = re.exec(text.trim());
    if (m) return ar.replace("$1", m[1] ?? "");
  }
  return t(text);
}
