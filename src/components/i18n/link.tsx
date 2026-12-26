"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { localizeHref } from "@/lib/i18n/config";
import { useT } from "./provider";

/** next/link that keeps the reader in their language: "/exams" goes to "/ar/exams" on Arabic pages. */
export default function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const { lang } = useT();
  return <NextLink href={typeof href === "string" ? localizeHref(lang, href) : href} {...props} />;
}
