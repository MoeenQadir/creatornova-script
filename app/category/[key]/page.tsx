import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icons";
import { ToolGrid } from "@/components/site/ToolCards";
import { CATEGORIES, categoryByKey, toolsIn } from "@/lib/site/catalog";

export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIES.map((c) => ({ key: c.key }));
}

export async function generateMetadata({ params }: { params: Promise<{ key: string }> }): Promise<Metadata> {
  const c = categoryByKey((await params).key);
  if (!c) return {};
  return { title: `${c.name} Tools`, description: c.description, alternates: { canonical: `/category/${c.key}/` } };
}

export default async function CategoryPage({ params }: { params: Promise<{ key: string }> }) {
  const c = categoryByKey((await params).key);
  if (!c) notFound();
  return (
    <>
      <section className="hero">
        <div className="container heroInner !py-12 sm:!py-14">
          <span className="toolIcon mx-auto mb-4 !h-14 !w-14"><Icon name={c.icon} size={28} /></span>
          <h1 className="heroTitle !text-[2rem] sm:!text-[2.6rem]">{c.name}</h1>
          <p className="heroText">{c.description}</p>
        </div>
      </section>
      <section className="section container">
        <ToolGrid tools={toolsIn(c.key)} />
        <div className="mt-10 flex flex-wrap justify-center gap-2">
          {CATEGORIES.filter((x) => x.key !== c.key).map((x) => (
            <Link key={x.key} href={`/category/${x.key}/`} className="tab">{x.name}</Link>
          ))}
        </div>
      </section>
    </>
  );
}
