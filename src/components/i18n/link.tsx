"use client";

import NextLink from "next/link";
import type { ComponentProps } from "react";
import { localizeHref } from "@/lib/i18n/config";
import { usePlainLinks, useT } from "./provider";

/** next/link that keeps the reader in their language: "/exams" goes to "/en/exams" on English pages. */
export default function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const { lang } = useT();
  const plain = usePlainLinks();
  return <NextLink href={typeof href === "string" && !plain ? localizeHref(lang, href) : href} {...props} />;
}
