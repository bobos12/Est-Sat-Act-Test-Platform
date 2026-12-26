import { notFound } from "next/navigation";

/** Any unknown address: a 404 in the reader's language. */
export default function MissingPage() {
  notFound();
}
