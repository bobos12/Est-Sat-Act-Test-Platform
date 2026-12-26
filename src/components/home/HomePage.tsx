import { Logo } from "@/components/brand/logo";
import { MobileMenu } from "@/components/site/mobile-menu";
import Image from "next/image";
import Link from "next/link";
import { NavAccount, NavAccountPlaceholder } from "./nav-account";
import { Suspense } from "react";
import { GraphPaper } from "./GraphPaper";
import { TryQuestion } from "./TryQuestion";
import { ExamShelf } from "./ExamShelf";
import { RevealOnScroll } from "./Reveal";
import { StickyNote } from "./StickyNote";
import { UnlockBanner } from "@/components/site/unlock-banner";
import { PlanTabs } from "./PlanTabs";
import { Arrow } from "./Icons";
import { FREE_START_HREF, TRACKS, TRACK_OF, type ShelfExam } from "@/lib/exam-catalog";
import { formatPrice, type Plan } from "@/lib/catalog";
import { CONTACT, PAYMENT_TERMS, TESTIMONIALS, currentOffer, monthlyPrice, planNote, planPitch, pricingNote } from "@/lib/marketing";
import { PAYMENT } from "@/lib/payment-config";
import { SaleOffer } from "@/components/site/sale-countdown";
import { brand } from "@/lib/brand";
import { absoluteUrl, faqPage, JsonLd, ORG_ID, SITE_ID } from "@/lib/seo";

const TOPICS = ["Foundational Algebra", "Words in Context", "SAT Advanced Math", "Data Analysis and Probability", "ACT English",
  "Expression of Ideas", "Geometry and Trigonometry", "ACT Science", "Standard English Conventions", "SAT Reading and Writing"];

const css = (vars: Record<string, string>) => vars as React.CSSProperties;

/**
 * TargetScore homepage. Server component; pass the exams and plans to show.
 * Wrapped in `.sh` so the brand styles never leak into the exam engine / admin.
 */
export function HomePage({ exams, plans }: { exams: ShelfExam[]; plans: Plan[] }) {
  const pricingIntro = `Full access to every track, question and test. Free exams stay open with an account. ${PAYMENT_TERMS}.`;
  const live = exams.filter((e) => e.access !== "soon");
  const monthly = monthlyPrice(plans);
  const offer = currentOffer(plans);
  const note = offer ? null : pricingNote(plans);
  const questionCount = live.reduce((n, e) => n + e.questions, 0);
  const roundedQuestions = questionCount >= 100 ? `${Math.floor(questionCount / 100) * 100}+` : String(questionCount);
  const liveIn = (t: string) => live.filter((e) => TRACK_OF[e.subject] === t).length;
  const liveTracks = TRACKS.filter((t) => liveIn(t.key) > 0);
  const soonTracks = TRACKS.filter((t) => liveIn(t.key) === 0);
  const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0] ?? "");
  const liveLine = `${list(liveTracks.map((t) => t.name))} practice tests are live now.${soonTracks.length ? ` ${list(soonTracks.map((t) => t.name))} ${soonTracks.length > 1 ? "open" : "opens"} as soon as the first full practice tests are published.` : ""}`;
  const faqs = [
    { q: "What is TargetScore?", a: "TargetScore is an online practice platform for American Diploma students preparing for the EST, SAT and ACT. You take full-length, timed practice tests on screen, get an explanation for every question, and see your score broken down by topic so you know what to study next." },
    { q: "Who is TargetScore for?", a: "American Diploma students in Egypt and the wider MENA region preparing for the EST, SAT or ACT, and the teachers, tutors and parents who support them." },
    { q: "Which exams are available?", a: liveLine },
    { q: "Are these the official exams?", a: "No. TargetScore is an independent practice platform, not affiliated with or endorsed by the EST, SAT or ACT organisers. Our practice tests follow each exam's official format: the same sections, question types, number of questions and timing." },
    { q: "What's free and what needs a membership?", a: "Exams marked FREE only need a free account, no card. A membership unlocks every practice test in the library, on every track." },
    { q: "How do I follow progress?", a: "Every submitted test is saved to your dashboard with an estimated scaled score, the time used, a breakdown by topic and an explanation for every question." },
    { q: "How do we pay?", a: "A one-time payment in Egyptian pounds by InstaPay or Vodafone Cash. Upload the screenshot at checkout and your access unlocks as soon as we confirm it. Plans don't renew automatically." },
  ];

  return (
    <div className="sh">
      <RevealOnScroll />
<header className="nav" id="nav">
  <div className="wrap">
    <Logo href="/" />
    <nav className="nav-links" aria-label="Main">
      <Link href="/est">EST</Link>
      <Link href="/sat">SAT</Link>
      <Link href="/act">ACT</Link>
      <Link href="/exams">Exams</Link>
      <a href="#pricing">Pricing</a>
      <a href="#contact">Contact</a>
    </nav>
    <div className="nav-right">
      <Suspense fallback={<NavAccountPlaceholder />}>
        <NavAccount />
      </Suspense>
      <a href="/exams?access=free" className="btn btn-blue btn-sm">Free exams</a>
      <MobileMenu className="mnav">
        <summary aria-label="Open menu"><span /><span /><span /></summary>
        <nav className="mnav-panel" aria-label="Mobile">
          <Link href="/est">EST practice tests</Link>
          <Link href="/sat">SAT practice tests</Link>
          <Link href="/act">ACT practice tests</Link>
          <Link href="/exams">Exam library</Link>
          <a href="#pricing">Pricing</a>
          <a href="#contact">Contact</a>
          <Suspense fallback={<NavAccountPlaceholder mobile />}>
            <NavAccount mobile />
          </Suspense>
        </nav>
      </MobileMenu>
    </div>
  </div>
</header>

<section className="hero">
  <GraphPaper />
  <div className="wrap">
    <div>
      <span className="pill"><b>EST · SAT · ACT</b>Built for American Diploma<span className="pill-x">&nbsp;students</span></span>
      <h1 className="h">
        <span className="ln"><span>Practice like the real test.</span></span>
        <span className="ln"><span>Hit your <span className="goal">target</span> score.</span></span>
      </h1>
      <p className="lede">TargetScore gives American Diploma students full-length EST, SAT and ACT practice tests online: timed like test day, with an explanation for every answer and a score by topic, so you always know what to study next. <strong>Your first exam is free.</strong></p>
      <div className="ctas">
        <Link href="/sign-up" className="btn btn-blue">Start learning <Arrow s={16} /></Link>
        <a href="#pricing" className="btn btn-line">View plans</a>
        <a href={FREE_START_HREF} className="link">Try a free exam →</a>
      </div>
      <dl className="stats">
        <div><dt>Practice questions</dt><dd>{roundedQuestions}</dd></div>
        <div><dt>Timed tests</dt><dd>{live.length}</dd></div>
        <div><dt>Exam tracks live</dt><dd>{liveTracks.length}</dd></div>
      </dl>
    </div>

    <div className="hero-card">
      <TryQuestion />
      </div>
  </div>
</section>

<div className="ticker" aria-hidden="true"><div className="ticker-track">{[...TOPICS, ...TOPICS].map((t, i) => <span key={i}>{t}</span>)}</div></div>

{/* TRACKS */}
<section className="sec" id="tracks">
  <div className="wrap">
    <div className="sec-head rv">
      <StickyNote color="orange" rotate={-4} className="note-head" doodle="star">Future you will thank present you</StickyNote>
      <div>
        <div className="eyebrow">Exams</div>
        <h2 className="h">EST, SAT and ACT practice, <span className="serif">in one place.</span></h2>
      </div>
      <p>{liveLine}</p>
    </div>
    <p className="swipe-hint" aria-hidden="true">Swipe to see more →</p>
    <div className="tracks">
      {TRACKS.map((t) => {
        const count = live.filter((e) => TRACK_OF[e.subject] === t.key).length;
        return (
          <article key={t.key} className={`track rv${count ? " is-live" : ""}`}>
            <div className="track-top">
              <span className="track-tag">{t.tag}</span>
              {count ? <span className="live-dot"><i />LIVE · {count} EXAMS</span> : <span className="access soon">COMING SOON</span>}
            </div>
            <div className="logo-tile">
              <Image src={t.logo.src} alt={`${t.name} logo`} width={t.logo.w} height={t.logo.h} className="logo-img" />
            </div>
            <h3 className="h">{t.name} <span className="serif">prep</span></h3>
            <p className="fmt">{t.format}</p>
            <p>{t.blurb}</p>
            <div className="chips">
              {t.sections.map((s) => <Link key={s.code} href={`/exams?subject=${s.code}`}>{s.label}</Link>)}
            </div>
            <Link href={`/${t.key}`} className="track-go">
              {count ? `${t.name} practice tests` : `About ${t.name} practice`} <Arrow s={14} />
            </Link>
          </article>
        );
      })}
    </div>
  </div>
</section>

{/* EXAMS */}
<section className="sec tint" id="exams">
  <div className="wrap">
    <div className="sec-head rv">
      <div>
        <div className="eyebrow">The exam library</div>
        <h2 className="h">Pick an exam. <span className="serif">Start in one click.</span></h2>
      </div>
      <p>Each card shows the subject, how long it takes and whether it&apos;s free. Each dot on a card is one question.</p>
    </div>
    <ExamShelf exams={exams} />
    <div className="unlock-wrap">
      <UnlockBanner locked={exams.filter((e) => e.access === "pro").map((e) => ({ title: e.title, questions: e.questions, minutes: e.minutes }))} />
    </div>
    <div className="shelf-foot rv">
      <div className="legend">
        <span><span className="access free">FREE</span> with a free account</span>
        <span><span className="access pro">PRO</span> with a membership</span>
      </div>
      <Link href="/exams" className="link">Open the full library →</Link>
    </div>
  </div>
</section>

{/* STUDY SYSTEM */}
<section className="sec" id="system">
  <div className="wrap">
    <div className="sec-head rv">
      <StickyNote color="yellow" rotate={4} className="note-head" doodle="check">Wrong answers = free lessons</StickyNote>
      <div>
        <div className="eyebrow">Study system</div>
        <h2 className="h">Everything you need <span className="serif">to reach your score.</span></h2>
      </div>
      <p>Built around how students actually improve: practise under real conditions, see what went wrong, fix it.</p>
    </div>
    <p className="swipe-hint" aria-hidden="true">Swipe to see more →</p>
    <div className="sys-grid">
      <div className="par rv"><span className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 19.5V5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM8 7h7M8 11h5"/></svg></span><h4>A question bank that keeps growing</h4><p>Hundreds of questions from full papers, with new exams added every month.</p></div>
      <div className="par rv"><span className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/></svg></span><h4>Full, timed practice tests</h4><p>The real timer, module breaks and layout. When time runs out, your test is submitted.</p></div>
      <div className="par rv"><span className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7V17h8v-2.3A7 7 0 0012 2z"/></svg></span><h4>Explanations for every answer</h4><p>Not just the right letter. See why it&apos;s right and where the other options go wrong.</p></div>
      <div className="par rv"><span className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg></span><h4>Progress you can actually see</h4><p>Every attempt is saved with its score, so you can compare this month with last month.</p></div>
      <div className="par rv"><span className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/></svg></span><h4>Scored by official topics</h4><p>Your weakest topic is named after every test, so you know exactly what to practise next.</p></div>
      <div className="par rv"><span className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/></svg></span><h4>Built for EST, SAT and ACT</h4><p>One account and one dashboard for every exam you&apos;re preparing for.</p></div>
    </div>
  </div>
</section>

{/* RESULTS */}
<section className="sec tint" id="results">
  <div className="wrap">
    <div className="sec-head rv">
      <StickyNote color="pink" rotate={-3} className="note-head" doodle="check">Weakest topic = fastest points</StickyNote>
      <div>
        <div className="eyebrow">Your results</div>
        <h2 className="h">Know exactly <span className="serif">what to fix</span> next.</h2>
      </div>
      <p>Every test is scored by topic, with a worked explanation for every question.</p>
    </div>
    <div className="results-grid">
      <div className="report rv" id="report">
        <span className="sample">SAMPLE RESULT</span>
        <div className="score-row">
          <div className="score-big">41<small>/50</small></div>
          <div><div className="t">EST I Math · Full mock</div><div className="s">72:14 used of 75:00</div></div>
          <svg className="score-ring" viewBox="0 0 86 86"><circle cx="43" cy="43" r="36" fill="none" stroke="#ECF0F8" strokeWidth="9"/><circle id="ringArc" cx="43" cy="43" r="36" fill="none" stroke="#1559ED" strokeWidth="9" strokeLinecap="round" strokeDasharray="226.2" strokeDashoffset="226.2" transform="rotate(-90 43 43)" style={{transition:"strokeDashoffset 1.4s cubic-bezier(.2,.8,.2,1)"} as React.CSSProperties}/><text x="43" y="48" textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontWeight="600" fontSize="15" fill="#0A0F1C">82%</text></svg>
        </div>
        <div className="bars">
          <div><div className="bar-l"><span>Foundational Algebra</span><span>13/14</span></div><div className="bar"><i style={css({"--w":"93%","--c":"var(--blue)"})}></i></div></div>
          <div><div className="bar-l"><span>Data Analysis and Probability</span><span>13/15</span></div><div className="bar"><i style={css({"--w":"87%","--c":"var(--blue)"})}></i></div></div>
          <div><div className="bar-l"><span>Advanced Algebra and Functions</span><span>12/15</span></div><div className="bar"><i style={css({"--w":"80%","--c":"var(--blue)"})}></i></div></div>
          <div><div className="bar-l"><span>Geometry and Trigonometry<em>FOCUS</em></span><span>3/6</span></div><div className="bar"><i style={css({"--w":"50%","--c":"var(--ink)"})}></i></div></div>
        </div>
        <div className="next"><span className="ic"><svg width="18" height="18" viewBox="0 0 14 14" fill="none"><path d="M2 7h10M8 3l4 4-4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></span><div><b>Up next: Geometry and Trigonometry practice</b><span>Your weakest topic, so this is where your fastest gains are.</span></div></div>
      </div>
      <div className="points">
        <div className="point rv"><span className="n">i.</span><div><h4>A score out of 800</h4><p>Every section gets an estimated scaled score, so you can track it the way the real exam reports it.</p></div></div>
        <div className="point rv"><span className="n">ii.</span><div><h4>Review every question</h4><p>Step through your mistakes one by one, with the passage, the right answer and the explanation.</p></div></div>
        <div className="point rv"><span className="n">iii.</span><div><h4>Retake and climb</h4><p>Take a new test, compare it with the last one, and keep closing the gap to your target score.</p></div></div>
      </div>
    </div>
  </div>
</section>

{/* PRICING */}
<section className="sec" id="pricing">
  <div className="wrap">
    <div className="sec-head rv">
      {note ? <StickyNote color="blue" rotate={5} className="note-head" doodle="heart">{note}</StickyNote> : null}
      <div>
        <div className="eyebrow">Membership</div>
        <h2 className="h">Simple, <span className="serif">honest</span> pricing.</h2>
        {offer ? <p className="mt-4">{pricingIntro}</p> : null}
      </div>
      {offer ? <SaleOffer {...offer} /> : <p>{pricingIntro}</p>}
    </div>
    {plans.length ? (
      <>
      <PlanTabs
        initial={Math.max(0, plans.findIndex((p) => p.is_featured))}
        tabs={plans.map((p) => {
          const pitch = planPitch(p, monthly);
          return {
            label: p.name,
            sub: pitch.perMonth ? `${formatPrice(pitch.perMonth, p.currency)}/mo` : formatPrice(pitch.price, p.currency),
            badge: pitch.featured ? "★ Recommended" : pitch.save > 0 ? `−${pitch.save}%` : undefined,
          };
        })}
      >
        {plans.map((p) => {
          const pitch = planPitch(p, monthly);
          return (
            <div key={p.id} className={`plan rv${pitch.featured ? " pro" : ""}`}>
              {pitch.featured ? <span className="ribbon">★ Recommended</span> : null}
              <div className="top">
                <h3 className="h">{p.name}</h3>
                {pitch.save > 0 ? <span className={`save${pitch.regular ? " hot" : ""}`}>{pitch.regular ? `🔥 −${pitch.save}%` : `SAVE ${pitch.save}%`}</span> : null}
              </div>
              <p className="hook">{pitch.hook}</p>
              {pitch.saleEndsAt ? <span className="deal-tag">Limited-time offer</span> : null}
              <div className={`price${pitch.regular ? " deal" : ""}`}>
                {pitch.regular ? <i className="was"><s>{formatPrice(pitch.regular, p.currency)}</s></i> : null}
                <b>{formatPrice(pitch.price, p.currency)}</b>
                <span>/ {pitch.period}</span>
                {pitch.saved ? <em className="saved">You save {formatPrice(pitch.saved, p.currency)}</em> : null}
              </div>
              <p className="per">
                {pitch.perMonth ? <>Just <b>{formatPrice(pitch.perMonth, p.currency)}</b> a month</> : planNote(p, pitch)}
                {pitch.perDay ? <> · less than {pitch.perDay} EGP a day</> : null}
              </p>
              <Link href={`/checkout/${p.code}`} className={`btn ${pitch.featured ? "btn-blue" : "btn-ink"}`}>{pitch.cta} <Arrow s={16} /></Link>
              <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
            </div>
          );
        })}
      </PlanTabs>
      <div className="assure rv">
        <span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>Pay with InstaPay or Vodafone Cash</span>
        <span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/></svg>Access unlocks once we confirm your payment</span>
        <span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg>{PAYMENT_TERMS}</span>
        <a href={FREE_START_HREF}>Not ready? Take a free exam first →</a>
      </div>
      </>
    ) : (
      <div className="plan rv">
        <h3 className="h">Free exams are open now</h3>
        <p className="tl">Create a free account to take every exam marked Free.</p>
        <Link href="/sign-up" className="btn btn-ink">Create free account</Link>
      </div>
    )}
  </div>
</section>

{/* TESTIMONIALS: shown only once real quotes are added in lib/marketing.ts */}
{TESTIMONIALS.length ? (
  <section className="sec tint" id="stories">
    <div className="wrap">
      <div className="sec-head rv">
        <div>
          <div className="eyebrow">Students</div>
          <h2 className="h">In their <span className="serif">own words.</span></h2>
        </div>
      </div>
      <div className="quotes">
        {TESTIMONIALS.map((t) => (
          <figure key={t.name} className="quote rv">
            <blockquote>&ldquo;{t.quote}&rdquo;</blockquote>
            <figcaption><b>{t.name}</b><span>{t.detail}</span></figcaption>
          </figure>
        ))}
      </div>
    </div>
  </section>
) : null}

{/* FAQ */}
<section className="sec tint" id="faq">
  <div className="wrap">
    <div className="faq-wrap">
      <div className="side rv">
        <h2 className="h">Questions students and parents ask</h2>
        <p>Something else? Message us and a person will reply.</p>
      </div>
      <div className="rv">
        {faqs.map((f, i) => (
          <details key={f.q} open={i === 0}><summary>{f.q}<span className="pm">+</span></summary><p>{f.a}</p></details>
        ))}
      </div>
    </div>
  </div>
</section>

<section className="final">
  <svg className="ghost" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth=".35" /><circle cx="16" cy="16" r="9.5" fill="none" stroke="currentColor" strokeWidth=".35" /><circle cx="16" cy="16" r="5" fill="none" stroke="currentColor" strokeWidth=".35" /><circle cx="16" cy="16" r="1.4" fill="currentColor" /></svg>
  <div className="wrap">
    <h2 className="h rv">Ready to hit<br /><span className="serif">your target score?</span></h2>
    <div className="row rv">
      <p>Create your free account, explore the exam library and take your first practice test today.</p>
      <div className="final-ctas">
        <Link href="/sign-up" className="btn btn-white">Start learning <Arrow s={16} /></Link>
        <a href="#pricing" className="btn btn-ghost-white">View plans</a>
      </div>
    </div>
  </div>
</section>

{/* CONTACT */}
<section className="sec" id="contact">
  <div className="wrap">
    <div className="sec-head rv">
      <StickyNote color="green" rotate={-5} className="note-head" doodle="heart">Stuck? Real humans reply!</StickyNote>
      <div>
        <div className="eyebrow">Support</div>
        <h2 className="h">Need help? <span className="serif">We&apos;re one message away.</span></h2>
      </div>
    </div>
    <div className="rv grid gap-4 md:grid-cols-2">
      <a
        href={`https://wa.me/${PAYMENT.whatsapp}?text=${encodeURIComponent("Hi TargetScore, I have a question.")}`}
        target="_blank"
        rel="noreferrer"
        className="group flex flex-col gap-5 rounded-3xl border border-[#e3e8f2] bg-white p-5 text-[#0a0f1c] shadow-[0_18px_40px_-30px_rgba(10,15,28,.45)] transition hover:-translate-y-1 hover:border-[#25d366] sm:p-7"
      >
        <span className="flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#25d366] text-white">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
          </span>
          <span className="min-w-0">
            <span className="block text-lg font-bold tracking-tight">WhatsApp</span>
            <span className="block text-sm text-[#5b6478]">Quickest way to reach us</span>
          </span>
        </span>
        <span className="block whitespace-nowrap text-[clamp(1rem,5.2vw,1.5rem)] font-bold tracking-tight tabular-nums">0111 565 5645</span>
        <span className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#0b7d43] group-hover:bg-[#096437] text-base font-semibold text-white transition">
          Start a chat <Arrow s={16} />
        </span>
      </a>
      <a
        href={`mailto:${CONTACT.email}`}
        className="group flex flex-col gap-5 rounded-3xl border border-[#e3e8f2] bg-white p-5 text-[#0a0f1c] shadow-[0_18px_40px_-30px_rgba(10,15,28,.45)] transition hover:-translate-y-1 hover:border-[#1559ed] sm:p-7"
      >
        <span className="flex items-center gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#1559ed] text-white">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>
          </span>
          <span className="min-w-0">
            <span className="block text-lg font-bold tracking-tight">Email</span>
            <span className="block text-sm text-[#5b6478]">For longer questions</span>
          </span>
        </span>
        <span className="block whitespace-nowrap text-[clamp(1rem,5.2vw,1.5rem)] font-bold tracking-tight tabular-nums">{CONTACT.email}</span>
        <span className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#1559ed] group-hover:bg-[#1048c4] text-base font-semibold text-white transition">
          Send an email <Arrow s={16} />
        </span>
      </a>
    </div>
    {CONTACT.instagram || CONTACT.tiktok ? <div className="contact-grid mt-4">
      {CONTACT.instagram ? <a className="par rv" href={`https://instagram.com/${CONTACT.instagram}`} target="_blank" rel="noreferrer"><span className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/></svg></span><h4>Instagram</h4><p>@{CONTACT.instagram}</p></a> : null}
      {CONTACT.tiktok ? <a className="par rv" href={`https://tiktok.com/@${CONTACT.tiktok}`} target="_blank" rel="noreferrer"><span className="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M14 3v11a4 4 0 11-4-4M14 3c0 3 2 5 5 5"/></svg></span><h4>TikTok</h4><p>@{CONTACT.tiktok}</p></a> : null}
    </div> : null}
  </div>
</section>

<footer>
  <div className="wrap">
    <div className="foot-top">
      <div><Logo href="/" tone="paper" /><p>{brand.short} Practise under real test conditions and reach your target score.</p></div>
      <div><h6>Practice</h6><Link href="/est">EST practice tests</Link><Link href="/sat">SAT practice tests</Link><Link href="/act">ACT practice tests</Link><Link href="/exams?access=free">Free exams</Link></div>
      <div><h6>Platform</h6><Link href="/exams">Exam library</Link><Link href="/pricing">Pricing</Link><a href="#contact">Contact</a><Link href="/dashboard">My account</Link></div>
      <div><h6>Account</h6><Link href="/sign-in">Log in</Link><Link href="/sign-up">Create account</Link></div>
    </div>
    <div className="wordmark" aria-hidden="true">Target<b>Score</b></div>
    <div className="legal"><span>© 2026 TargetScore. All rights reserved.</span><span>Independent practice platform, not affiliated with or endorsed by the EST, SAT or ACT organisers. SAT® is a trademark of the College Board; ACT® is a trademark of ACT, Inc.</span></div>
  </div>
</footer>
      <JsonLd
        data={[
          {
            "@type": "WebPage",
            "@id": `${absoluteUrl("/")}#webpage`,
            url: absoluteUrl("/"),
            name: "TargetScore: American Diploma EST, SAT & ACT Practice Tests",
            isPartOf: { "@id": SITE_ID },
            about: { "@id": ORG_ID },
            description: brand.description,
          },
          {
            "@type": "WebApplication",
            name: brand.name,
            url: brand.url,
            applicationCategory: "EducationalApplication",
            operatingSystem: "Web browser",
            description: brand.description,
            audience: { "@type": "EducationalAudience", educationalRole: "student", audienceType: "American Diploma students" },
            featureList: ["Timed full-length practice tests", "Explanation for every question", "Score breakdown by topic", "Progress tracking across attempts", "Question bank by topic and difficulty"],
            offers: { "@type": "Offer", price: "0", priceCurrency: "EGP", description: "Free account with free practice exams" },
            publisher: { "@id": ORG_ID },
          },
          faqPage(faqs),
        ]}
      />
    </div>
  );
}
