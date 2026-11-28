import katex from "katex";
// Math and reading-serif styles load only on pages that render question content.
import "katex/dist/katex.min.css";
import "@fontsource-variable/source-serif-4/opsz.css";
import { Fragment, type ReactNode } from "react";
import { INLINE_TOKEN as TOKEN, cleanText, isBareMath, mediaSrc, type Block, type RichContent } from "@/lib/content";
import { cn } from "@/lib/utils";

/**
 * Renders question/passage content. Pure (no hooks), so it works in both
 * server and client components. Math is rendered to static HTML by KaTeX.
 */

function renderMath(latex: string, displayMode: boolean) {
  return katex.renderToString(latex, { throwOnError: false, displayMode, output: "html", strict: "ignore" });
}

type InlineOptions = { activeMarker?: number | null; onMarker?: (n: number) => void };

export function InlineText({ text: raw, options }: { text: string; options?: InlineOptions }) {
  const text = cleanText(raw);
  if (isBareMath(text)) return <span dangerouslySetInnerHTML={{ __html: renderMath(text, false) }} />;
  const parts = text.split(TOKEN).filter((p) => p !== "");
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("$$") && part.endsWith("$$")) {
          return <span key={i} className="block overflow-x-auto py-1" dangerouslySetInnerHTML={{ __html: renderMath(part.slice(2, -2), true) }} />;
        }
        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          return <span key={i} dangerouslySetInnerHTML={{ __html: renderMath(part.slice(1, -1), false) }} />;
        }
        if (part === "\\$") return <Fragment key={i}>$</Fragment>;
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={i}>{part.slice(2, -2)}</strong>;
        }
        const marker = /^\[\[(\d+)(?:\|([^\]]*))?\]\]$/.exec(part);
        if (marker) {
          const n = Number(marker[1]);
          const label = marker[2] ?? "";
          const active = options?.activeMarker === n;
          return (
            <span
              key={i}
              id={`marker-${n}`}
              data-marker={n}
              className={cn(
                "rounded-[3px] px-0.5 transition-colors",
                active ? "bg-mark-100 ring-1 ring-mark-500" : "bg-transparent",
              )}
            >
              {n > 0 ? <span className="mk-n mr-0.5 align-super text-[0.65em] font-semibold text-ink-500 not-italic">[{n}]</span> : null}
              {label ? <span className="mk-l underline decoration-ink-700 decoration-1 underline-offset-[3px]">{label}</span> : <span className="mk-blank inline-block w-10 border-b border-ink-700" />}
            </span>
          );
        }
        // Line breaks inside plain text (e.g. data listed above a question).
        return (
          <Fragment key={i}>
            {part.split("\n").map((line, j) => (
              <Fragment key={j}>
                {j > 0 ? <br /> : null}
                {line}
              </Fragment>
            ))}
          </Fragment>
        );
      })}
    </>
  );
}

function BlockView({ block, options }: { block: Block; options?: InlineOptions }): ReactNode {
  switch (block.type) {
    case "paragraph":
      return (
        <p>
          <InlineText text={block.text} options={options} />
        </p>
      );
    case "heading":
      return (
        <h3 className="font-sans text-base font-semibold text-ink-950">
          <InlineText text={block.text} options={options} />
        </h3>
      );
    case "math":
      return <div className="overflow-x-auto py-1" dangerouslySetInnerHTML={{ __html: renderMath(block.latex.replace(/\\\\(?=[a-zA-Z])/g, "\\"), true) }} />;
    case "image":
      return (
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element -- question media come from Supabase Storage with arbitrary sizes */}
          <img src={mediaSrc(block.src)} alt={block.alt} width={block.width} className="h-auto max-w-full rounded-[var(--radius-sm)]" loading="lazy" />
          {block.caption ? <figcaption className="mt-2 text-sm text-ink-500">{block.caption}</figcaption> : null}
        </figure>
      );
    case "table":
      return (
        <div className="overflow-x-auto">
          <table className="min-w-[240px] border-collapse font-sans text-[0.9375rem]">
            {block.caption ? <caption className="mb-2 text-left text-sm text-ink-500">{block.caption}</caption> : null}
            {block.header ? (
              <thead>
                <tr>
                  {block.header.map((h, i) => (
                    <th key={i} className="border border-line-strong bg-paper-2 px-3 py-2 text-left font-semibold">
                      <InlineText text={h} />
                    </th>
                  ))}
                </tr>
              </thead>
            ) : null}
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className="tabular border border-line-strong px-3 py-2">
                      <InlineText text={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag className={cn("space-y-1 pl-6", block.ordered ? "list-decimal" : "list-disc")}>
          {block.items.map((item, i) => (
            <li key={i}>
              <InlineText text={item} options={options} />
            </li>
          ))}
        </Tag>
      );
    }
  }
}

export function RichContentView({
  content,
  className,
  activeMarker,
}: {
  content: RichContent | null | undefined;
  className?: string;
  activeMarker?: number | null;
}) {
  if (!content?.blocks?.length) return null;
  return (
    <div className={cn("space-y-4", className)}>
      {content.blocks.map((block, i) => (
        <BlockView key={i} block={block} options={{ activeMarker }} />
      ))}
    </div>
  );
}
