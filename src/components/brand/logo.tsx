import Link from "@/components/i18n/link";
import { cn } from "@/lib/utils";

/**
 * The TargetScore mark: a ringed target with a fletched dart struck in the bullseye.
 * The target uses --logo-accent (exam blue); the dart uses currentColor, so it reads on light and dark.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("mk", className)} aria-hidden="true" focusable="false">
      <path d="M21.18 4.74A12.4 12.4 0 1 0 27.26 10.82" fill="none" stroke="var(--logo-accent, #1559ED)" strokeWidth="2.6" />
      <path d="M19.46 9.57A7.3 7.3 0 1 0 22.43 12.54" fill="none" stroke="var(--logo-accent, #1559ED)" strokeWidth="2.6" />
      <circle cx="16" cy="16" r="3.3" fill="var(--logo-accent, #1559ED)" />
      <path d="M16 16L17.45 13.21L23.81 6.84L25.16 8.19L18.79 14.55ZM23.04 8.33L23.04 4.37L27 0.41L27 4.37ZM23.67 8.96L27.63 8.96L31.59 5L27.63 5Z" fill="currentColor" stroke="currentColor" strokeWidth="0.5" strokeLinejoin="round" />
    </svg>
  );
}

/** Mark + wordmark. Pass `href` to render it as a link; `tone="paper"` for dark backgrounds. */
export function Logo({ href, className, tone = "ink" }: { href?: string; className?: string; tone?: "ink" | "paper" }) {
  const classes = cn("logo", tone === "paper" && "logo-paper", className);
  const inner = (
    <>
      <LogoMark />
      <span>
        Target<b>Score</b>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={classes} aria-label="TargetScore home">
      {inner}
    </Link>
  ) : (
    <span className={classes}>{inner}</span>
  );
}
