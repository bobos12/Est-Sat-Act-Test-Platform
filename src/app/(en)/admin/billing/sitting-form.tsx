"use client";

import { ActionMessage } from "@/components/admin/client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Label, Select } from "@/components/admin/ui";
import { saveSitting } from "./actions";

export function SittingForm() {
  const [state, action, pending] = useActionState(saveSitting, undefined);
  return (
    <form action={action} className="space-y-3">
      <ActionMessage state={state} />
      <div>
        <Label htmlFor="sitting-name">Name</Label>
        <Input id="sitting-name" name="name" placeholder="EST January 2027" required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="sitting-track">Track</Label>
          <Select id="sitting-track" name="track" defaultValue="EST">
            <option value="EST">EST</option>
            <option value="SAT">SAT</option>
            <option value="ACT">ACT</option>
            <option value="">Any</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="sitting-date">Exam date</Label>
          <Input id="sitting-date" name="sits_on" type="date" required />
        </div>
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving…" : "Add sitting"}
      </Button>
    </form>
  );
}
