import { getT } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { ForgotForm } from "./forgot-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Reset your password"), robots: { index: false, follow: true } };
}

export default function ForgotPasswordPage() {
  return <ForgotForm />;
}
