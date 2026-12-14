import "server-only";
import { cache } from "react";
import { getViewer } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { FeatureAccess } from "@/lib/features";

export { upgradeHref } from "@/lib/features";


/**
 * What the signed-in student can use, once per request. For showing locks only:
 * the database enforces every one of these again.
 */
export const getFeatureAccess = cache(async (): Promise<FeatureAccess> => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("my_feature_access");
  if (!error && data) return data as FeatureAccess;
  // Settings unavailable (e.g. migration not applied yet): members get everything, others nothing.
  const p = Boolean((await getViewer())?.hasPremium);
  return { premium: p, review: p, explanations: p, topics: p, retake: p, bank: p };
});
