"use client";

import { useActionState } from "react";
import { ActionMessage, SubmitButton } from "@/components/admin/client";
import { FEATURES, type FeatureSettings } from "@/lib/features";
import { saveAccessFeatures } from "./actions";

/** Free / Premium switch for each feature. Exams have their own switch in the table below. */
export function AccessForm({ settings }: { settings: FeatureSettings }) {
  const [state, action, pending] = useActionState(saveAccessFeatures, undefined);
  return (
    <form action={action} className="space-y-3 p-5">
      <ActionMessage state={state} />
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <li key={f.key} className="rounded-[var(--radius-md)] p-3 ring-1 ring-line">
            <p className="text-sm font-semibold text-ink-950">{f.label}</p>
            <p className="text-xs text-ink-500">{f.hint}</p>
            <div className="mt-2.5 flex gap-1.5" role="radiogroup" aria-label={f.label}>
              {(["free", "premium"] as const).map((v) => (
                <label key={v} className="flex-1 cursor-pointer">
                  <input type="radio" name={f.key} value={v} defaultChecked={settings[f.key] === v} className="peer sr-only" />
                  <span className="block rounded-lg px-3 py-1.5 text-center text-sm font-medium text-ink-600 ring-1 ring-line peer-checked:bg-ink-950 peer-checked:text-white peer-checked:ring-ink-950 peer-focus-visible:ring-2 peer-focus-visible:ring-mark-500">
                    {v === "free" ? "Free" : "Premium"}
                  </span>
                </label>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <SubmitButton size="sm" disabled={pending}>
        {pending ? "Saving…" : "Save access"}
      </SubmitButton>
    </form>
  );
}
