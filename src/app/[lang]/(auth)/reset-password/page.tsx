import { getT } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { ResetForm } from "./reset-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Choose a new password"), robots: { index: false } };
}

export default function ResetPasswordPage() {
  return <ResetForm />;
}
