import Link from "@/components/i18n/link";
import { Eq, Example, Sources, Table, Try } from "./parts";

export function EstMath() {
  return (
    <>
      <section>
        <h2>شكل الامتحان</h2>
        <ul>
          <li>50 سؤال اختيارات، وكل سؤال له 4 اختيارات.</li>
          <li>75 دقيقة، يعني دقيقة ونص للسؤال في المتوسط.</li>
          <li>الآلة الحاسبة مسموحة في الامتحان كله.</li>
          <li>الإجابة الغلط مش بتنقص درجات.</li>
        </ul>
        <p>لو قرأت في مكان إن الامتحان جزئين (20 سؤال من غير آلة حاسبة و38 بالآلة)، فده الشكل القديم. ذاكر على الشكل الحالي.</p>
      </section>

      <section>
        <h2>كام سؤال بييجي من كل موضوع؟</h2>
        <p>ده التوزيع التقريبي في امتحانات الـ EST الأخيرة:</p>
        <Table
          head={["الموضوع", "عدد الأسئلة", "أهم اللي فيه"]}
          rows={[
            ["Foundational Algebra", <Eq key="n">14–15</Eq>, "المعادلات والمتباينات، والنسب، والخطوط المستقيمة والميل"],
            ["Data Analysis and Probability", <Eq key="n">14–16</Eq>, "الجداول والرسوم، والمتوسط والوسيط، والاحتمالات"],
            ["Advanced Algebra and Functions", <Eq key="n">15–16</Eq>, "الـ quadratics والـ functions والأسس وقسمة الـ polynomials والأعداد المركبة"],
            ["Geometry and Trigonometry", <Eq key="n">4–7</Eq>, "المساحات، ونقطة المنتصف، والمثلثات، وأساسيات الـ trigonometry"],
          ]}
        />
        <p><b>يعني إيه الكلام ده؟</b> أول 3 مواضيع عليهم 43 إلى 46 سؤال من 50. ابدأ بيهم. وما تضيّعش أسبوعين في الـ Geometry وإنت لسه بتغلط في قراءة الجداول.</p>
      </section>

      <section>
        <h2>مثال محلول من كل موضوع</h2>
        <p>الأمثلة دي من كتابتنا، بنفس أسلوب الامتحان. حل الأول، وبعدين اقرأ الشرح.</p>
        <Example topic="Foundational Algebra" question="A phone plan costs 80 EGP per month plus 0.50 EGP per minute. If one month's bill is 155 EGP, how many minutes were used?" choices={["75", "150", "235", "310"]}>
          <p>اطرح الاشتراك الثابت الأول: <Eq>155 − 80 = 75</Eq>. وبعدين اقسم على سعر الدقيقة: <Eq>75 ÷ 0.50 = 150</Eq>. الإجابة <b>B</b>.</p>
          <p>الغلطة المشهورة إنك تقف عند 75. ده المبلغ، مش عدد الدقايق.</p>
        </Example>
        <Example topic="Data Analysis and Probability" question="A bag has 5 red and 3 blue marbles. Two marbles are drawn without replacement. What is the probability that both are red?" choices={["25/64", "5/14", "5/8", "4/7"]}>
          <p>أول واحدة حمراء: <Eq>5/8</Eq>. بعدها فاضل 4 حمراء من 7: <Eq>4/7</Eq>. اضربهم: <Eq>5/8 × 4/7 = 20/56 = 5/14</Eq>. الإجابة <b>B</b>.</p>
          <p>لو طلعت <Eq>25/64</Eq> يبقى ما أخدتش بالك من <Eq>without replacement</Eq>.</p>
        </Example>
        <Example topic="Advanced Algebra and Functions" question="What is the minimum value of f(x) = x² − 6x + 5?" choices={["−4", "3", "5", "−3"]}>
          <p>أقل قيمة عند الـ vertex: <Eq>x = −b/(2a) = 6/2 = 3</Eq>. عوّض: <Eq>f(3) = 9 − 18 + 5 = −4</Eq>. الإجابة <b>A</b>.</p>
          <p>السؤال عايز قيمة الـ function، مش قيمة <Eq>x</Eq> نفسها. عشان كده 3 موجودة في الاختيارات.</p>
        </Example>
        <Example topic="Geometry and Trigonometry" question="What is the midpoint of the segment joining (2, −1) and (8, 5)?" choices={["(6, 6)", "(3, 3)", "(5, 2)", "(10, 4)"]}>
          <p>متوسط الـ x ومتوسط الـ y: <Eq>((2 + 8)/2, (−1 + 5)/2) = (5, 2)</Eq>. الإجابة <b>C</b>.</p>
        </Example>
      </section>

      <section>
        <h2>خطة 6 أسابيع</h2>
        <p>4 أو 5 أيام في الأسبوع، من 45 إلى 60 دقيقة في اليوم:</p>
        <Table
          head={["الأسبوع", "تعمل إيه"]}
          rows={[
            ["1", "حل امتحان كامل بالوقت، واكتب أضعف موضوعين عندك. وابدأ في Foundational Algebra."],
            ["2", "كمّل Foundational Algebra، وراجع كل غلطة وافهم سببها."],
            ["3", "Data Analysis and Probability: قراءة الجداول والرسوم، والمتوسط والوسيط، والاحتمالات."],
            ["4", "Advanced Algebra and Functions، وركّز على الـ quadratics والـ functions."],
            ["5", "Geometry and Trigonometry في يومين، والباقي لأضعف موضوع عندك. وحل امتحان كامل آخر الأسبوع."],
            ["6", "امتحانين كاملين بالوقت، بينهم يومين على الأقل لمراجعة الأخطاء. وارتاح في آخر يوم."],
          ]}
        />
        <p><b>فاضل لك شهر بس؟</b> حل الامتحان الأول النهارده، وادي أسبوع لكل موضوع من أول 3، وخلي آخر أسبوع لامتحانين كاملين ومراجعة الـ Geometry.</p>
      </section>

      <section>
        <h2>إزاي تتعلم من غلطاتك</h2>
        <p>حل امتحانات كتير من غير مراجعة مش هيفرق كتير. بعد كل امتحان، اكتب جنب كل غلطة سببها:</p>
        <ul>
          <li><b>مش فاهم الموضوع:</b> ارجع للشرح، وحل 10 أسئلة عليه.</li>
          <li><b>قرأت السؤال غلط:</b> حط خط تحت المطلوب قبل ما تحل.</li>
          <li><b>غلطة حساب:</b> اكتب الخطوات، وما تحسبش في دماغك.</li>
          <li><b>الوقت خلص:</b> اتدرب على إنك تسيب السؤال الصعب وترجع له.</li>
        </ul>
        <p>وبعد 3 أيام، حل الأسئلة اللي غلطت فيها تاني من غير ما تبص على الحل.</p>
      </section>

      <section>
        <h2>يوم الامتحان: قسّم وقتك</h2>
        <ol>
          <li><b>أول لفة، حوالي 50 دقيقة:</b> حل كل سؤال تعرفه. لو عدّت دقيقتين وإنت واقف، علّم عليه وكمّل.</li>
          <li><b>تاني لفة، حوالي 20 دقيقة:</b> ارجع للأسئلة اللي علّمت عليها.</li>
          <li><b>آخر 5 دقايق:</b> اتأكد إن كل سؤال عليه إجابة، حتى لو تخمين.</li>
        </ol>
        <p>وخد معاك الآلة الحاسبة اللي اتدربت عليها. موقع الـ EST بيسمح بالآلة العلمية أو الـ graphing. يوم الامتحان مش وقت تجربة آلة جديدة.</p>
      </section>

      <Try text="ابدأ الخطة من الخطوة الأولى: امتحان EST Math مجاني، وبعده تعرف درجتك في كل موضوع." href="/exams?access=free" label="شوف الامتحانات المجانية" />

      <p>وممكن تشوف <Link href="/est">كل امتحانات EST</Link>، أو تقرأ <Link href="/articles/est-literacy">إزاي تذاكر EST Literacy</Link> و<Link href="/articles/est-dates">مواعيد EST 2027 والتسجيل</Link>.</p>
    </>
  );
}

export const EstMathSources = () => (
  <Sources items={[{ label: "الأسئلة الشائعة على موقع EST مصر (شكل الامتحان والآلة الحاسبة)", href: "https://egypt.estests.com/faqs" }]} />
);
