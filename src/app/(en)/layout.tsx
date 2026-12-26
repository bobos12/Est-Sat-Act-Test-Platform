import { RootDocument, rootMetadata, rootViewport } from "@/components/root-document";

export const metadata = rootMetadata;
export const viewport = rootViewport;

/** Root layout for the pages that are English in both versions of the site: exam room, results, question bank, admin. */
export default function EnglishRootLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument lang="en" plainLinks>{children}</RootDocument>;
}
