import Link from "@/components/i18n/link";
import { getT } from "@/lib/i18n/server";
import { SUBJECTS, TRACKS, TRACK_OF, examHref, type ShelfExam } from "@/lib/exam-catalog";
import { Arrow, Bubbles } from "./Icons";

const SUBJECT_ORDER = Object.keys(SUBJECTS);
const trackIndex = (e: ShelfExam) => TRACKS.findIndex((x) => x.key === TRACK_OF[e.subject]);
const bySubject = (a: ShelfExam, b: ShelfExam) =>
  trackIndex(a) - trackIndex(b) || SUBJECT_ORDER.indexOf(a.subject) - SUBJECT_ORDER.indexOf(b.subject);

/** Every published free exam as an entry ticket: the short ones first, then the full mocks. */
export async function FreeExams({ exams }: { exams: ShelfExam[] }) {
  const t = await getT();
  const free = exams.filter((e) => e.access === "free").sort(bySubject);
  if (!free.length) return null;
  const isFull = (e: ShelfExam) => e.kind === "Full-length mock";
  const short = free.filter((e) => !isFull(e));
  const full = free.filter(isFull);

  const ticket = (e: ShelfExam) => (
    <Link key={e.id} href={examHref(e)} className="ticket rv">
      <span className="ticket-main">
        <span className="ticket-top">
          <span className="ticket-subj" dir="ltr">{SUBJECTS[e.subject].label}</span>
          <span className="ticket-free">{t("FREE")}</span>
        </span>
        <h4><bdi>{e.title}</bdi></h4>
        <span className="ticket-meta"><Bubbles />{t.n(e.questions, "question")}</span>
      </span>
      <span className="ticket-stub">
        <span className="ticket-time"><b>{e.minutes}</b> {t("minutes")}</span>
        <span className="ticket-go">{t("Start now")} <Arrow /></span>
      </span>
    </Link>
  );

  return (
    <section className="sec free-sec" id="free">
      <div className="wrap">
        <div className="sec-head rv">
          <div>
            <div className="eyebrow">{t("Free exams")}</div>
            <h2 className="h">{t("Your seat is reserved.")} <span className="serif">{t("Entry is free.")}</span></h2>
          </div>
          <p>{t("Pick an exam and start right away. All you need is a free account, no card.")}</p>
        </div>
        {short.length ? (
          <div className="free-group">
            <h3>{t("Find your level in {m} minutes or less", { m: Math.max(...short.map((e) => e.minutes)) })}</h3>
            <div className="tickets short">{short.map(ticket)}</div>
          </div>
        ) : null}
        {full.length ? (
          <div className="free-group">
            <h3>{t("Or take a full exam, timed like test day")}</h3>
            <div className="tickets">
              {full.map(ticket)}
              <Link href="/exams?access=free" className="ticket-all rv">{t("See all free exams")} <Arrow s={18} /></Link>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
