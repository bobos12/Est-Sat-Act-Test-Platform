import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";

export function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="mt-5 overflow-x-auto rounded-[var(--radius-lg)] bg-white ring-1 ring-line">
      <table className="w-full text-start text-sm">
        <thead className="bg-paper-2/70 text-ink-500">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-3 text-start font-medium sm:px-4">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(([first, ...rest], i) => (
            <tr key={i} className="align-top">
              <th scope="row" className="px-3 py-3 text-start font-medium text-ink-950 sm:px-4">{first}</th>
              {rest.map((c, j) => (
                <td key={j} className="px-3 py-3 text-ink-700 sm:px-4">{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A practice question in English, as in the exam, with its solution in Arabic. */
export function Example({ topic, passage, question, choices, children }: { topic: string; passage?: ReactNode; question: ReactNode; choices: string[]; children: ReactNode }) {
  const long = choices.some((c) => c.length > 16);
  return (
    <div className="mt-5 rounded-[var(--radius-lg)] bg-white p-5 ring-1 ring-line">
      <div dir="ltr" lang="en" className="text-left">
        <p className="text-sm font-semibold text-mark-600">{topic}</p>
        {passage && <p className="mt-2 [&_u]:font-medium [&_u]:text-ink-950 [&_u]:underline-offset-4">{passage}</p>}
        <p className="mt-2 text-ink-950">{question}</p>
        <ol className={`mt-3 grid list-none! gap-x-6 gap-y-1 ps-0! ${long ? "" : "grid-cols-2 sm:grid-cols-4"}`}>
          {choices.map((c, i) => (
            <li key={c}>{"ABCD"[i]}) {c}</li>
          ))}
        </ol>
      </div>
      <div className="mt-4 border-t border-line pt-4 [&_p+p]:mt-2">{children}</div>
    </div>
  );
}

/** Keeps an equation left to right inside an Arabic sentence. */
export const Eq = ({ children }: { children: ReactNode }) => <bdi dir="ltr" lang="en" className="inline-block max-w-full font-medium text-ink-950">{children}</bdi>;

export function Try({ text, href, label }: { text: string; href: string; label: string }) {
  return (
    <aside className="rounded-[var(--radius-lg)] bg-paper-2 p-6">
      <p className="font-medium text-ink-950">{text}</p>
      <div className="mt-4"><ButtonLink href={href}>{label}</ButtonLink></div>
    </aside>
  );
}

export function Sources({ items }: { items: { label: string; href: string }[] }) {
  return (
    <section>
      <h2>المصادر</h2>
      <ul>
        {items.map((s) => (
          <li key={s.href}><a href={s.href} target="_blank" rel="noreferrer">{s.label}</a></li>
        ))}
      </ul>
    </section>
  );
}
