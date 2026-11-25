import type { Metadata } from "next";
import { ToolBrowser } from "@/components/site/ToolCards";
import { TOOLS } from "@/lib/site/catalog";

export const metadata: Metadata = {
  title: "All Tools",
  description: `Browse all ${TOOLS.length} free image, text, developer, SEO, design and media tools. Everything runs in your browser.`,
  alternates: { canonical: "/tools/" },
};

export default function AllToolsPage() {
  return (
    <section className="section container">
      <p className="eyebrow">{TOOLS.length} tools</p>
      <h1 className="sectionTitle !text-[2rem] sm:!text-[2.4rem]">All tools</h1>
      <p className="sectionText mb-8">Every tool is free and runs in your browser. Pick a category to narrow the list.</p>
      <ToolBrowser />
    </section>
  );
}
