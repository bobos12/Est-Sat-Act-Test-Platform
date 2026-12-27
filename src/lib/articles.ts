import type { Track } from "@/lib/exam-catalog";

/** Arabic articles, newest first. The text of each one is in components/articles, under the same slug. */
export type Article = {
  slug: string;
  title: string;
  metaTitle: string;
  description: string;
  published: string;
  updated: string;
  minutes: number;
  /** Track pages that link to it; the first one picks the share card. */
  tracks: Track[];
  faqs: { q: string; a: string }[];
};

export const ARTICLES: Article[] = [
  {
    slug: "est-or-sat",
    title: "EST ولا SAT؟ الفرق بينهم وتختار إيه",
    metaTitle: "EST ولا SAT؟ الفرق بينهم وتختار إيه في 2027",
    description: "مقارنة بين EST وSAT لطلاب الدبلومة الأمريكية: عدد الأسئلة والوقت ونوع الأسئلة، والقبول في الجامعات المصرية، ومواعيد 2027، وإزاي تختار الأنسب لك.",
    published: "2026-12-27",
    updated: "2026-12-27",
    minutes: 6,
    tracks: ["est", "sat"],
    faqs: [
      { q: "هل امتحان EST لسه معتمد بعد رجوع الـ SAT لمصر؟", a: "نعم. في تنسيق 2026 كان الـ EST والـ ACT معتمدين كاختبارين مكافئين للـ SAT. والشروط ممكن تتغير من سنة للتانية، فراجع موقع التنسيق قبل ما تقدّم." },
      { q: "هل الـ EST أسهل من الـ SAT؟", a: "مفيش إجابة واحدة لكل الطلاب. الـ EST قطعه أطول وكل أسئلته اختيارات، والـ SAT قطعه قصيرة لكن الجزء الثاني من كل قسم بيتغير حسب مستواك في الأول. أحسن طريقة تعرف بيها هي إنك تجرب امتحان من كل نوع بالوقت." },
      { q: "هل الإجابة الغلط بتنقص درجات؟", a: "لا، لا في الـ EST ولا في الـ SAT. فما تسيبش أي سؤال فاضي." },
      { q: "درجة الـ EST صالحة كام سنة؟", a: "موقع الـ EST الرسمي بيقول إن الدرجة صالحة لحد 3 سنين من تاريخ ظهور النتيجة. لكن التنسيق أو الجامعة ممكن يكون لهم مدة أقصر، فاتأكد منهم." },
      { q: "ينفع أدخل الـ EST والـ SAT مع بعض؟", a: "ينفع تدخل الاتنين، ومهارات الـ Math بينهم قريبة. لكن الأفضل تركّز على واحد الأول، لأن شكل أسئلة الإنجليزي مختلف." },
    ],
  },
  {
    slug: "est-math",
    title: "إزاي تذاكر EST Math: أهم المواضيع وخطة 6 أسابيع",
    metaTitle: "إزاي تذاكر EST Math: أهم المواضيع وخطة 6 أسابيع",
    description: "شكل امتحان EST I Math، وكام سؤال بييجي من كل موضوع، وأمثلة محلولة، وخطة مذاكرة 6 أسابيع، ونصايح للوقت والآلة الحاسبة يوم الامتحان.",
    published: "2026-12-27",
    updated: "2026-12-27",
    minutes: 7,
    tracks: ["est"],
    faqs: [
      { q: "امتحان EST Math كام سؤال وكام دقيقة؟", a: "50 سؤال اختيارات في 75 دقيقة، يعني دقيقة ونص لكل سؤال في المتوسط." },
      { q: "هل الآلة الحاسبة مسموحة في EST Math؟", a: "نعم، في الامتحان كله. موقع الـ EST الرسمي بيسمح بالآلة العلمية أو آلة الرسم البياني (graphing)." },
      { q: "إيه أهم المواضيع في EST Math؟", a: "Foundational Algebra وData Analysis and Probability وAdvanced Algebra and Functions. التلاتة دول عليهم حوالي 43 إلى 46 سؤال من 50 في الامتحانات الأخيرة، والباقي Geometry and Trigonometry." },
      { q: "أحتاج كام أسبوع أذاكر EST Math؟", a: "على حسب مستواك. 6 أسابيع مناسبة لو أساسك كويس وهتذاكر 4 أو 5 أيام في الأسبوع. لو أساسك ضعيف ابدأ بدري عن كده. ابدأ بامتحان بالوقت عشان تعرف مستواك." },
      { q: "أسيب السؤال اللي مش عارفه فاضي؟", a: "لا. الإجابة الغلط مش بتنقص درجات، فاختار إجابة لكل سؤال قبل ما الوقت يخلص." },
    ],
  },
];

export const getArticle = (slug: string) => ARTICLES.find((a) => a.slug === slug);
