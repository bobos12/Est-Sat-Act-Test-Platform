"use client";

import { useT } from "@/components/i18n/provider";
import { useFormStatus } from "react-dom";
import { startExam } from "@/app/[lang]/(site)/exams/actions";
import { ExamLoader } from "@/components/exam/exam-loader";

/** Starts an exam in one click, straight from the dashboard (no detail page in between). */
export function QuickStart({ examId, slug, title, className, children }: { examId: string; slug: string; title: string; className?: string; children: React.ReactNode }) {
  return (
    <form action={startExam} className="contents">
      <input type="hidden" name="examId" value={examId} />
      <input type="hidden" name="slug" value={slug} />
      <Submit title={title} className={className}>
        {children}
      </Submit>
    </form>
  );
}

function Submit({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  const t = useT();
  const { pending } = useFormStatus();
  return (
    <>
      <button type="submit" disabled={pending} className={className}>
        {pending ? t("Opening…") : children}
      </button>
      {pending ? <ExamLoader title={title} resume={false} /> : null}
    </>
  );
}
