import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icons";
import { AdSlot } from "@/components/site/AdSlot";
import { ToolGrid } from "@/components/site/ToolCards";
import { ToolGate } from "@/components/site/ToolGate";
import { WorkspaceMount } from "@/components/tools/WorkspaceMount";
import { categoryByKey, toolBySlug, TOOLS } from "@/lib/site/catalog";
import { BUILD_CONFIG } from "@/lib/site/config";

export const dynamicParams = false;

export function generateStaticParams() {
  return TOOLS.filter((t) => !BUILD_CONFIG.disabledTools.includes(t.slug)).map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const tool = toolBySlug((await params).slug);
  if (!tool) return {};
  return {
    title: tool.title,
    description: tool.description,
    alternates: { canonical: `/tools/${tool.slug}/` },
    openGraph: { title: tool.title, description: tool.description, url: `/tools/${tool.slug}/` },
  };
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const tool = toolBySlug((await params).slug);
  if (!tool) notFound();
  const category = categoryByKey(tool.category)!;
  const related = TOOLS.filter((t) => t.category === tool.category && t.slug !== tool.slug);
  const more = TOOLS.filter((t) => t.category !== tool.category).slice(0, 8);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: tool.title,
    description: tool.description,
    url: `${BUILD_CONFIG.siteUrl}/tools/${tool.slug}/`,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires a modern web browser",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
  const howTo = {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: `How to use ${tool.name}`,
    step: tool.steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, text: s })),
  };

  return (
    <div className="container">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([jsonLd, howTo]) }} />
      <nav className="crumbs pt-6" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <Icon name="chevronDown" size={12} className="-rotate-90" />
        <Link href={`/category/${category.key}/`}>{category.name}</Link>
        <Icon name="chevronDown" size={12} className="-rotate-90" />
        <span aria-current="page" className="text-ink">{tool.name}</span>
      </nav>

      <header className="toolHeader">
        <span className="toolIcon hidden sm:grid">
          <Icon name={tool.icon} size={28} />
        </span>
        <div>
          <h1 className="toolTitle">{tool.title}</h1>
          <p className="toolLead">{tool.description}</p>
          <div className="badgeRow">
            <span className="badge"><Icon name="shield" size={14} /> Runs on your device</span>
            <span className="badge"><Icon name="check" size={14} /> Free, no sign-up</span>
            <span className="badge"><Icon name="check" size={14} /> No watermark</span>
          </div>
        </div>
      </header>

      <AdSlot place="toolTop" />

      <ToolGate slug={tool.slug}>
        <section className="workspaceCard" aria-label={`${tool.name} tool`}>
          <WorkspaceMount slug={tool.slug} />
        </section>
      </ToolGate>

      <AdSlot place="toolBottom" />

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="infoCard">
            <h2>How to use {tool.name}</h2>
            <ol className="stepList">
              {tool.steps.map((s, i) => (
                <li key={s}>
                  <span className="stepNum">{i + 1}</span>
                  <p className="pt-1">{s}</p>
                </li>
              ))}
            </ol>
          </section>
          <section className="infoCard">
            <h2>Good to know</h2>
            <ul className="noteList">
              {tool.notes.map((n) => (
                <li key={n}>
                  <Icon name="check" size={18} />
                  <span>{n}</span>
                </li>
              ))}
            </ul>
            <div className="privacyNote mt-4">
              <Icon name="shield" size={20} />
              <p>
                <strong>Your privacy:</strong> this tool runs entirely in your browser. Your files are not uploaded, stored or
                seen by anyone.
              </p>
            </div>
          </section>
        </div>
        <aside className="space-y-6">
          {related.length > 0 && (
            <section className="infoCard !p-4">
              <h2 className="!mb-2 px-1 !text-[1rem]">More in {category.name}</h2>
              <ul>
                {related.map((t) => (
                  <li key={t.slug}>
                    <Link href={`/tools/${t.slug}/`} className="sideLink">
                      <Icon name={t.icon} size={16} /> {t.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <AdSlot place="sidebar" className="!my-0 lg:sticky lg:top-24" />
        </aside>
      </div>

      <section className="section !pb-0">
        <div className="sectionHead">
          <h2 className="sectionTitle">You might also need</h2>
          <Link href="/tools/" className="uiBtn uiBtnGhost">All tools <Icon name="arrowRight" size={16} /></Link>
        </div>
        <ToolGrid tools={more} />
      </section>
    </div>
  );
}
