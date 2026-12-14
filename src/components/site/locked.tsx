import Link from "next/link";
import { cn } from "@/lib/utils";

export function LockIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8.5 11V7.5a3.5 3.5 0 0 1 7 0V11" />
    </svg>
  );
}

/**
 * Premium content shown blurred behind a lock, with an upgrade button. `preview` must be
 * placeholder content only: real locked data never reaches the browser.
 */
export function Locked({
  title,
  body,
  href,
  cta = "See plans",
  preview,
  className,
}: {
  title: string;
  body: string;
  href: string;
  cta?: string;
  preview: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden rounded-[var(--radius-lg)] ring-1 ring-line", className)}>
      <div aria-hidden inert className="pointer-events-none select-none blur-[6px] opacity-70">
        {preview}
      </div>
      <div className="absolute inset-0 flex items-center justify-center bg-white/40 p-4">
        <div className="w-full max-w-sm rounded-2xl bg-white p-5 text-center shadow-[0_20px_50px_-20px_rgba(10,15,28,.35)] ring-1 ring-line">
          <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-mark-50 text-mark-600">
            <LockIcon className="h-5 w-5" />
          </span>
          <p className="mt-3 font-semibold text-ink-950">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-600">{body}</p>
          <Link
            href={href}
            className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-xl bg-mark-500 px-5 text-sm font-semibold text-white transition hover:bg-mark-600"
          >
            {cta} →
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Placeholder topic rows for a locked topic panel. */
export function TopicRowsPreview({ rows = 5 }: { rows?: number }) {
  const widths = [28, 46, 55, 63, 72, 81];
  return (
    <div className="bg-white p-6">
      <p className="text-base font-semibold text-ink-950">Performance by topic</p>
      <ul className="mt-5 space-y-4">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i}>
            <div className="flex justify-between gap-3 text-sm">
              <span className="h-3.5 w-40 rounded bg-paper-3" />
              <span className="h-3.5 w-12 rounded bg-paper-3" />
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-paper-3">
              <div className={cn("h-full rounded-full", i < 2 ? "bg-danger-600" : i < 4 ? "bg-warning-500" : "bg-success-600")} style={{ width: `${widths[i % widths.length]}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
