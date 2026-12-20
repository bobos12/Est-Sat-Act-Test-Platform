import "server-only";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type PaywallEvent = "paywall_view" | "paywall_click" | "checkout_start";

/** Sources look like "results" or "bank"; anything else is dropped rather than sent. */
const SOURCE = /^[a-z0-9_-]{1,40}$/;

/**
 * Records a paywall funnel event without waiting for it: the call starts during render (while
 * the request's cookies are readable) and after() keeps it alive once the page is sent.
 * The database ignores admins, members (for views and clicks) and repeats within 10 minutes.
 */
export async function trackPaywall(event: PaywallEvent, source: string, exam?: string | null) {
  if (!SOURCE.test(source)) return;
  const supabase = await createClient();
  const sent = Promise.resolve(
    supabase.rpc("track_paywall", { p_event: event, p_source: source, p_exam: exam ? exam.slice(0, 120) : null }),
  ).then(
    ({ error }) => {
      if (error) console.error("[paywall]", error.message);
    },
    (e: unknown) => console.error("[paywall]", e),
  );
  after(() => sent);
}
