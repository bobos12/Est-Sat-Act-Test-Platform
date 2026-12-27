import Link from "@/components/i18n/link";
import { Eq, Example, Sources, Table, Try } from "./parts";

export function EstLiteracy() {
  return (
    <>
      <section>
        <h2>شكل الامتحان</h2>
        <ul>
          <li>85 سؤال اختيارات، وكل سؤال له 4 اختيارات.</li>
          <li>90 دقيقة للامتحان كله، يعني حوالي 64 ثانية للسؤال.</li>
          <li>الإجابة الغلط مش بتنقص درجات.</li>
          <li>الـ Essay اختياري ومنفصل: 50 دقيقة، وبتختاره وقت التسجيل.</li>
        </ul>
        <p>والـ 85 سؤال مقسومين على 3 أجزاء (Modules):</p>
        <Table
          head={["الجزء", "عدد الأسئلة", "القطع", "المطلوب منك"]}
          rows={[
            ["Module 1: Writing", "35", "3 قطع طويلة", "تصلّح القطعة: القواعد والترقيم وترتيب الأفكار"],
            ["Module 2: Reading", "25", "قطعتين طوال", "تفهم القطعة وتجاوب عليها"],
            ["Module 3: Reading and Writing", "25", <>من <Eq>10</Eq> إلى <Eq>12</Eq> قطعة قصيرة</>, "خليط من الاتنين"],
          ]}
        />
      </section>

      <section>
        <h2>كام سؤال بييجي من كل مهارة؟</h2>
        <p>عدّينا الأسئلة من مفاتيح الإجابة لامتحانات يناير ومارس ومايو 2026 والنموذج التجريبي. ده التوزيع التقريبي:</p>
        <Table
          head={["المهارة", "عدد الأسئلة", "يعني إيه"]}
          rows={[
            ["Standard English Conventions", <Eq key="n">24–26</Eq>, "القواعد والترقيم والـ spelling"],
            ["Expression of Ideas", <Eq key="n">18–34</Eq>, "الجملة الأوضح، وكلمات الربط، والجملة اللي تكمّل الفكرة"],
            ["Words in Context", <Eq key="n">4–10</Eq>, "معنى الكلمة حسب الجملة"],
            ["فهم القطعة", <Eq key="n">23–34</Eq>, "الفكرة الرئيسية، والاستنتاج، والدليل، ورأي الكاتب"],
          ]}
        />
        <p><b>يعني إيه الكلام ده؟</b> القواعد هي أكتر مهارة عددها ثابت: حوالي 25 سؤال كل مرة. وقواعدها محدودة وبتتكرر، فابدأ بيها. وما تبدأش بحفظ قوائم كلمات طويلة، لأن أسئلة الكلمات قليلة ومعناها بيبان من الجملة.</p>
      </section>

      <section>
        <h2>مثال محلول من كل نوع</h2>
        <p>الأمثلة دي من كتابتنا، بنفس أسلوب الامتحان. الجزء اللي تحته خط هو اللي السؤال عليه. حل الأول، وبعدين اقرأ الشرح.</p>
        <Example
          topic="Standard English Conventions: Verbs"
          passage={<>The collection of old maps, which the museum bought in 1998, <u>were</u> finally placed on display last month.</>}
          question="Which option is the most grammatically correct?"
          choices={["NO CHANGE", "was", "are", "have been"]}
        >
          <p>الفاعل هو <Eq>collection</Eq>، وده مفرد. كلمة <Eq>maps</Eq> موجودة عشان تلخبطك. وعبارة <Eq>last month</Eq> يعني ماضي. الإجابة <b>B</b>.</p>
          <p>شيل الكلام اللي بين الفاعل والفعل، وهتشوف الإجابة على طول.</p>
        </Example>
        <Example
          topic="Standard English Conventions: Punctuation"
          passage={<>The valley was dry for most of the <u>year, however, the</u> river returned every spring.</>}
          question="Which option is the most grammatically correct?"
          choices={["NO CHANGE", "year however, the", "year; however, the", "year, however the"]}
        >
          <p>قبل <Eq>however</Eq> جملة كاملة، وبعدها جملة كاملة. الفاصلة لوحدها ما تربطش جملتين كاملتين، فمحتاج <Eq>semicolon</Eq> قبلها وفاصلة بعدها. الإجابة <b>C</b>.</p>
        </Example>
        <Example
          topic="Expression of Ideas"
          passage={<>The first bridge was built of wood and washed away within two winters. <u>For example</u>, the engineers chose stone for the second one.</>}
          question="Which option provides the most logical transition?"
          choices={["NO CHANGE", "Similarly", "Nevertheless", "As a result"]}
        >
          <p>اسأل نفسك: إيه علاقة الجملتين ببعض؟ الكوبري الخشب وقع، <b>فعشان كده</b> اختاروا الحجر. دي سبب ونتيجة. الإجابة <b>D</b>.</p>
        </Example>
        <Example
          topic="Words in Context"
          passage={<>The captain was a <u>grave</u> man who seldom smiled, even when the crew told jokes.</>}
          question={<>As used in the passage, what does “grave” most nearly mean?</>}
          choices={["Serious", "Buried", "Dangerous", "Heavy"]}
        >
          <p>الدليل في الجملة نفسها: <Eq>seldom smiled</Eq>، يعني نادرًا ما بيبتسم. الإجابة <b>A</b>.</p>
          <p>المعنى المشهور للكلمة (قبر) مش هو المقصود هنا. حط كل اختيار مكان الكلمة، واقرأ الجملة تاني.</p>
        </Example>
        <Example
          topic="Reading"
          passage="Mara read the letter twice, folded it along its old creases, and set it under the lamp. When her brother asked what it said, she remarked that the evenings were growing shorter."
          question="What does Mara’s reply suggest?"
          choices={["She did not understand the letter.", "She does not want to discuss the letter.", "She is worried about the winter.", "She is angry with her brother."]}
        >
          <p>أخوها سألها عن الجواب، وهي ردت بكلام عن الجو. يعني غيّرت الموضوع. الإجابة <b>B</b>.</p>
          <p>مفيش في القطعة أي كلمة تقول إنها زعلانة من أخوها أو قلقانة. لو مش لاقي دليل على الاختيار، اشطبه.</p>
        </Example>
      </section>

      <section>
        <h2>القواعد اللي تذاكرها الأول</h2>
        <ul>
          <li><b>الفعل والفاعل:</b> مفرد مع مفرد وجمع مع جمع، حتى لو بينهم كلام طويل.</li>
          <li><b>زمن الفعل:</b> لازم يمشي مع باقي الفقرة.</li>
          <li><b>الجملة الكاملة:</b> تفرّق بين الجملة الناقصة، والجملتين اللي لازقين في بعض بفاصلة بس.</li>
          <li><b>الترقيم:</b> الـ comma والـ semicolon والـ colon والـ apostrophe.</li>
          <li><b>الضماير:</b> الضمير راجع على مين؟ ومفرد ولا جمع؟</li>
          <li><b>الكلمات المتشابهة:</b> زي <Eq>its / it’s</Eq> وكمان <Eq>their / there / they’re</Eq>.</li>
          <li><b>التوازي:</b> الحاجات اللي في قايمة واحدة تبقى بنفس الشكل.</li>
        </ul>
        <p><b>وإيه حكاية <Eq>NO CHANGE</Eq>؟</b> معناها إن الجملة صح زي ما هي. وهي إجابة عادية زي غيرها، فما تختارهاش عشان إنت محتار، وما تخافش منها لو الجملة سليمة.</p>
      </section>

      <section>
        <h2>إزاي تتعود على القطع</h2>
        <p>كتير من القطع في الامتحانات الأخيرة مأخوذة من كتب قديمة: روايات وتاريخ وعلوم وسير ذاتية. الجمل طويلة والكلام مش زي الإنجليزي اللي بتشوفه على الموبايل. عشان كده:</p>
        <ol>
          <li>اقرأ صفحتين كل يوم من كتاب إنجليزي قديم. موقع <a href="https://www.gutenberg.org" target="_blank" rel="noreferrer">Project Gutenberg</a> فيه آلاف الكتب ببلاش.</li>
          <li>بعد كل فقرة، قول فكرتها في جملة واحدة من عندك.</li>
          <li>لو الجملة طويلة، دوّر على الفاعل والفعل الأول، وبعدين ارجع للباقي.</li>
          <li>اكتب الكلمة الجديدة مع الجملة اللي جات فيها، مش لوحدها.</li>
        </ol>
      </section>

      <section>
        <h2>خطة 6 أسابيع</h2>
        <p>4 أو 5 أيام في الأسبوع، من 45 إلى 60 دقيقة في اليوم. ومنهم 10 دقايق قراءة كل مرة:</p>
        <Table
          head={["الأسبوع", "تعمل إيه"]}
          rows={[
            ["1", "حل امتحان كامل بالوقت، واكتب أضعف مهارتين عندك. وابدأ في الفعل والفاعل وزمن الفعل."],
            ["2", "الجملة الكاملة والترقيم. وحل قطعة تصحيح كل يوم."],
            ["3", "الضماير والتوازي والكلمات المتشابهة. وبعدها كلمات الربط والجملة الأوضح."],
            ["4", "قطع الفهم الطويلة: الفكرة الرئيسية والاستنتاج والدليل. قطعة كل يوم."],
            ["5", "القطع القصيرة ومعاني الكلمات، والباقي لأضعف مهارة عندك. وحل امتحان كامل آخر الأسبوع."],
            ["6", "امتحانين كاملين بالوقت، بينهم يومين على الأقل لمراجعة الأخطاء. وارتاح في آخر يوم."],
          ]}
        />
        <p><b>بتذاكر Math كمان؟</b> خلّي يوم للـ Literacy ويوم للـ Math، وامشي مع <Link href="/articles/est-math">خطة الـ Math</Link>. ولو تقدر، ابدأ قبل الامتحان بـ 10 أسابيع بدل 6.</p>
      </section>

      <section>
        <h2>إزاي تتعلم من غلطاتك</h2>
        <p>بعد كل امتحان، اكتب جنب كل غلطة سببها:</p>
        <ul>
          <li><b>مش عارف القاعدة:</b> اكتبها بكلامك، وحل 10 أسئلة عليها.</li>
          <li><b>اخترت اللي «وقعه أحسن»:</b> ما تكتفيش بودنك. لازم تقول القاعدة اللي خلّت الاختيار صح.</li>
          <li><b>اخترت حاجة مش مكتوبة في القطعة:</b> حط صباعك على السطر اللي فيه الدليل قبل ما تختار.</li>
          <li><b>الوقت خلص:</b> شوف وقفت كتير في أنهي جزء، واتدرب عليه لوحده بالوقت.</li>
        </ul>
      </section>

      <section>
        <h2>يوم الامتحان: قسّم وقتك</h2>
        <p>الـ 90 دقيقة للـ 3 أجزاء مع بعض، فإنت اللي بتقسّمهم. التقسيمة دي اقتراح مننا، جرّبها في التدريب وعدّلها على سرعتك:</p>
        <Table
          head={["الجزء", "الوقت", "نصيحة"]}
          rows={[
            ["Module 1", "30 دقيقة", "حل وإنت بتقرأ. واقرأ الجملة كلها، مش الجزء اللي تحته خط بس."],
            ["Module 2", "30 دقيقة", "اقرأ القطعة مرة واحدة كويس، وبعدين ارجع للسطر المطلوب في كل سؤال."],
            ["Module 3", "25 دقيقة", "لو القطعة صعبة، علّم عليها وانقل على اللي بعدها."],
            ["مراجعة", "5 دقايق", "اتأكد إن كل سؤال عليه إجابة، حتى لو تخمين."],
          ]}
        />
      </section>

      <Try text="ابدأ الخطة من الخطوة الأولى: امتحان EST Literacy مجاني، وبعده تعرف درجتك في كل مهارة." href="/exams?access=free" label="شوف الامتحانات المجانية" />

      <p>وممكن تشوف <Link href="/est">كل امتحانات EST</Link>، أو تقرأ <Link href="/articles/est-math">إزاي تذاكر EST Math</Link> و<Link href="/articles/est-dates">مواعيد EST 2027 والتسجيل</Link>.</p>
    </>
  );
}

export const EstLiteracySources = () => (
  <Sources items={[{ label: "الأسئلة الشائعة على موقع EST مصر (شكل الامتحان والوقت والأجزاء)", href: "https://egypt.estests.com/faqs" }]} />
);
