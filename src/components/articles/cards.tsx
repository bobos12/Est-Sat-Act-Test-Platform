import Link from "@/components/i18n/link";
import type { Article } from "@/lib/articles";

export function ArticleCards({ articles, as: Title = "h3" }: { articles: Article[]; as?: "h2" | "h3" }) {
  return (
    <ul className="mt-6 grid gap-4 sm:grid-cols-2">
      {articles.map((a) => (
        <li key={a.slug}>
          <Link href={`/articles/${a.slug}`} className="flex h-full flex-col rounded-[var(--radius-lg)] bg-white p-6 ring-1 ring-line transition-shadow hover:shadow-[var(--shadow-card)]">
            <Title className="text-lg font-semibold leading-snug text-ink-950">{a.title}</Title>
            <span className="mt-2 text-sm leading-relaxed text-ink-600">{a.description}</span>
            <span className="mt-auto pt-4 text-sm font-medium text-mark-600">اقرأ المقال ←</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
