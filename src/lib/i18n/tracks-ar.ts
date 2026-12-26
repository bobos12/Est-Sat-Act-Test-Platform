import type { Track } from "@/lib/exam-catalog";
import type { TrackContent } from "@/lib/tracks";

/** Arabic copy for the Arabic /est, /sat and /act. Section and topic names stay in English, as in the exams. */
export const TRACK_CONTENT_AR: Record<Track, Partial<TrackContent>> = {
  est: {
    metaTitle: "نماذج امتحانات EST أونلاين: Math وLiteracy بالشرح",
    metaDescription:
      "نماذج امتحانات EST تجريبية لطلاب الدبلومة الأمريكية: EST I Math وLiteracy وEST II Math بالوقت، مع الإجابات والشرح ودرجتك المتوقعة من 800. ومنها امتحانات مجانية.",
    h1: "امتحانات EST تجريبية أونلاين",
    intro: "امتحانات EST كاملة وبالوقت لطلاب الدبلومة الأمريكية. حل EST I Math وEST I Literacy على الشاشة بنفس شكل الامتحان، وشوف درجتك في كل topic وشرح كل سؤال.",
    about: [
      "الـ EST (Egyptian Scholastic Test) امتحان قبول بيدخله طلاب الدبلومة الأمريكية في مصر. وهو جزئين: EST I وفيه Math وLiteracy، وEST II وفيه مواد مثل Math Level 1 وMath Level 2 وBiology وChemistry.",
      "امتحانات TargetScore على نفس شكل امتحانات الـ EST الأخيرة: نفس الأقسام وعدد الأسئلة والوقت وأسماء الـ topics الرسمية. فدرجتك في التدريب توضح مستواك الحقيقي.",
    ],
    format: [
      { section: "EST I Math", questions: "50 سؤال اختيارات", time: "75 دقيقة", notes: "الآلة الحاسبة مسموحة. Foundational Algebra وData Analysis and Probability وAdvanced Algebra and Functions وGeometry and Trigonometry." },
      { section: "EST I Literacy", questions: "85 سؤال اختيارات", time: "90 دقيقة", notes: "3 أجزاء: تصحيح النصوص، وفهم القطع، وقطع قصيرة متنوعة." },
      { section: "EST II Math Level 1 / Level 2", questions: "40 سؤال اختيارات", time: "60 دقيقة", notes: "Level 2 معه ورقة قوانين." },
    ],
    scoring: "بعد كل امتحان EST تشوف عدد إجاباتك الصحيحة، ودرجة متوقعة من 800، وتحليل للـ topics الرسمية، فتعرف أضعف topic عندك.",
    faqs: [
      { q: "ما هو امتحان EST؟", a: "الـ EST (Egyptian Scholastic Test) امتحان موحد لطلاب الدبلومة الأمريكية في مصر. EST I فيه Math وLiteracy، وEST II فيه مواد مثل Math Level 1 وMath Level 2 وBiology وChemistry." },
      { q: "كم مدة امتحان EST I Math؟", a: "50 سؤال اختيارات في 75 دقيقة، والآلة الحاسبة مسموحة. امتحاناتنا بنفس عدد الأسئلة ونفس الوقت." },
      { q: "ما شكل امتحان EST I Literacy؟", a: "85 سؤال اختيارات في 90 دقيقة، مقسمة على 3 أجزاء: تصحيح النصوص، وفهم القطع، وقطع قصيرة متنوعة." },
      { q: "هل امتحانات TargetScore رسمية؟", a: "لا. TargetScore منصة تدريب مستقلة. امتحاناتنا مكتوبة على نفس شكل الامتحان الرسمي وموضوعاته ووقته، لكنها ليست امتحانات EST الرسمية." },
      { q: "أين أجد نماذج امتحانات EST بالإجابات؟", a: "هنا على TargetScore. كل نموذج تحله أونلاين وبالوقت، وبعد التسليم تشوف الإجابة الصحيحة وشرح كل سؤال ودرجتك المتوقعة من 800." },
      { q: "ما الفرق بين EST وSAT؟", a: "الـ EST امتحان مصري لطلاب الدبلومة الأمريكية، وجزئين: EST I (50 سؤال Math في 75 دقيقة و85 سؤال Literacy في 90 دقيقة)، وEST II للمواد. أما الـ SAT فهو امتحان دولي من College Board، من قسمين: Reading and Writing وMath، ودرجته من 400 إلى 1600. قبل ما تختار، راجع شروط الجامعة اللي هتقدّم فيها." },
      { q: "هل يوجد امتحان EST مجاني؟", a: "نعم. اعمل حساب مجاني وحل كل امتحان عليه علامة مجاني. والاشتراك يفتح كل مكتبة الـ EST." },
    ],
  },
  sat: {
    metaTitle: "اختبار SAT تجريبي أونلاين: امتحانات السات بالشرح",
    metaDescription: "حل اختبار SAT (السات) تجريبي أونلاين وبالوقت: Math وReading and Writing، ودرجتك المتوقعة من 800 لكل قسم فورًا، وشرح لكل سؤال. ومنها امتحانات مجانية.",
    h1: "امتحانات SAT تجريبية أونلاين",
    intro: "امتحانات SAT كاملة تحلها على الشاشة، قسم بقسم وبالوقت مثل يوم الامتحان. كل سؤال له شرح، وكل امتحان له درجة لكل مهارة، فتعرف تتدرب على إيه.",
    about: [
      "الـ SAT (اختبار السات) امتحان قبول جامعات من College Board، ومقبول في جامعات أمريكا وحول العالم. وكثير من طلاب الدبلومة الأمريكية يدخلوه مع الـ EST أو بدلًا منه.",
      "الـ SAT قسمين: Reading and Writing وMath. كل قسم درجته من 200 إلى 800، والمجموع من 400 إلى 1600.",
      "يوم الامتحان الـ SAT يكون adaptive وبالأعداد الموضحة تحت. أما امتحاناتنا الكاملة فهي linear (غير adaptive)، وفيها أسئلة أكثر ووقت أطول لكل قسم: 66 سؤال Reading and Writing في 78 دقيقة، و54 سؤال Math في 86 دقيقة. يعني تدريب أطول قليلًا يقوّي تركيزك.",
    ],
    format: [
      { section: "Reading and Writing", questions: "54 سؤال في جزئين", time: "64 دقيقة", notes: "قطع قصيرة: Craft and Structure وInformation and Ideas وStandard English Conventions وExpression of Ideas." },
      { section: "Math", questions: "44 سؤال في جزئين", time: "70 دقيقة", notes: "Algebra وAdvanced Math وProblem-Solving and Data Analysis وGeometry and Trigonometry. وبعض الأسئلة تكتب إجابتها بنفسك." },
    ],
    scoring: "كل قسم SAT تحله له درجة متوقعة من 200 إلى 800، وتحليل لكل مهارة، وشرح لكل سؤال. ونتائجك محفوظة فتقدر تقارن محاولاتك.",
    faqs: [
      { q: "كم مدة امتحان SAT؟", a: "الـ SAT قسمين: Reading and Writing (54 سؤال في 64 دقيقة) وMath (44 سؤال في 70 دقيقة)، وكل قسم جزئين. المجموع ساعتين و14 دقيقة." },
      { q: "لماذا امتحانات TargetScore أطول من الـ SAT الحقيقي؟", a: "لأنها linear (غير adaptive): 66 سؤال Reading and Writing في 78 دقيقة، و54 سؤال Math في 86 دقيقة. نفس المهارات ونفس أنواع الأسئلة، لكن بأسئلة أكثر ووقت أطول." },
      { q: "هل يوجد اختبار سات تجريبي مجاني؟", a: "نعم. اعمل حساب مجاني وحل أي امتحان SAT عليه علامة مجاني، أونلاين وبالوقت. والاشتراك يفتح كل امتحانات الـ SAT." },
      { q: "كيف تُحسب درجة الـ SAT؟", a: "كل قسم من 200 إلى 800، والمجموع من 400 إلى 1600. وTargetScore يعطيك درجة متوقعة للقسم بعد كل امتحان." },
      { q: "هل يوجد أسئلة SAT تكتب إجابتها بنفسك؟", a: "نعم. أسئلة الـ Math التي تحتاج إجابة مكتوبة (student-produced responses) تكتب إجابتها بنفسك، مثل الامتحان الحقيقي." },
      { q: "هل TargetScore تابع لـ College Board؟", a: "لا. TargetScore منصة تدريب مستقلة، وليست تابعة لـ College Board ولا معتمدة منها. SAT® علامة تجارية لـ College Board." },
    ],
  },
  act: {
    metaTitle: "امتحانات ACT أونلاين: English وMath وScience",
    metaDescription: "امتحانات ACT لطلاب الدبلومة الأمريكية: أقسام English وMath وScience بالوقت، مع شرح لكل سؤال ودرجة لكل topic.",
    h1: "امتحانات ACT",
    intro: "تدريب ACT بالوقت لطلاب الدبلومة الأمريكية: English وMath وScience، مع شرح لكل سؤال ودرجة لكل topic.",
    about: ["الـ ACT امتحان قبول جامعات، مقبول في أمريكا ودول كثيرة. يقيس English وMath وReading، ومعه قسم Science اختياري، ودرجته الكلية من 1 إلى 36."],
    format: [
      { section: "English", questions: "50 سؤال", time: "35 دقيقة", notes: "القواعد والاستخدام والأسلوب داخل قطع." },
      { section: "Math", questions: "45 سؤال", time: "50 دقيقة", notes: "Algebra وFunctions وGeometry وStatistics and Probability. الآلة الحاسبة مسموحة." },
      { section: "Science (اختياري)", questions: "40 سؤال", time: "40 دقيقة", notes: "قراءة البيانات، والتجارب العلمية، وتقييم النماذج." },
    ],
    scoring: "كل امتحان ACT على TargetScore هيكون له درجة لكل topic، وشرح لكل سؤال.",
    comingSoon: "نجهّز امتحانات الـ ACT، وهتفتح أول ما ننشر أول أقسام كاملة. اعمل حساب مجاني وابدأ بامتحانات EST وSAT من النهارده.",
    faqs: [
      { q: "متى تنزل امتحانات ACT؟", a: "أول ما ننشر أول أقسام كاملة. امتحانات EST وSAT متاحة الآن." },
      { q: "هل TargetScore تابع لـ ACT, Inc.؟", a: "لا. TargetScore منصة تدريب مستقلة، وليست تابعة لـ ACT, Inc. ولا معتمدة منها. ACT® علامة تجارية لـ ACT, Inc." },
    ],
  },
};
