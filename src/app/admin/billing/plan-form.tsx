"use client";

import { ActionMessage } from "@/components/admin/client";
import { useActionState, useState } from "react";
import { isoToCairoLocal } from "@/lib/pricing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Label, Select, Textarea } from "@/components/admin/ui";
import { savePlan } from "./actions";

type Plan = {
  id: string;
  code: string;
  name: string;
  description: string;
  price_cents: number;
  currency: string;
  interval_months: number;
  features: string[];
  is_active: boolean;
  sort_order: number;
  period: "days" | "months" | "sitting";
  period_days: number | null;
  sitting_track: string | null;
  is_featured: boolean;
  sale_price_cents: number | null;
  sale_ends_at: string | null;
};

export function PlanForm({ plan }: { plan?: Plan }) {
  const [state, action, pending] = useActionState(savePlan, undefined);
  const key = plan?.id ?? "new";
  const [period, setPeriod] = useState(plan?.period ?? "months");
  return (
    <form action={action} className="space-y-4">
      {plan ? <input type="hidden" name="id" value={plan.id} /> : null}
      <ActionMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor={`name-${key}`}>Name</Label>
          <Input id={`name-${key}`} name="name" defaultValue={plan?.name} placeholder="Monthly" required />
        </div>
        <div>
          <Label htmlFor={`code-${key}`}>Code</Label>
          <Input id={`code-${key}`} name="code" defaultValue={plan?.code} placeholder="monthly" required />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <Label htmlFor={`price-${key}`}>Price</Label>
          <Input id={`price-${key}`} name="price" type="number" min={0} step="0.01" defaultValue={plan ? plan.price_cents / 100 : ""} required />
        </div>
        <div>
          <Label htmlFor={`currency-${key}`}>Currency</Label>
          <Input id={`currency-${key}`} name="currency" defaultValue={plan?.currency ?? "EGP"} maxLength={3} required />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <Label htmlFor={`period-${key}`}>Access lasts</Label>
          <Select id={`period-${key}`} name="period" value={period} onChange={(e) => setPeriod(e.target.value as Plan["period"])}>
            <option value="days">A number of days</option>
            <option value="months">A number of months</option>
            <option value="sitting">Until the next exam sitting</option>
          </Select>
        </div>
        {period === "days" ? (
          <div>
            <Label htmlFor={`days-${key}`}>Days</Label>
            <Input id={`days-${key}`} name="period_days" type="number" min={1} max={365} defaultValue={plan?.period_days ?? 7} required />
          </div>
        ) : null}
        {period === "sitting" ? (
          <div>
            <Label htmlFor={`track-${key}`}>Sittings of</Label>
            <Select id={`track-${key}`} name="sitting_track" defaultValue={plan?.sitting_track ?? ""}>
              <option value="">Any track</option>
              <option value="EST">EST</option>
              <option value="SAT">SAT</option>
              <option value="ACT">ACT</option>
            </Select>
          </div>
        ) : null}
        <div className={period === "months" ? "" : "hidden"}>
          <Label htmlFor={`months-${key}`}>{period === "sitting" ? "Fallback months" : "Months"}</Label>
          <Input id={`months-${key}`} name="interval_months" type="number" min={1} max={24} defaultValue={plan?.interval_months ?? 1} required />
        </div>
      </div>
      {period === "sitting" ? (
        <p className="-mt-2 text-xs text-ink-500">
          Ends the day of the first sitting at least 14 days after access starts. Hidden from pricing while no sitting is far enough ahead.
        </p>
      ) : null}
      <fieldset className="rounded-[var(--radius-md)] bg-white p-4 ring-1 ring-line">
        <legend className="px-1 text-sm font-medium text-ink-800">Sale (optional)</legend>
        <p className="mb-3 text-xs text-ink-500">
          Shows the regular price crossed out with a live countdown, only until the end time (Cairo time). Leave both empty for no sale.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor={`sale-${key}`}>Sale price</Label>
            <Input id={`sale-${key}`} name="sale_price" type="number" min={0} step="0.01" defaultValue={plan?.sale_price_cents != null ? plan.sale_price_cents / 100 : ""} />
          </div>
          <div>
            <Label htmlFor={`sale-ends-${key}`}>Sale ends</Label>
            <Input id={`sale-ends-${key}`} name="sale_ends_at" type="datetime-local" defaultValue={plan?.sale_ends_at ? isoToCairoLocal(plan.sale_ends_at) : ""} />
          </div>
        </div>
      </fieldset>
      <div>
        <Label htmlFor={`desc-${key}`}>Short description</Label>
        <Input id={`desc-${key}`} name="description" defaultValue={plan?.description} />
      </div>
      <div>
        <Label htmlFor={`features-${key}`}>Features (one per line)</Label>
        <Textarea id={`features-${key}`} name="features" rows={4} defaultValue={plan?.features.join("\n")} className="font-sans text-sm" />
      </div>
      <div className="flex flex-wrap items-center gap-5">
        <div className="w-28">
          <Label htmlFor={`order-${key}`}>Order</Label>
          <Input id={`order-${key}`} name="sort_order" type="number" min={0} defaultValue={plan?.sort_order ?? 0} />
        </div>
        <label className="mt-6 flex items-center gap-2 text-sm text-ink-800">
          <input type="checkbox" name="is_active" defaultChecked={plan?.is_active ?? false} className="h-4 w-4 accent-[var(--color-ink-950)]" />
          Visible on the pricing page
        </label>
        <label className="mt-6 flex items-center gap-2 text-sm text-ink-800">
          <input type="checkbox" name="is_featured" defaultChecked={plan?.is_featured ?? false} className="h-4 w-4 accent-[var(--color-ink-950)]" />
          Highlight as recommended
        </label>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving…" : plan ? "Save plan" : "Create plan"}
      </Button>
    </form>
  );
}
